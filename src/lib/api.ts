import type { RoomBootstrapResponse, ShareResponse } from "./types";

async function request<T>(input: string, init?: RequestInit): Promise<T> {
  const response = await fetch(input, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    throw new Error(`Request failed with ${response.status}`);
  }

  return (await response.json()) as T;
}

export const createRoom = () =>
  request<RoomBootstrapResponse>("/api/rooms", {
    method: "POST",
  });

export const fetchRoom = (roomId: string, token: string) =>
  request<RoomBootstrapResponse>(`/api/rooms/${roomId}?token=${encodeURIComponent(token)}`);

export const createShareLink = (roomId: string, token: string) =>
  request<ShareResponse>("/api/share-links", {
    method: "POST",
    body: JSON.stringify({
      roomId,
      token,
    }),
  });

export const fetchShareScene = (token: string) =>
  request<RoomBootstrapResponse>(`/api/share/${token}`);
