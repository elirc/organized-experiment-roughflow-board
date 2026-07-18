import { del, get, set } from "idb-keyval";
import type { LibraryItems, SceneSnapshot } from "./types";

const LIBRARY_KEY = "roughflow:library";

export const saveScene = (key: string, scene: SceneSnapshot) => set(`roughflow:${key}`, scene);

export const readStoredScene = (key: string) => get<SceneSnapshot>(`roughflow:${key}`);

export const clearStoredScene = (key: string) => del(`roughflow:${key}`);

export const saveLibrary = (items: LibraryItems) => set(LIBRARY_KEY, items);

export const readStoredLibrary = () => get<LibraryItems>(LIBRARY_KEY);
