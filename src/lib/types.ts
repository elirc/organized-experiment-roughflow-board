import type {
  AppState,
  BinaryFiles,
  LibraryItems as ExcalidrawLibraryItems,
} from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";

export type LibraryItems = ExcalidrawLibraryItems;

export type SceneSnapshot = {
  elements: readonly ExcalidrawElement[];
  appState: Partial<AppState>;
  files: BinaryFiles;
  libraryItems: LibraryItems;
  updatedAt: number;
  name: string;
};

export type PresenceUser = {
  id: string;
  name: string;
  color: string;
};

export type PresenceState = {
  pointer?: { x: number; y: number };
  selectedElementIds: readonly string[];
};

export type PresenceParticipant = {
  user: PresenceUser;
  presence: PresenceState;
};

export type RoomBootstrapResponse = {
  roomId: string;
  editToken: string;
  scene: SceneSnapshot;
  readonly?: boolean;
  participants?: PresenceParticipant[];
};

export type ShareResponse = {
  token: string;
  url: string;
};

export type BoardRoute =
  | { kind: "home" }
  | { kind: "local" }
  | { kind: "room"; roomId: string; token: string }
  | { kind: "share"; token: string };

export type CollaborationMessage =
  | {
      type: "room/join";
      roomId: string;
      token: string;
      user: PresenceUser;
    }
  | {
      type: "room/joined";
      readonly: boolean;
      scene: SceneSnapshot;
      participants: PresenceParticipant[];
    }
  | {
      type: "scene:update";
      scene: SceneSnapshot;
    }
  | {
      type: "room/scene";
      scene: SceneSnapshot;
    }
  | {
      type: "presence:update";
      presence: PresenceState;
    }
  | {
      type: "room/presence";
      participants: PresenceParticipant[];
    };
