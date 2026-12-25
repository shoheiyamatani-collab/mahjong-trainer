import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { meldDisplayAssets, TileStrip } from "./TileFigures";

describe("concealed-kan presentation", () => {
  it.each(["man1","pin9","ji6","sou7"])("places both backs outside for %s", (tile) => {
    const source = [tile,tile,tile,tile];
    expect(meldDisplayAssets("ankan", source)).toEqual(["back",tile,tile,"back"]);
    expect(source).toEqual([tile,tile,tile,tile]);
    expect(meldDisplayAssets("kan",source)).toEqual(source);
  });
  it("reveals red five regardless of its original position without altering the data", () => {
    for (let i=0;i<4;i++) {
      const source = Array<string>(4).fill("man5");
      source[i] = "aka3";
      expect(meldDisplayAssets("ankan",source)).toEqual(["back","aka3","man5","back"]);
      expect(source[i]).toBe("aka3");
    }
  });
  it("renders exactly two backs and two tile faces with accessible alt text", () => {
    const html=renderToStaticMarkup(<TileStrip tiles={meldDisplayAssets("ankan",Array(4).fill("pin9"))}/>);
    expect([...html.matchAll(/<img[^>]*src="([^"]+)"/g)].map(m=>m[1])).toEqual(["/tiles/back.svg","/tiles/pin9-66-90-l-emb.png","/tiles/pin9-66-90-l-emb.png","/tiles/back.svg"]);
    expect(html.match(/alt="伏せ牌"/g)).toHaveLength(2);
  });
});
