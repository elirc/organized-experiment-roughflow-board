import { useEffect, useMemo, useState } from "react";
import type { ExcalidrawInitialDataState } from "@excalidraw/excalidraw/types";
import { SceneBoard } from "./components/SceneBoard";
import { createRoom, fetchRoom, fetchShareScene } from "./lib/api";
import { defaultBoardName, defaultParticipant, editorStrings, inferRoute, makeRoomUrl, makeShareUrl } from "./lib/constants";
import { cloneScene, emptyScene, mergeScenes, sceneToInitialData } from "./lib/scene";
import { readStoredLibrary, readStoredScene, saveLibrary, saveScene } from "./lib/storage";
import type { BoardRoute, LibraryItems, PresenceUser, SceneSnapshot } from "./lib/types";

const App = () => {
  const [route, setRoute] = useState<BoardRoute>(() => inferRoute(window.location));
  const [bootScene, setBootScene] = useState<ExcalidrawInitialDataState | null>(null);
  const [libraryItems, setLibraryItems] = useState<LibraryItems>([]);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const onPopState = () => {
      setRoute(inferRoute(window.location));
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const bootstrap = async () => {
      const localLibrary = await readStoredLibrary();
      if (!cancelled && localLibrary) {
        setLibraryItems(localLibrary);
      }

      if (route.kind === "home") {
        setBootScene(null);
        return;
      }

      setPending(true);
      const storageKey =
        route.kind === "local"
          ? "board:local"
          : route.kind === "room"
            ? `room:${route.roomId}`
            : `share:${route.token}`;

      const localScene = (await readStoredScene(storageKey)) ?? emptyScene(defaultBoardName);
      let sourceScene = cloneScene(localScene);

      try {
        if (route.kind === "room") {
          const remote = await fetchRoom(route.roomId, route.token);
          sourceScene = mergeScenes(remote.scene, sourceScene);
        } else if (route.kind === "share") {
          const remote = await fetchShareScene(route.token);
          sourceScene = mergeScenes(remote.scene, sourceScene);
        }
      } catch {
        // Fallback to local autosave when offline or unavailable.
      } finally {
        if (!cancelled) {
          setBootScene(sceneToInitialData(sourceScene, localLibrary ?? []));
          setPending(false);
        }
      }
    };

    void bootstrap();

    return () => {
      cancelled = true;
    };
  }, [route]);

  const participant = useMemo<PresenceUser>(() => defaultParticipant(), []);

  const navigate = (pathname: string) => {
    window.history.pushState({}, "", pathname);
    setRoute(inferRoute(window.location));
  };

  const onCreateLocal = async () => {
    await saveScene("board:local", emptyScene(defaultBoardName));
    navigate("/board/local");
  };

  const onCreateRoom = async () => {
    setPending(true);
    try {
      const room = await createRoom();
      await saveScene(`room:${room.roomId}`, room.scene);
      navigate(makeRoomUrl(room.roomId, room.editToken));
    } finally {
      setPending(false);
    }
  };

  const onPersist = async (key: string, scene: SceneSnapshot) => {
    await saveScene(key, scene);
  };

  if (route.kind === "home") {
    return (
      <main className="landing-shell">
        <section className="hero-panel">
          <p className="eyebrow">Local-first, realtime whiteboard</p>
          <h1>{editorStrings.title}</h1>
          <p className="hero-copy">{editorStrings.subtitle}</p>
          <div className="hero-actions">
            <button className="primary-button" disabled={pending} onClick={() => void onCreateLocal()}>
              New local board
            </button>
            <button className="secondary-button" disabled={pending} onClick={() => void onCreateRoom()}>
              New live room
            </button>
          </div>
          <div className="hero-notes">
            <span>Offline autosave</span>
            <span>Read-only share links</span>
            <span>JSON, PNG, SVG, clipboard export</span>
          </div>
        </section>
      </main>
    );
  }

  if (!bootScene || pending) {
    return (
      <main className="loading-shell">
        <div className="loading-card">
          <h2>Preparing board…</h2>
          <p>Loading autosave, library items, and room state.</p>
        </div>
      </main>
    );
  }

  const sharedProps = {
    participant,
    initialData: bootScene,
    libraryItems,
    onLibraryChange: (items: LibraryItems) => {
      setLibraryItems(items);
      void saveLibrary(items);
    },
  };

  if (route.kind === "local") {
    return (
      <SceneBoard
        key="local-board"
        boardKey="board:local"
        boardLabel="Local board"
        mode="local"
        onPersist={onPersist}
        onNavigateHome={() => navigate("/")}
        {...sharedProps}
      />
    );
  }

  if (route.kind === "share") {
    return (
      <SceneBoard
        key={`share-${route.token}`}
        boardKey={`share:${route.token}`}
        boardLabel="Read-only share"
        mode="share"
        onPersist={onPersist}
        onNavigateHome={() => navigate("/")}
        {...sharedProps}
      />
    );
  }

  return (
    <SceneBoard
      key={`room-${route.roomId}`}
      boardKey={`room:${route.roomId}`}
      boardLabel={`Room ${route.roomId}`}
      mode="room"
      roomId={route.roomId}
      roomToken={route.token}
      onPersist={onPersist}
      onNavigateHome={() => navigate("/")}
      onShareUrlCreated={(token) => {
        const url = makeShareUrl(token);
        void navigator.clipboard.writeText(url).catch(() => undefined);
      }}
      {...sharedProps}
    />
  );
};

export default App;
