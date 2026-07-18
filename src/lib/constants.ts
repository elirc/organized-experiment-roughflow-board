import { nanoid } from "nanoid";
import type { BoardRoute, PresenceUser } from "./types";

export const editorStrings = {
  title: "Sketch diagrams, flows, and wireframes with a rough hand-drawn feel.",
  subtitle:
    "Roughflow pairs Excalidraw’s canvas editor with local autosave, room sync, read-only links, and export tools in one lightweight app.",
};

export const languages = ["en"];
export const defaultBoardName = "Untitled board";

export const defaultParticipant = (): PresenceUser => ({
  id: nanoid(10),
  name: `Guest ${Math.floor(Math.random() * 900 + 100)}`,
  color: ["#e57a44", "#2f6fed", "#0f9d58", "#8d4dd6", "#cc3f6c"][Math.floor(Math.random() * 5)],
});

export const inferRoute = (location: Location): BoardRoute => {
  if (location.pathname === "/" || location.pathname === "") {
    return { kind: "home" };
  }

  if (location.pathname === "/board/local") {
    return { kind: "local" };
  }

  const roomMatch = location.pathname.match(/^\/room\/([^/]+)$/);
  if (roomMatch) {
    const token = new URLSearchParams(location.search).get("t") ?? "";
    return { kind: "room", roomId: roomMatch[1], token };
  }

  const shareMatch = location.pathname.match(/^\/share\/([^/]+)$/);
  if (shareMatch) {
    return { kind: "share", token: shareMatch[1] };
  }

  return { kind: "home" };
};

export const makeRoomUrl = (roomId: string, token: string) =>
  `/room/${roomId}?t=${encodeURIComponent(token)}`;

export const makeShareUrl = (token: string) => `${window.location.origin}/share/${token}`;
