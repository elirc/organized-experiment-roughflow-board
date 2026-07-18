import { createServer } from "node:http";
import { WebSocketServer } from "ws";
import { verifyToken } from "./auth.js";
import { createApp } from "./app.js";
import { getRoomRecord, getShareRecord, saveRoomScene } from "./store.js";
const app = createApp();
const server = createServer(app);
const wss = new WebSocketServer({ noServer: true });
const PORT = Number(process.env.PORT ?? 8787);
const roomMembers = new Map();
const serializeParticipants = (roomId) => {
    const members = roomMembers.get(roomId);
    if (!members) {
        return [];
    }
    return [...members.values()].map((member) => ({
        user: member.user,
        presence: member.presence,
    }));
};
const broadcastParticipants = (roomId) => {
    const members = roomMembers.get(roomId);
    if (!members) {
        return;
    }
    const payload = JSON.stringify({
        type: "room/presence",
        participants: serializeParticipants(roomId),
    });
    for (const socket of members.keys()) {
        socket.send(payload);
    }
};
wss.on("connection", (socket) => {
    socket.on("message", async (raw) => {
        const message = JSON.parse(String(raw));
        if (message.type === "room/join") {
            let readonly = false;
            let roomId = message.roomId;
            try {
                const payload = verifyToken(message.token);
                if (payload.roomId !== message.roomId) {
                    socket.close();
                    return;
                }
                readonly = payload.scope === "share";
                roomId = payload.roomId;
            }
            catch {
                const share = await getShareRecord(message.token);
                if (!share || share.roomId !== message.roomId) {
                    socket.close();
                    return;
                }
                readonly = true;
            }
            const room = await getRoomRecord(roomId);
            if (!room) {
                socket.close();
                return;
            }
            if (!roomMembers.has(roomId)) {
                roomMembers.set(roomId, new Map());
            }
            roomMembers.get(roomId).set(socket, {
                roomId,
                readonly,
                user: message.user,
                presence: {
                    selectedElementIds: [],
                },
            });
            socket.send(JSON.stringify({
                type: "room/joined",
                readonly,
                scene: room.scene,
                participants: serializeParticipants(roomId),
            }));
            broadcastParticipants(roomId);
            return;
        }
        const membersEntry = [...roomMembers.entries()].find(([, members]) => members.has(socket));
        if (!membersEntry) {
            return;
        }
        const [roomId, members] = membersEntry;
        const client = members.get(socket);
        if (message.type === "presence:update") {
            client.presence = message.presence;
            members.set(socket, client);
            broadcastParticipants(roomId);
            return;
        }
        if (message.type === "scene:update" && !client.readonly) {
            const saved = await saveRoomScene(roomId, message.scene);
            const payload = JSON.stringify({
                type: "room/scene",
                scene: saved.scene,
            });
            for (const memberSocket of members.keys()) {
                memberSocket.send(payload);
            }
        }
    });
    socket.on("close", () => {
        for (const [roomId, members] of roomMembers.entries()) {
            if (members.delete(socket)) {
                broadcastParticipants(roomId);
            }
            if (members.size === 0) {
                roomMembers.delete(roomId);
            }
        }
    });
});
server.on("upgrade", (request, socket, head) => {
    if (request.url !== "/ws") {
        socket.destroy();
        return;
    }
    wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
    });
});
server.listen(PORT, () => {
    console.log(`Roughflow server listening on http://localhost:${PORT}`);
});
