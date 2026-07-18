import type { AppState } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";

export const selectionBounds = (
  elements: readonly ExcalidrawElement[],
  selectedIds: readonly string[],
) => {
  const picked = elements.filter((element) => selectedIds.includes(element.id) && !element.isDeleted);
  if (picked.length === 0) {
    return null;
  }

  const minX = Math.min(...picked.map((element) => element.x));
  const minY = Math.min(...picked.map((element) => element.y));
  const maxX = Math.max(...picked.map((element) => element.x + element.width));
  const maxY = Math.max(...picked.map((element) => element.y + element.height));

  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
};

export const sceneCoordsToViewport = (
  point: { x: number; y: number },
  appState: Partial<AppState>,
) => {
  const zoom = appState.zoom?.value ?? 1;
  const scrollX = appState.scrollX ?? 0;
  const scrollY = appState.scrollY ?? 0;

  return {
    x: (point.x + scrollX) * zoom,
    y: (point.y + scrollY) * zoom,
  };
};
