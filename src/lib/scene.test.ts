import { describe, expect, it } from "vitest";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { emptyScene, mergeScenes } from "./scene";
import type { SceneSnapshot } from "./types";

const makeElement = (id: string, version: number, updated: number) =>
  ({
    id,
    type: "rectangle",
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    angle: 0,
    strokeColor: "#000",
    backgroundColor: "transparent",
    fillStyle: "hachure",
    strokeWidth: 1,
    strokeStyle: "solid",
    roughness: 1,
    opacity: 100,
    groupIds: [],
    frameId: null,
    roundness: null,
    seed: 1,
    version,
    versionNonce: version,
    updated,
    isDeleted: false,
    boundElements: null,
    link: null,
    locked: false,
    index: `${version}` as unknown,
  }) as unknown as ExcalidrawElement;

describe("mergeScenes", () => {
  it("keeps the newest version of each element", () => {
    const left = emptyScene("Left");
    const right = emptyScene("Right");

    const merged = mergeScenes(
      {
        ...left,
        elements: [makeElement("a", 1, 100), makeElement("b", 4, 400)],
        updatedAt: 400,
      } as SceneSnapshot,
      {
        ...right,
        elements: [makeElement("a", 3, 300), makeElement("c", 2, 200)],
        updatedAt: 300,
      } as SceneSnapshot,
    );

    const versions = Object.fromEntries(merged.elements.map((element) => [element.id, element.version]));
    expect(versions).toEqual({ a: 3, b: 4, c: 2 });
  });
});
