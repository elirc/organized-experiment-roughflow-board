const compareElements = (left, right) => {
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
const mergeElements = (first, second) => {
    const map = new Map();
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
const mergeFiles = (first, second) => ({
    ...first,
    ...second,
});
export const emptyScene = (name) => ({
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
export const cloneScene = (scene) => ({
    elements: [...scene.elements],
    appState: { ...scene.appState },
    files: { ...scene.files },
    libraryItems: [...scene.libraryItems],
    updatedAt: scene.updatedAt,
    name: scene.name,
});
export const mergeScenes = (primary, secondary) => {
    const elements = mergeElements(primary.elements, secondary.elements);
    const files = mergeFiles(primary.files, secondary.files);
    const preferredState = (primary.updatedAt ?? 0) >= (secondary.updatedAt ?? 0) ? primary.appState : secondary.appState;
    const preferredName = (primary.updatedAt ?? 0) >= (secondary.updatedAt ?? 0) ? primary.name : secondary.name;
    return {
        elements,
        appState: {
            ...secondary.appState,
            ...primary.appState,
            ...preferredState,
        },
        files,
        libraryItems: primary.libraryItems.length >= secondary.libraryItems.length
            ? [...primary.libraryItems]
            : [...secondary.libraryItems],
        updatedAt: Math.max(primary.updatedAt ?? 0, secondary.updatedAt ?? 0, Date.now()),
        name: preferredName || secondary.name || primary.name,
    };
};
export const sceneToInitialData = (scene, libraryItems) => ({
    elements: scene.elements,
    appState: scene.appState,
    files: scene.files,
    libraryItems: libraryItems,
});
