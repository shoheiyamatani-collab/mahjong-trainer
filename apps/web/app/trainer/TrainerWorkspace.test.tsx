import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import TrainerWorkspace from "./TrainerWorkspace";

vi.mock("next/navigation", () => ({
  usePathname: () => "/trainer/seven-tile"
}));

describe("seven-shape first render", () => {
  it("renders the same hand and answer palette regardless of the random stream", () => {
    const random = vi.spyOn(Math, "random");
    try {
      random.mockReturnValue(0.04);
      const html = renderToStaticMarkup(<TrainerWorkspace />);
      random.mockReturnValue(0.44);
      expect(renderToStaticMarkup(<TrainerWorkspace />)).toBe(html);

      const hand = html.match(/<section class="panel handPanel learningPanel">([\s\S]*?)<\/section>/)?.[1] ?? "";
      const palette = html.match(/<div class="chinitsuAnswerPalette">([\s\S]*?)<\/div>/)?.[1] ?? "";
      const tiles = (markup: string) => [...markup.matchAll(/<img\b[^>]*alt="([1-9][mps])"/g)].map((match) => match[1]);
      expect(tiles(hand)).toEqual(["2m", "3m", "3m", "3m", "4m", "5m", "6m"]);
      expect(tiles(palette)).toEqual(["1m", "2m", "3m", "4m", "5m", "6m", "7m", "8m", "9m"]);
    } finally {
      random.mockRestore();
    }
  });
});
