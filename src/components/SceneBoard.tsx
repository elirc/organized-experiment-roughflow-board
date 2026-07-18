import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import {
  Excalidraw,
  exportToBlob,
  exportToClipboard,
  exportToSvg,
  loadSceneOrLibraryFromBlob,
  MIME_TYPES,
  serializeAsJSON,
} from "@excalidraw/excalidraw";
import type {
  AppState,
  BinaryFiles,
  ExcalidrawImperativeAPI,
  ExcalidrawInitialDataState,
} from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { createShareLink } from "../lib/api";
import { pickExportAppState, saveBlob, throttle } from "../lib/browser";
import { createRoomSocket } from "../lib/collab";
import { languages } from "../lib/constants";
import { sceneCoordsToViewport, selectionBounds } from "../lib/geometry";
import { mergeScenes } from "../lib/scene";
import type {
  CollaborationMessage,
  LibraryItems,
  PresenceParticipant,
  PresenceUser,
  SceneSnapshot,
} from "../lib/types";

type SceneBoardProps = {
  boardKey: string;
  boardLabel: string;
  mode: "local" | "room" | "share";
  initialData: ExcalidrawInitialDataState;
  participant: PresenceUser;
  libraryItems: LibraryItems;
  roomId?: string;
  roomToken?: string;
  onPersist: (key: string, scene: SceneSnapshot) => Promise<void>;
  onNavigateHome: () => void;
  onLibraryChange: (items: LibraryItems) => void;
  onShareUrlCreated?: (token: string) => void;
};

