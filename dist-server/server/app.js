import express from "express";
import multer from "multer";
import path from "node:path";
import { verifyToken } from "./auth.js";
import { createRoomRecord, createShareRecord, getRoomRecord, getShareRecord, saveAssetBuffer } from "./store.js";
const upload = multer({
    limits: {
        fileSize: 10 * 1024 * 1024,
    },
});
export const createApp = () => {
    const app = express();
    app.use(express.json({ limit: "5mb" }));
    app.post("/api/rooms", async (_request, response) => {
        const room = await createRoomRecord();
        const { signToken } = await import("./auth.js");
        const editToken = signToken({ roomId: room.roomId, scope: "edit" });
        response.json({
            roomId: room.roomId,
            editToken,
            scene: room.scene,
        });
    });
    app.get("/api/rooms/:id", async (request, response) => {
        const token = String(request.query.token ?? "");
        const payload = verifyToken(token);
        if (payload.roomId !== request.params.id || payload.scope !== "edit") {
            response.status(403).json({ error: "Forbidden" });
            return;
        }
        const room = await getRoomRecord(request.params.id);
        if (!room) {
            response.status(404).json({ error: "Not found" });
            return;
        }
        response.json({
            roomId: room.roomId,
            editToken: token,
            scene: room.scene,
        });
    });
    app.post("/api/share-links", async (request, response) => {
        const payload = verifyToken(String(request.body.token ?? ""));
        if (payload.scope !== "edit" || payload.roomId !== request.body.roomId) {
            response.status(403).json({ error: "Forbidden" });
            return;
        }
        const share = await createShareRecord(payload.roomId);
        response.json({
            token: share.token,
            url: `/share/${share.token}`,
        });
    });
    app.get("/api/share/:token", async (request, response) => {
        const share = await getShareRecord(request.params.token);
        if (!share) {
            response.status(404).json({ error: "Not found" });
            return;
        }
        const room = await getRoomRecord(share.roomId);
        if (!room) {
            response.status(404).json({ error: "Room missing" });
            return;
        }
        response.json({
            roomId: room.roomId,
            editToken: "",
            readonly: true,
            scene: room.scene,
        });
    });
    app.post("/api/assets", upload.single("asset"), async (request, response) => {
        if (!request.file) {
            response.status(400).json({ error: "Missing file" });
            return;
        }
        const stored = await saveAssetBuffer(request.file.originalname, request.file.buffer);
        response.json({
            id: stored.id,
            name: stored.name,
            url: `/api/assets/${stored.id}`,
        });
    });
    app.get("/api/assets/:id", async (request, response) => {
        response.status(501).json({
            error: "Asset streaming is not wired in this MVP yet",
            id: request.params.id,
        });
    });
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get(/.*/, (_request, response) => {
        response.sendFile(path.join(distDir, "index.html"));
    });
    return app;
};
