import type { CollaborationMessage, PresenceUser } from "./types";

type RoomSocketOptions = {
  roomId: string;
  token: string;
  user: PresenceUser;
  onStatus: (status: string) => void;
  onMessage: (message: CollaborationMessage) => void;
};

export const createRoomSocket = ({
  roomId,
  token,
  user,
  onStatus,
  onMessage,
}: RoomSocketOptions) => {
  let socket: WebSocket | null = null;
  let closed = false;
  let retryTimeout: number | null = null;
  const queue: CollaborationMessage[] = [];

  const connect = () => {
    const protocol = window.location.protocol === "https:" ? "wss" : "ws";
    socket = new WebSocket(`${protocol}://${window.location.host}/ws`);

    socket.addEventListener("open", () => {
      onStatus("Connected");
      socket?.send(
        JSON.stringify({
          type: "room/join",
          roomId,
          token,
          user,
        } satisfies CollaborationMessage),
      );

      while (queue.length > 0) {
        socket?.send(JSON.stringify(queue.shift()));
      }
    });

    socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data) as CollaborationMessage;
      onMessage(message);
    });

    socket.addEventListener("close", () => {
      if (closed) {
        return;
      }
      onStatus("Reconnecting...");
      retryTimeout = window.setTimeout(connect, 1200);
    });

    socket.addEventListener("error", () => {
      onStatus("Connection interrupted");
      socket?.close();
    });
  };

  connect();

  return {
    close: () => {
      closed = true;
      if (retryTimeout !== null) {
        window.clearTimeout(retryTimeout);
      }
      socket?.close();
    },
    send: (message: CollaborationMessage) => {
      if (socket?.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(message));
        return;
      }
      queue.push(message);
    },
  };
};
