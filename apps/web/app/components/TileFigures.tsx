export type TileFigureRow = {
  label: string;
  tiles: string[];
  meld?: {
    label?: string;
    tiles: string[];
    calledIndex?: number;
  };
  note?: string;
  resultLabel?: string;
  resultTiles?: string[];
  tone?: "normal" | "answer" | "warning" | "tsumo" | "ron";
};

export type TileFigure = {
  title: string;
  description: string;
  badges?: string[];
  variant?: "tsumo" | "ron";
  speech?: string;
  link?: {
    href: string;
    label: string;
  };
  rows: TileFigureRow[];
};

const tileNames: Record<string, string> = {
  back: "伏せ牌",
  man1: "一萬",
  man2: "二萬",
  man3: "三萬",
  man4: "四萬",
  man5: "五萬",
  man6: "六萬",
  man7: "七萬",
  man8: "八萬",
  man9: "九萬",
  pin1: "一筒",
  pin2: "二筒",
  pin3: "三筒",
  pin4: "四筒",
  pin5: "五筒",
  pin6: "六筒",
  pin7: "七筒",
  pin8: "八筒",
  pin9: "九筒",
  sou1: "一索",
  sou2: "二索",
  sou3: "三索",
  sou4: "四索",
  sou5: "五索",
  sou6: "六索",
  sou7: "七索",
  sou8: "八索",
  sou9: "九索",
  ji1: "東",
  ji2: "南",
  ji3: "西",
  ji4: "北",
  ji5: "發",
  ji6: "白",
  ji7: "中",
  aka1: "赤五筒", aka2: "赤五索", aka3: "赤五萬"
};

export function getTileName(tile: string) {
  return tileNames[tile] ?? tile;
}

export function ArticleTileFigures({ figures }: { figures?: TileFigure[] }) {
  if (!figures?.length) return null;

  return (
    <section className="articleSection tileFigureSection">
      <h2>牌で見る例</h2>
      <div className="tileFigureGrid">
        {figures.map((figure) => (
          <article className={`tileFigureCard${figure.variant ? ` variant-${figure.variant}` : ""}`} key={figure.title}>
            <div className="tileFigureHeader">
              <h3>{figure.title}</h3>
              {figure.badges?.length ? (
                <div className="tileFigureBadges">
                  {figure.badges.map((badge) => (
                    <span key={badge}>{badge}</span>
                  ))}
                </div>
              ) : null}
            </div>
            {figure.speech ? <p className="tileFigureSpeech">{figure.speech}</p> : null}
            <p>{figure.description}</p>
            <div className="tileFigureRows">
              {figure.rows.map((row, index) => (
                <div className={`tileFigureRow tone-${row.tone ?? "normal"}`} key={`${figure.title}-${row.label}-${index}`}>
                  <div className="tileFigureRowLabel">{row.label}</div>
                  <TileStrip tiles={row.tiles} />
                  {row.resultTiles?.length ? (
                    <>
                      <div className="tileFigureArrow" aria-hidden="true">
                        →
                      </div>
                      <div className="tileFigureResult">
                        {row.resultLabel ? <span>{row.resultLabel}</span> : null}
                        <TileStrip tiles={row.resultTiles} compact />
                      </div>
                    </>
                  ) : null}
                  {row.meld ? (
                    <div className="tileFigureMeld">
                      {row.meld.label ? <span>{row.meld.label}</span> : null}
                      <div className="articleMeldStrip" aria-label={row.meld.tiles.map(getTileName).join("、")}>
                        {row.meld.tiles.map((tile, meldIndex) => (
                          <span className={row.meld?.calledIndex === meldIndex ? "articleMeldTile called" : "articleMeldTile"} key={`${row.label}-meld-${tile}-${meldIndex}`}>
                            <img src={`/tiles/${tile}-66-90-l-emb.png`} alt="" />
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  {row.note ? <p className="tileFigureNote">{row.note}</p> : null}
                </div>
              ))}
            </div>
            {figure.link ? (
              <a className="tileFigureLink" href={figure.link.href}>
                {figure.link.label}
              </a>
            ) : null}
          </article>
        ))}
      </div>
    </section>
  );
}

export function tileAssetName(tile: string, red = false): string {
  if (/^[1-9][mps]$/.test(tile)) {
    const suit = tile[1] as "m" | "p" | "s";
    if (red && tile[0] === "5") return `aka${{ m: 3, p: 1, s: 2 }[suit]}`;
    return `${{ m: "man", p: "pin", s: "sou" }[suit]}${tile[0]}`;
  }
  return ({ 東: "ji1", 南: "ji2", 西: "ji3", 北: "ji4", 發: "ji5", 白: "ji6", 中: "ji7" } as Record<string, string>)[tile] ?? tile;
}

export function tileImagePath(asset: string): string {
  return asset === "back" ? "/tiles/back.svg" : `/tiles/${asset}-66-90-l-emb.png`;
}

/** Display only. Never mutate the four tiles used for scoring. Keep a red five visible if present. */
export function meldDisplayAssets(kind: string | undefined, assets: readonly string[]): string[] {
  if (kind !== "ankan" || assets.length !== 4) return [...assets];
  const ordered = [...assets].sort((a, b) => Number(b.startsWith("aka")) - Number(a.startsWith("aka")));
  return ["back", ordered[0]!, ordered[1]!, "back"];
}

export function TileStrip({ tiles, compact = false }: { tiles: string[]; compact?: boolean }) {
  return (
    <div className={compact ? "articleTileStrip compact" : "articleTileStrip"} aria-label={tiles.map(getTileName).join("、")}>
      {tiles.map((tile, index) => (
        <img key={`${tile}-${index}`} src={tileImagePath(tile)} alt={getTileName(tile)} />
      ))}
    </div>
  );
}
