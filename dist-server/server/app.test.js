import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
describe("readonly share access", () => {
    it("creates a room and resolves a readonly link", async () => {
        const app = createApp();
        const roomResponse = await request(app).post("/api/rooms").send({});
        expect(roomResponse.status).toBe(200);
        const shareResponse = await request(app).post("/api/share-links").send({
            roomId: roomResponse.body.roomId,
            token: roomResponse.body.editToken,
        });
        expect(shareResponse.status).toBe(200);
        const readonlyResponse = await request(app).get(`/api/share/${shareResponse.body.token}`);
        expect(readonlyResponse.status).toBe(200);
        expect(readonlyResponse.body.readonly).toBe(true);
    });
});
