import type {
  AppState,
  BinaryFiles,
  ExcalidrawInitialDataState,
} from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { LibraryItems, SceneSnapshot } from "./types.js";

const compareElements = (left: ExcalidrawElement, right: ExcalidrawElement) => {
  const leftVersion = left.version ?? 0;
  const rightVersion = right.version ?? 0;

  if (leftVersion !== rightVersion) {
    return leftVersion - rightVersion;
  }

  const leftUpdated = left.updated ?? 0;
  const rightUpdated = right.updated ?? 0;
  if (leftUpdated !== rightUpdated) {
    return leftUpdated - rightUpdated;
  }

  const leftNonce = left.versionNonce ?? 0;
  const rightNonce = right.versionNonce ?? 0;
  return leftNonce - rightNonce;
};

const mergeElements = (
  first: readonly ExcalidrawElement[],
  second: readonly ExcalidrawElement[],
) => {
  const map = new Map<string, ExcalidrawElement>();

  for (const element of [...first, ...second]) {
    const current = map.get(element.id);
    if (!current || compareElements(current, element) <= 0) {
      map.set(element.id, element);
    }
  }

  return [...map.values()].sort((left, right) => {
    if (typeof left.index === "string" && typeof right.index === "string") {
      return left.index.localeCompare(right.index);
    }
    return (left.updated ?? 0) - (right.updated ?? 0);
  });
};

const mergeFiles = (first: BinaryFiles, second: BinaryFiles): BinaryFiles => ({
  ...first,
  ...second,
});

export const emptyScene = (name: string): SceneSnapshot => ({
  elements: [],
  appState: {
    viewBackgroundColor: "#f6efe2",
    currentItemRoughness: 2,
    currentItemStrokeColor: "#1f2937",
    currentItemBackgroundColor: "#ffffff",
    name,
  },
  files: {},
  libraryItems: [],
  updatedAt: Date.now(),
  name,
});

export const cloneScene = (scene: SceneSnapshot): SceneSnapshot => ({
  elements: [...scene.elements],
  appState: { ...scene.appState },
  files: { ...scene.files },
  libraryItems: [...scene.libraryItems],
  updatedAt: scene.updatedAt,
  name: scene.name,
});

export const mergeScenes = (primary: SceneSnapshot, secondary: SceneSnapshot): SceneSnapshot => {
  const elements = mergeElements(primary.elements, secondary.elements);
  const files = mergeFiles(primary.files, secondary.files);
  const preferredState =
    (primary.updatedAt ?? 0) >= (secondary.updatedAt ?? 0) ? primary.appState : secondary.appState;
  const preferredName =
    (primary.updatedAt ?? 0) >= (secondary.updatedAt ?? 0) ? primary.name : secondary.name;

  return {
    elements,
    appState: {
      ...secondary.appState,
      ...primary.appState,
      ...preferredState,
    },
    files,
    libraryItems:
      primary.libraryItems.length >= secondary.libraryItems.length
        ? [...primary.libraryItems]
        : [...secondary.libraryItems],
    updatedAt: Math.max(primary.updatedAt ?? 0, secondary.updatedAt ?? 0, Date.now()),
    name: preferredName || secondary.name || primary.name,
  };
};

export const sceneToInitialData = (
  scene: SceneSnapshot,
  libraryItems: LibraryItems,
): ExcalidrawInitialDataState => ({
  elements: scene.elements,
  appState: scene.appState as Partial<AppState>,
  files: scene.files,
  libraryItems,
});
