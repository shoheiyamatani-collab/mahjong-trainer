import { describe, expect, it } from "vitest";
import { getTileName, tileAssetName } from "./TileFigures";

describe("red five tile artwork", () => {
  it.each([
    ["5m", "aka3", "赤五萬", "man5"],
    ["5p", "aka1", "赤五筒", "pin5"],
    ["5s", "aka2", "赤五索", "sou5"]
  ])("matches the artwork and label for %s", (tile, redAsset, name, normalAsset) => {
    expect(tileAssetName(tile, true)).toBe(redAsset);
    expect(getTileName(redAsset)).toBe(name);
    expect(tileAssetName(tile)).toBe(normalAsset);
  });
});
