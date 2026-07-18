import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { nanoid } from "nanoid";
import type { SceneSnapshot } from "../src/lib/types.js";
import { emptyScene, mergeScenes } from "../src/lib/scene.js";

type StoredRoom = {
  roomId: string;
  scene: SceneSnapshot;
  createdAt: number;
  updatedAt: number;
};

type StoredShare = {
  token: string;
  roomId: string;
  createdAt: number;
};

type DatabaseShape = {
  rooms: Record<string, StoredRoom>;
  shares: Record<string, StoredShare>;
};

const DATA_DIR = path.resolve(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "db.json");
const ASSETS_DIR = path.join(DATA_DIR, "assets");

const ensureStorage = async () => {
  await mkdir(DATA_DIR, { recursive: true });
  await mkdir(ASSETS_DIR, { recursive: true });

  try {
    await stat(DB_FILE);
  } catch {
    const initial: DatabaseShape = { rooms: {}, shares: {} };
    await writeFile(DB_FILE, JSON.stringify(initial, null, 2), "utf8");
  }
};

const readDb = async (): Promise<DatabaseShape> => {
  await ensureStorage();
  const raw = await readFile(DB_FILE, "utf8");
  return JSON.parse(raw) as DatabaseShape;
};

const writeDb = async (data: DatabaseShape) => {
  await ensureStorage();
  await writeFile(DB_FILE, JSON.stringify(data, null, 2), "utf8");
};

export const createRoomRecord = async () => {
  const db = await readDb();
  const roomId = nanoid(12);
  const now = Date.now();
  const room: StoredRoom = {
    roomId,
    scene: emptyScene("Untitled board"),
    createdAt: now,
    updatedAt: now,
  };

  db.rooms[roomId] = room;
  await writeDb(db);
  return room;
};

export const getRoomRecord = async (roomId: string) => {
  const db = await readDb();
  return db.rooms[roomId] ?? null;
};

export const saveRoomScene = async (roomId: string, nextScene: SceneSnapshot) => {
  const db = await readDb();
  const room = db.rooms[roomId];
  if (!room) {
    throw new Error("Room not found");
  }

  room.scene = mergeScenes(room.scene, nextScene);
  room.updatedAt = Date.now();
  db.rooms[roomId] = room;
  await writeDb(db);
  return room;
};

export const createShareRecord = async (roomId: string) => {
  const db = await readDb();
  const token = nanoid(18);
  db.shares[token] = {
    token,
    roomId,
    createdAt: Date.now(),
  };
  await writeDb(db);
  return db.shares[token];
};

export const getShareRecord = async (token: string) => {
  const db = await readDb();
  return db.shares[token] ?? null;
};

export const saveAssetBuffer = async (name: string, buffer: Buffer) => {
  await ensureStorage();
  const id = nanoid(16);
  const filePath = path.join(ASSETS_DIR, `${id}-${name}`);
  await writeFile(filePath, buffer);
  return {
    id,
    filePath,
    name,
  };
};
