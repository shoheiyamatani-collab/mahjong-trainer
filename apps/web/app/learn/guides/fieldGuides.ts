import { competitionRules, sanmaRules, tenhouRules } from "../editorial";
import { basicWaits, handAssets, tileNames, waitExample } from "../editorialHands";
import { sanmaDiscards, sanmaHands, sanmaProgress, scoreCallCases, scoreCallResult } from "./fieldExamples";
import type { LearningGuide } from "./guideData";
import { checkerHref, shantenWords } from "./practicalArticles/studyAnalysis";

const guideLink = (slug: string, label: string) => ({ href: `/learn/guides/${slug}`, label });
const diagram = (label: string, hand: string) => ({ label, tiles: handAssets(hand) });
const createdAt = "2026-12-06";
const publishedAt = "2026-12-06"; // Cloudflare production deployment of bd2f255.
type FieldGuide = Omit<LearningGuide, "seoTitle" | "figures" | "editorial" | "library"> & { library: NonNullable<LearningGuide["library"]> };
const finish = (guide: FieldGuide): LearningGuide => ({ ...guide, seoTitle: guide.title, figures: [], editorial: { createdAt, publishedAt } });

const sanmaChoices = sanmaDiscards(sanmaHands.compare, ["1m", "白", "7p"]);
const beforePon = sanmaProgress(sanmaHands.beforePon);
const afterPon = sanmaProgress(sanmaHands.afterPon, "白白白", "北");
const keepNorth = sanmaProgress(sanmaHands.keepNorth);
const extractNorth = sanmaProgress(sanmaHands.extractNorth, "", "北9m");
const furitenHand = waitExample(basicWaits[0]!.hand, "6m");
const discardReviewA = "23466m45689p3467s";
const discardReviewB = "23455m34567p56s白白";
const scoreFormat = new Intl.NumberFormat("ja-JP");

