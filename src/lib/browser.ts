import type { AppState } from "@excalidraw/excalidraw/types";

export const saveBlob = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
};

export const throttle = <Args extends unknown[]>(
  callback: (...args: Args) => void | Promise<void>,
  waitMs: number,
) => {
  let timeout: number | null = null;
  let nextArgs: Args | null = null;

  const flush = () => {
    if (!nextArgs) {
      timeout = null;
      return;
    }

    const currentArgs = nextArgs;
    nextArgs = null;
    void callback(...currentArgs);
    timeout = window.setTimeout(flush, waitMs);
  };

  return (...args: Args) => {
    nextArgs = args;
    if (timeout === null) {
      void callback(...args);
      timeout = window.setTimeout(flush, waitMs);
    }
  };
};

export const pickExportAppState = (appState: AppState): Partial<AppState> => ({
  name: appState.name,
  viewBackgroundColor: appState.viewBackgroundColor,
  currentItemStrokeColor: appState.currentItemStrokeColor,
  currentItemBackgroundColor: appState.currentItemBackgroundColor,
  currentItemFillStyle: appState.currentItemFillStyle,
  currentItemStrokeWidth: appState.currentItemStrokeWidth,
  currentItemStrokeStyle: appState.currentItemStrokeStyle,
  currentItemRoughness: appState.currentItemRoughness,
  currentItemOpacity: appState.currentItemOpacity,
  currentItemFontFamily: appState.currentItemFontFamily,
  currentItemFontSize: appState.currentItemFontSize,
  currentItemEndArrowhead: appState.currentItemEndArrowhead,
  currentItemStartArrowhead: appState.currentItemStartArrowhead,
  zoom: appState.zoom,
  scrollX: appState.scrollX,
  scrollY: appState.scrollY,
  gridSize: appState.gridSize,
  theme: appState.theme,
});