export const SceneBoard = ({
  boardKey,
  boardLabel,
  mode,
  initialData,
  participant,
  libraryItems,
  roomId,
  roomToken,
  onPersist,
  onNavigateHome,
  onLibraryChange,
  onShareUrlCreated,
}: SceneBoardProps) => {
  const apiRef = useRef<ExcalidrawImperativeAPI | null>(null);
  const pointerRef = useRef<{ x: number; y: number } | undefined>(undefined);
  const latestSceneRef = useRef<SceneSnapshot>({
    elements: initialData.elements ?? [],
    appState: (initialData.appState ?? {}) as Partial<AppState>,
    files: initialData.files ?? {},
    libraryItems,
    updatedAt: Date.now(),
    name: initialData.appState?.name ?? boardLabel,
  });
  const suppressBroadcastRef = useRef(false);
  const [status, setStatus] = useState(mode === "room" ? "Connecting..." : "Saved locally");
  const [participants, setParticipants] = useState<PresenceParticipant[]>([]);
  const [appState, setAppState] = useState<Partial<AppState>>(initialData.appState ?? {});
  const [readonly, setReadonly] = useState(mode === "share");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const applySceneToEditor = (scene: SceneSnapshot) => {
    const currentAppState = apiRef.current?.getAppState();
    if (apiRef.current) {
      apiRef.current.addFiles(Object.values(scene.files));
    }
    apiRef.current?.updateScene({
      elements: scene.elements,
      appState: currentAppState
        ? ({
            ...currentAppState,
            ...scene.appState,
          } as AppState)
        : undefined,
    });
    setAppState((current) => ({
      ...current,
      ...scene.appState,
    }));
  };

  useEffect(() => {
    latestSceneRef.current = {
      elements: initialData.elements ?? [],
      appState: (initialData.appState ?? {}) as Partial<AppState>,
      files: initialData.files ?? {},
      libraryItems,
      updatedAt: Date.now(),
      name: initialData.appState?.name ?? boardLabel,
    };
  }, [boardLabel, initialData, libraryItems]);

  const persistScene = useMemo(
    () =>
      throttle(async (scene: SceneSnapshot) => {
        await onPersist(boardKey, scene);
        setStatus((current) => (current.startsWith("Connected") ? current : "Saved locally"));
      }, 400),
    [boardKey, onPersist],
  );

  const roomSocket = useMemo(() => {
    if (mode !== "room" || !roomId || !roomToken) {
      return null;
    }

    return createRoomSocket({
      roomId,
      token: roomToken,
      user: participant,
      onStatus: setStatus,
      onMessage: (message) => {
        if (message.type === "room/joined") {
          setReadonly(Boolean(message.readonly));
          setParticipants(message.participants);
          const merged = mergeScenes(message.scene, latestSceneRef.current);
          latestSceneRef.current = merged;
          suppressBroadcastRef.current = true;
          applySceneToEditor(merged);
          setTimeout(() => {
            suppressBroadcastRef.current = false;
          }, 0);
        }

        if (message.type === "room/scene") {
          const merged = mergeScenes(message.scene, latestSceneRef.current);
          latestSceneRef.current = merged;
          suppressBroadcastRef.current = true;
          applySceneToEditor(merged);
          setTimeout(() => {
            suppressBroadcastRef.current = false;
          }, 0);
        }

        if (message.type === "room/presence") {
          setParticipants(message.participants);
        }
      },
    });
  }, [mode, participant, roomId, roomToken]);

  useEffect(() => {
    return () => {
      roomSocket?.close();
    };
  }, [roomSocket]);

  const publishScene = useMemo(
    () =>
      throttle((scene: SceneSnapshot) => {
        if (mode !== "room" || readonly || !roomSocket) {
          return;
        }

        roomSocket.send({
          type: "scene:update",
          scene,
        } satisfies CollaborationMessage);
      }, 120),
    [mode, readonly, roomSocket],
  );

  const sendPresence = useMemo(
    () =>
      throttle((selectedElementIds: readonly string[]) => {
        if (!roomSocket) {
          return;
        }

        roomSocket.send({
          type: "presence:update",
          presence: {
            pointer: pointerRef.current,
            selectedElementIds,
          },
        } satisfies CollaborationMessage);
      }, 60),
    [roomSocket],
  );

  const handleChange = (
    elements: readonly ExcalidrawElement[],
    nextAppState: AppState,
    files: BinaryFiles,
  ) => {
    setAppState(nextAppState);

    const scene: SceneSnapshot = {
      elements: [...elements],
      appState: pickExportAppState(nextAppState),
      files,
      libraryItems,
      updatedAt: Date.now(),
      name: nextAppState.name || boardLabel,
    };

    latestSceneRef.current = scene;
    void persistScene(scene);
    sendPresence(Object.keys(nextAppState.selectedElementIds ?? {}));

    if (!suppressBroadcastRef.current) {
      publishScene(scene);
    }
  };

  const onImportFile = async (file: File) => {
    const imported = await loadSceneOrLibraryFromBlob(
      file,
      null,
      latestSceneRef.current.elements as ExcalidrawElement[],
    );

    if (imported.type === MIME_TYPES.excalidrawlib) {
      onLibraryChange(imported.data as LibraryItems);
      return;
    }

    const restoredScene = {
      elements: imported.data.elements ?? [],
      appState: imported.data.appState ?? {},
      files: imported.data.files ?? {},
      libraryItems,
      updatedAt: Date.now(),
      name: imported.data.appState?.name ?? boardLabel,
    };

    const merged = mergeScenes(restoredScene, latestSceneRef.current);
    latestSceneRef.current = merged;
    applySceneToEditor(merged);
    await onPersist(boardKey, merged);
  };

  const onExportJson = () => {
    const json = serializeAsJSON(
      latestSceneRef.current.elements,
      latestSceneRef.current.appState as Partial<AppState>,
      latestSceneRef.current.files,
      "local",
    );
    const blob = new Blob([json], { type: "application/json" });
    saveBlob(blob, `${latestSceneRef.current.name || "scene"}.excalidraw`);
  };

  const onExportPng = async () => {
    if (!apiRef.current) {
      return;
    }

    const blob = await exportToBlob({
      elements: apiRef.current.getSceneElements(),
      appState: {
        ...(apiRef.current.getAppState() as AppState),
        exportBackground: true,
        exportWithDarkMode: false,
      },
      files: apiRef.current.getFiles(),
      mimeType: "image/png",
    });

    saveBlob(blob, `${latestSceneRef.current.name || "scene"}.png`);
  };

  const onExportSvg = async () => {
    if (!apiRef.current) {
      return;
    }

    const svg = await exportToSvg({
      elements: apiRef.current.getSceneElements(),
      appState: {
        ...(apiRef.current.getAppState() as AppState),
        exportBackground: true,
        exportWithDarkMode: false,
      },
      files: apiRef.current.getFiles(),
    });

    const blob = new Blob([new XMLSerializer().serializeToString(svg)], {
      type: "image/svg+xml",
    });
    saveBlob(blob, `${latestSceneRef.current.name || "scene"}.svg`);
  };

  const onCopyScene = async () => {
    if (!apiRef.current) {
      return;
    }

    await exportToClipboard({
      type: "json",
      elements: apiRef.current.getSceneElements(),
      appState: apiRef.current.getAppState() as AppState,
      files: apiRef.current.getFiles(),
    });
    setStatus("Scene copied to clipboard");
  };

  const onCreateReadonlyShare = async () => {
    if (!roomId || !roomToken || !onShareUrlCreated) {
      return;
    }

    const share = await createShareLink(roomId, roomToken);
    onShareUrlCreated(share.token);
    setStatus("Read-only link copied");
  };

  const overlays = participants
    .filter((item) => item.user.id !== participant.id)
    .map((item) => {
      const pointer = item.presence.pointer;
      const selection = selectionBounds(
        latestSceneRef.current.elements,
        item.presence.selectedElementIds,
      );

      const pointerViewport = pointer ? sceneCoordsToViewport(pointer, appState) : null;
      const selectionViewport = selection
        ? sceneCoordsToViewport({ x: selection.x, y: selection.y }, appState)
        : null;
      const width = selection ? selection.width * (appState.zoom?.value ?? 1) : 0;
      const height = selection ? selection.height * (appState.zoom?.value ?? 1) : 0;

      return {
        ...item,
        pointerViewport,
        selectionViewport,
        width,
        height,
      };
    });

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <button className="ghost-button" onClick={onNavigateHome}>
            Home
          </button>
          <span className="board-label">{boardLabel}</span>
        </div>
        <div className="topbar-actions">
          <span className="status-pill">{status}</span>
          <button className="ghost-button" onClick={() => fileInputRef.current?.click()}>
            Import
          </button>
          <button className="ghost-button" onClick={onCopyScene}>
            Copy JSON
          </button>
          <button className="ghost-button" onClick={() => void onExportPng()}>
            PNG
          </button>
          <button className="ghost-button" onClick={() => void onExportSvg()}>
            SVG
          </button>
          <button className="ghost-button" onClick={onExportJson}>
            .excalidraw
          </button>
          {mode === "room" && !readonly ? (
            <button className="primary-button" onClick={() => void onCreateReadonlyShare()}>
              Create read-only link
            </button>
          ) : null}
        </div>
      </header>

      <section className="canvas-shell">
        <Excalidraw
          excalidrawAPI={(api) => {
            apiRef.current = api;
          }}
          initialData={initialData}
          isCollaborating={mode === "room"}
          viewModeEnabled={readonly}
          langCode={languages[0]}
          onChange={handleChange}
          onLibraryChange={onLibraryChange}
          onPointerUpdate={(payload) => {
            pointerRef.current = {
              x: payload.pointer.x,
              y: payload.pointer.y,
            };
            sendPresence(
              Object.keys((apiRef.current?.getAppState().selectedElementIds ?? {}) as Record<string, boolean>),
            );
          }}
          renderTopRightUI={() => (
            <div className="presence-strip">
              {participants.slice(0, 5).map((item) => (
                <span
                  key={item.user.id}
                  className="presence-chip"
                  style={{ borderColor: item.user.color, color: item.user.color }}
                >
                  {item.user.name}
                </span>
              ))}
            </div>
          )}
          UIOptions={{
            canvasActions: {
              saveAsImage: false,
              export: false,
              loadScene: false,
              saveToActiveFile: false,
              toggleTheme: false,
            },
          }}
        />

        <div className="canvas-overlay">
          {overlays.map((item) => (
            <div key={item.user.id}>
              {item.selectionViewport ? (
                <div
                  className="remote-selection"
                  style={{
                    borderColor: item.user.color,
                    left: item.selectionViewport.x,
                    top: item.selectionViewport.y,
                    width: item.width,
                    height: item.height,
                  }}
                />
              ) : null}
              {item.pointerViewport ? (
                <div
                  className="remote-pointer"
                  style={
                    {
                      left: item.pointerViewport.x,
                      top: item.pointerViewport.y,
                      "--pointer-color": item.user.color,
                    } as CSSProperties
                  }
                >
                  <span>{item.user.name}</span>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </section>

      <input
        ref={fileInputRef}
        className="hidden-input"
        type="file"
        accept=".excalidraw,.excalidrawlib,.json"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) {
            void onImportFile(file);
          }
          event.target.value = "";
        }}
      />
    </div>
  );
};