export const fieldGuides: LearningGuide[] = [
  finish({
    slug: "first-parlor-manners",
    title: "雀荘で初めて打つ人の流れとマナー",
    description: "初めて対面で麻雀を打つときに、卓のルール確認、発声、牌の扱い、点棒の受け渡しを順に確認します。",
    lead: "対面で初めて打つときは、上手に打つことより、分からない操作を始める前に聞けることが大切です。席に着くまで、対局中、アガった後の順に、迷った手をどこで止めればよいかを整理します。",
    takeaways: ["席や卓の操作は案内を受けてから", "鳴きやアガリは牌を動かす前に発声", "和了牌・手牌・点棒は確認が済むまで分けておく"],
    sections: [
      { heading: "入店したら、初めてだと伝えて確認する", paragraphs: ["受付で対面の麻雀は初めてと伝えます。案内された卓で、席の決め方、点棒の確認、最初に親を決める方法、卓の操作を教わってから始めます。店ごとにルールが違うため、事前確認が必要です。", "最初に確認したいのは人数、鳴いたタンヤオの可否、赤牌、点数申告の方法です。一度に覚えきれなければ、判断に迷ったときは誰に聞くかを先に確認してください。"] },
      { heading: "自分の番かを確かめ、牌は一つずつ動かす", paragraphs: ["前の打牌に対する鳴きやアガリの確認が済んでから、自分の番に1枚ツモり、1枚捨てます。順番が分からなくなったときは、山にも他家の捨て牌にも触れずに確認します。", "ポン・チーは、該当する捨て牌が出たとき、先に声を出してから公開と取り込みを行います。下の例で白が出たときは、白の位置だけでなく、ほかの人のアガリ宣言がないかも確かめます。後から訂正が必要なときは自己判断で牌を戻さず、卓の進行をいったん止めます。"], diagrams: [diagram("白をポンするか考える手牌13枚", sanmaHands.beforePon)], link: { href: "/learn/calling", label: "鳴きの宣言と手牌の扱いを復習する" } },
      { heading: "アガリの発声から、点棒を動かすまで", paragraphs: ["ロンとツモを区別して発声し、最後に来た牌が分かるように離して示します。点数に自信がなければ役と親子、ロンかツモかを伝え、手牌を崩す前に確認を頼みます。", "アガリと点数を同卓者で確認してから、点棒を卓上の分かりやすい場所へ置きます。支払う人と受け取る人が確認するまでは、複数人の点棒をまとめません。終局後も、今の局の精算を済ませてから卓を片づけます。"], sources: [{ ...competitionRules, label: "最高位戦競技規定：発声・和了宣言・点棒授受（競技の一例）" }] }
    ],
    toolLink: { href: "/trainer/call-or-pass", label: "ポンやチーの判断を練習する", description: "発声を練習する前に、鳴いた後の役と手牌を確認します。" },
    relatedSlugs: ["beginner-table-troubles", "calling-decision", "score-announcement-mistakes"],
    library: { category: "foundation", level: "初級", keywords: "対面 発声 初めて 卓 点棒 マナー", themes: ["対面", "鳴き・発声", "点棒"] }
  }),
  finish({
    slug: "beginner-table-troubles",
    title: "初心者が卓でつまずく場面と対処",
    description: "フリテン、鳴きの発声、待ちの見落とし、点数申告で迷ったときに、何を確認してどこで練習するかを整理します。",
    lead: "卓では、急いで答えるより「何がまだ分からないか」を一つずつ切り分ける方がミスを防げます。発声と和了判断、待ちと点数では、確認する順序が異なります。",
    takeaways: ["フリテンでは河と待ち全体を照合", "鳴くなら次の動作より先に発声", "点数が不明なら牌を崩す前に確認"],
    sections: [
      { heading: "両面の片方だけを見て、ロンしてしまう", paragraphs: [`下の13枚の待ちは${tileNames(furitenHand.result.waits)}です。自分の河に6萬があれば、場に3萬が出てもロンできません。3萬だけ見るのではなく、先に今の待ちを全部挙げ、その後に河を確認します。`, "鳴かれて自分の捨て牌の位置から移った牌も、もとは自分が切った牌です。捨て牌フリテンでロンできないときも、役がありツモの条件を満たせばツモアガリはできます。"], diagrams: [diagram("4・5萬の両面が残った13枚", basicWaits[0]!.hand)], link: guideLink("furiten-basics", "フリテンの種類ごとにロンの可否を確認する") },
      { heading: "鳴くつもりで牌をつかむ、または発声が遅れる", paragraphs: ["鳴く場合は、相手の打牌が出たところで発声し、動作はその後です。遅れて気づいても、すでに他家がツモに入った牌をさかのぼって取らず、卓の規定に従います。", "判断が間に合わない人は、手牌の向きを整えるたびに『何が出たら鳴くか』『鳴いたら最初に何を切るか』を一つだけ決めておくと、実際に牌が出てから全部を組み立てずに済みます。"], link: { href: "/trainer/call-or-pass", label: "鳴いた後に役が残るか練習する" } },
      { heading: "待ちを一つ見つけて探すのをやめる", paragraphs: ["完成面子が見つかっても、同じ牌が別の順子や雀頭に移ることがあります。端から順子を抜き、反対側からも分け直し、最後に雀頭を動かします。分解ごとの候補を合算し、同じ牌は一度だけ挙げます。"], link: { href: "/trainer/seven-tile", label: "7枚形で、見落とした待ちを振り返る" } },
      { heading: "点数が分からず、牌を崩してしまう", paragraphs: ["和了牌、鳴き、親子、ロン・ツモの状態を残したまま確認します。翻数が分かっても、平和ツモと門前ロンでは符の扱いが違います。局の進行を優先して数字を推測するのではなく、同卓者や進行役と確認します。"], sources: [competitionRules, tenhouRules], link: guideLink("score-announcement-mistakes", "点数申告で迷いやすい5つの例を確かめる") }
    ],
    toolLink: { href: "/training/yaku-quiz", label: "役判定クイズでアガリ条件を練習する", description: "形がそろった後に、門前・副露に応じて役を見分けます。" },
    relatedSlugs: ["first-parlor-manners", "furiten-basics", "wait-types", "score-announcement-mistakes"],
    library: { category: "foundation", level: "初級", keywords: "フリテン 発声 待ち 点数申告 対面", themes: ["和了", "待ち", "フリテン"] }
  }),
  finish({
    slug: "three-player-mahjong-basics",
    title: "三人麻雀入門・四人麻雀との違い",
    description: "三人麻雀と四人麻雀の違いを、使用牌、チー、北抜き、ツモの点棒移動に分けて確認します。",
    lead: "三人麻雀は、四人麻雀から一人減らすだけではありません。最初に確認するのは、使わない牌・鳴ける種類・北の扱い・ツモの支払いです。この四つが違うと、同じ手牌を見ても判断が変わります。",
    takeaways: ["代表例では萬子の2〜8を使わず、1・9萬は使う", "北は抜ける卓と、役牌などとして使う卓がある", "ツモの不足分をどう精算するかは卓のルール次第"],
    sections: [
      { heading: "初めに、牌の種類と鳴ける範囲を確認", paragraphs: ["ここでは2〜8萬を使わず、チーなしの例を基準とします。筒子・索子と字牌、1・9萬は使います。1萬は2萬を引いて順子へ伸ばすのではなく、重なりを対子や刻子に使うか、必要な役に残す牌です。", "チーなしなら、上家が必要な牌を捨てても順子は公開できません。ポンとカンは別です。四人麻雀ではチーも見込んで残すターツを、三人麻雀ではまず自分で引く経路から考えます。"], diagrams: [diagram("2〜8萬を含まない手牌13枚", sanmaHands.beforePon)] },
      { heading: "北を抜けるか、手の中に残すか", paragraphs: ["北抜きがあるルールでは、規定のタイミングで北を公開し、補充牌を引きます。北を手から抜くと、その北は元の対子や面子の一部には使えません。抜けるからといって、雀頭を崩してまで常に抜くわけではありません。", "北を役牌として扱う例もあります。北の扱いだけでなく、抜いた場合の一発の扱いや、北へのロンが認められる条件も、採用ルールを確認します。"] },
      { heading: "ツモの支払いは二人。残り一人分の扱いは異なる", paragraphs: ["四人麻雀ではツモ時に三人が支払います。三人麻雀では二人です。四人時にいない席に相当する支払い分を加えない方式と、残る二人に配分する方式があります。どちらの点数表を使うかで精算後の持ち点が変わります。", "雀フォリオの点数計算は四人打ち用です。三人打ちでは、対局で採用している点数表と本場の扱いを確認してください。"], sources: sanmaRules, link: guideLink("three-player-tile-efficiency", "三人麻雀の打牌と鳴きの3局面を読む") }
    ],
    toolLink: { href: "/learn/roadmap", label: "四人麻雀の基本と照らす", description: "手牌の作り方やポン・チーなど、共通する考え方も確認できます。" },
    relatedSlugs: ["three-player-tile-efficiency", "rule-differences-and-calling", "calling-decision"],
    library: { category: "foundation", level: "初級", keywords: "三麻 三人 北抜き ツモ損 チー 108枚", themes: ["三人麻雀", "北抜き", "ツモ精算"] }
  }),
  finish({
    slug: "three-player-tile-efficiency",
    title: "三人麻雀の牌効率と鳴き判断",
    description: "1・9萬の扱い、北を残す条件、白ポンの前後を、三人麻雀用の合法な牌姿3例で比較します。",
    lead: "三人麻雀では、使えない牌を受け入れから外し、チーできないターツを自力で進める経路を考えます。ここでは2〜8萬なし、チーなし、北抜きありという前提だけを置き、アガリの確率や打点の強さは断定しません。",
    takeaways: ["1・9萬は刻子や雀頭に使う", "ポン前に、役と鳴いた後の一打を確認", "北を抜く前に、雀頭とテンパイが残るか確認"],
    sections: [
      { heading: "局面1：1・9萬は横に伸びない", paragraphs: ["1萬・9萬・白はいずれも孤立しています。この手で白を残すと後に重ねて役牌を使う余地がありますが、今の白1枚だけでは役はなく、ポンもできません。6・7筒を壊すと、枚数が増えて見えても二向聴に戻ります。", "表は通常手を対象に、次の一手だけを比べています。使わない萬子は枚数に入れず、場に出ている牌があればさらに差し引きます。"], diagrams: [diagram("打牌を比べる14枚", sanmaHands.compare)], table: { caption: "2〜8萬を除外した、選択肢の一部", headers: ["打牌", "進行", "有効牌・枚数"], rows: sanmaChoices.map((row) => [tileNames([row.discard]), shantenWords(row.shanten), `${tileNames(row.tiles)} ／ ${row.copies}枚`]) } },
      { heading: "局面2：白をポンするなら、北を切るところまで考える", paragraphs: [`白が出る前は${shantenWords(beforePon.shanten)}。白をポンして北を切ると、1萬の雀頭を残して${tileNames(afterPon.waits)}待ち（手牌と副露を除いた${afterPon.ukeireCount}枚）のテンパイです。白で役があるため、鳴いた後も和了の条件を満たせます。`, "ここで鳴く価値は、白が役になるうえにテンパイまで進む点です。単に鳴ける牌が出たからではありません。北を残す別の打牌や、他家の攻撃で初手が危険になる場面では結論を固定しません。"], diagrams: [diagram("白が出る前の13枚", sanmaHands.beforePon), { label: "打北後：手牌10枚＋白のポン3枚", tiles: [...handAssets(sanmaHands.afterPon), ...handAssets("白白白")] }] },
      { heading: "局面3：雀頭の北を抜くとどうなるか", paragraphs: [`1萬を切れば北北を雀頭にして${tileNames(keepNorth.waits)}待ちです。別の選択として、14枚の手番で北を1枚抜き、補充した9萬を切ったと仮定すると、雀頭がなくなって${shantenWords(extractNorth.shanten)}に戻ります。`, "比較しているのは補充牌を9萬と置いた一経路です。別の牌を引けばテンパイを取り直せることもあります。北を抜くかは、今のテンパイの価値と、手を作り直す必要があるかを分けて考えてください。"], diagrams: [diagram("北を残して1萬を切った13枚", sanmaHands.keepNorth), diagram("北を抜き、補充した9萬を切った13枚", sanmaHands.extractNorth)], sources: sanmaRules }
    ],
    toolLink: { href: "/trainer/call-or-pass", label: "役と進行を分けて鳴きを練習する", description: "この練習自体は四人打ちです。鳴く前に役と鳴いた後の打牌を確認する手順を復習できます。" },
    relatedSlugs: ["three-player-mahjong-basics", "calling-decision", "one-shanten-ukeire"],
    library: { category: "decision", level: "中級", keywords: "三麻 牌効率 鳴き 北抜き 白ポン", themes: ["三人麻雀", "牌効率", "鳴き"] }
  }),
  finish({
    slug: "discard-review-method",
    title: "実戦の何切る検討の型",
    description: "巡目・点棒・ドラ・安全牌を先に記録し、条件が変わると打牌候補がどう変わるかを2局面で確認します。",
    lead: "対局後に正解牌だけを覚えても、別の局面では同じ理由が通用しません。まず局面を記録し、二つ以上の候補を並べ、変える条件を一つだけ選びます。実際に引いた牌は最初の比較から外します。以下の2局面は検討の手順を学ぶための構成例です。",
    takeaways: ["打った時点で分かる情報だけ残す", "進行度が同じ候補の有効牌を比べる", "結論が変わる条件を一文で説明する"],
    sections: [
      { heading: "局面1：同じ12枚でも、場に7筒が2枚ある", paragraphs: ["東2局5巡目、南家。全員25,000点、他家の攻撃なし。ドラは9筒（表示牌8筒）。河に7筒が2枚見えています。筒子の89を払う8筒切りと、索子側に手を入れる3索切りを比べます。"],
        caseStudies: [{ id: "review-public", title: "未見枚数の差が、どの牌から出たか", situation: "下の表では手牌・打牌・見えている7筒2枚とドラ表示牌8筒を反映します。", visible: "778p", hands: [{ label: "打牌前の14枚", tiles: discardReviewA, discards: ["8p", "3s"] }],
          options: [{ label: "8筒切り", reason: "7筒を受ける経路を外し、索子でテンパイを目指します。ドラの9筒は残りますが、その時点で使い切れるとは限りません。" }, { label: "3索切り", reason: "89筒を残し、7筒を受ける経路はありますが、この局面では見えている分だけ受け入れが細くなっています。" }],
          conclusion: "場に7筒が0枚なら、この2候補は手牌上どちらも受け入れ12枚です。見えていた2枚が差の理由であり、次に7筒を実際に引いたかどうかは、この時点の比較を変えません。" }] },
      { heading: "局面2：同じ進行でも、リーチ相手の現物を先に見る", paragraphs: ["南3局8巡目。南家の自分29,000点、東家31,000点、西家22,000点、北家18,000点（西家の供託前）。西家からリーチが入り、河に白が1枚あります。ドラは9索（表示牌8索）。二萬と白を比べます。"],
        caseStudies: [{ id: "review-safety", title: "受け入れが同じなら、今通る牌はどれか", situation: "西家に対する安全度を比べます。ほかの二人からの攻撃や対応は、この例では保留します。", rivers: [{ label: "西家の河のうち確認する牌", tiles: ["白"] }], visible: "8s", hands: [{ label: "打牌前の14枚", tiles: discardReviewB, discards: ["2m", "白"] }],
          options: [{ label: "白切り", reason: "西家の現物で、手の進行を保てます。残りの白が次巡以降にも西家への現物になる点は別に確認します。" }, { label: "二萬切り", reason: "白の対子を残せますが、西家への安全情報は示されていません。受け入れが並ぶこと自体は、危険牌を通す理由になりません。" }],
          conclusion: "白が現物でない場合や、別の相手の攻撃が加わった場合には安全度を付け直します。一人に通ることと、卓全体で安全であることを混ぜません。" }] },
      { heading: "検討ノートに残すのは、答えではなく分かれ目", paragraphs: ["『巡目と点棒』『見えていた牌』『候補を切った後の進行』『条件を一つ変えるとどうなるか』の四列でメモします。チェッカーが測るのは牌理であり、他家の待ちや放銃率は分かりません。"],
        sources: [{ ...competitionRules, label: "最高位戦競技規定：和了とフリテンの前提（戦術は独自の教材）" }] }
    ],
    toolLink: { href: checkerHref(discardReviewA), label: "局面1の14枚を牌理チェッカーに読み込む", description: "手牌だけを読み込みます。河の7筒2枚とドラ表示牌8筒は本文の条件に合わせて追加入力してください。" },
    additionalTools: [{ href: "/trainer/push-or-fold", label: "押し引きの局面で試す", description: "受け入れに加え、相手別に通る牌を振り返ります。" }],
    relatedSlugs: ["mahjong-checker-examples", "equal-ukeire-tiebreakers", "borderline-push-fold"],
    library: { category: "judgment", level: "中級", keywords: "何切る 牌譜 検討 振り返り 現物", themes: ["対局後の検討", "受け入れ", "守備"] }
  }),
  finish({
    slug: "score-announcement-mistakes",
    title: "点数申告で間違えやすい5つの例",
    description: "24符の切り上げ、平和ツモ、七対子、親子のツモ、供託を、点数計算で検証した牌姿で比較します。",
    lead: "アガったときは、合計点を口にする前に、誰がいくら支払うかを確かめます。和了牌と副露を残し、役・翻・符、親子、ロン・ツモ、本場・供託の順に見れば、誤りの場所を見つけやすくなります。",
    takeaways: ["通常符の切り上げと、20符・25符の例外を分ける", "ツモは支払う側ごとに申告する", "放銃者の支払いと供託を混同しない"],
    sections: [
      ...scoreCallCases.map((example) => {
        const result = scoreCallResult(example);
        const payments = result.score.payments.map(({ label, points }) => `${label === "子全員" ? "子3人が各" : label === "子" ? "子2人が各" : label + "から"}${scoreFormat.format(points)}点`).join("、");
        return {
          heading: example.heading,
          paragraphs: [
            `東場・${example.input.isDealer ? "東家（親）" : "南家（子）"}。${tileNames([example.input.winningTile])}${example.input.winMethod === "tsumo" ? "ツモ" : "ロン"}、リーチ${example.input.riichi ? "あり" : "なし"}。ドラ・一発・裏ドラなし、${example.input.honba ?? 0}本場・供託${example.input.riichiSticks ?? 0}本。`,
            example.cue,
            `役は${result.yaku.map(({ name }) => name).join("・")}。${result.score.han}翻${result.fu?.roundedFu}符で、${payments}。受け取り合計は${scoreFormat.format(result.score.totalPoints)}点です。`
          ],
          diagrams: [{ label: example.input.melds?.length ? "完成時：手牌11枚＋白のポン3枚" : "和了牌を含む完成14枚", tiles: [...handAssets(example.handText), ...(example.input.melds?.length ? handAssets("白白白") : [])] }],
          link: "presetId" in example && example.presetId ? { label: "この条件を点数計算ツールで再現する", href: `/tools?example=${example.presetId}#score-workspace` } : undefined
        };
      }),
      { heading: "卓では、先に待ってもらう", paragraphs: ["迷ったら手牌を崩さず、和了牌、親子、和了方法を伝えて確認します。四人打ちの学習例で、和了の承認手順や申告順は採用ルールに従ってください。"], sources: [competitionRules, tenhouRules] }
    ],
    toolLink: { href: "/tools", label: "点数計算ツールで申告を確かめる", description: "第3例と第4例は親子・和了方法を本文に合わせて入力します。結果の和了点と支払いの内訳を見比べてください。" },
    additionalTools: [{ href: "/trainer/score", label: "点数計算を練習する", description: "翻・符だけでなく、子と親の支払い方まで答えます。" }],
    relatedSlugs: ["fu-calculation", "score-calculation-practice", "beginner-table-troubles"],
    library: { category: "scoring", level: "初級", keywords: "点数申告 切り上げ 平和ツモ 七対子 本場 供託", themes: ["点数申告", "符", "親子・ロンツモ"] }
  })
];
