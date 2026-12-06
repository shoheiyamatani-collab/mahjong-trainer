export type CardStatus = "available" | "comingSoon";

export type LinkTarget = {
  label: string;
  href?: string;
  status?: CardStatus;
};

export type RoadmapStep = {
  step: number;
  title: string;
  description: string;
  readHref: string;
  practice: LinkTarget;
};

export type TrainingItem = {
  title: string;
  difficulty: "入門" | "基本" | "中級" | "高難度";
  target: string;
  focus: string;
  href?: string;
  status: CardStatus;
};

export type ToolItem = {
  title: string;
  description: string;
  beginnerNote: string;
  screenshots: {
    src: string;
    alt: string;
    caption: string;
  }[];
  checks: string[];
  href?: string;
  status: CardStatus;
};

export type RuleItem = {
  title: string;
  description: string;
  href?: string;
  status: CardStatus;
};

export type LearnQuiz = {
  question: string;
  choices: string[];
  choiceTiles?: Record<string, string[]>;
  answer: string;
  explanation: string;
};

export type LearnArticle = {
  slug: string;
  step: number;
  title: string;
  seoTitle: string;
  description: string;
  learnPoints: string[];
  body: string[];
  example: string;
  misconceptions: string[];
  quiz: LearnQuiz;
  relatedPractice: LinkTarget;
  relatedTool: LinkTarget;
};

export const trainerHref = "/trainer";
export const mahjongAnalysisToolHref = "/analysis/mahjong-tool";
export const scoreCalculatorHref = "/tools";

export const learnArticles: LearnArticle[] = [
  {
    slug: "what-is-mahjong",
    step: 1,
    title: "麻雀は何をするゲームか",
    seoTitle: "麻雀とは？初心者向けにゲームの目的をやさしく解説",
    description: "麻雀初心者向けに、麻雀が何をするゲームなのか、アガリを目指す基本だけに絞って説明します。",
    learnPoints: ["麻雀は牌を入れ替えるゲーム", "アガリ形と役をそろえる", "最初は点数より流れを優先する"],
    body: [
      "麻雀は、手元の牌を少しずつ入れ替えながら、アガリの形を作るゲームです。",
      "自分の番が来たら1枚引き、いらない牌を1枚捨てます。このくり返しで、手を完成に近づけます。",
      "細かい点数や難しい役は最初から覚えなくて大丈夫です。まずは「形を作る」「役を1つ用意する」ことを目標にしましょう。"
    ],
    example: "トランプの役作りに近い感覚です。手札を入れ替えながら、決まった組み合わせを目指します。",
    misconceptions: ["点数計算ができないと始められない", "アガリ形だけ作れば必ずアガれる"],
    quiz: {
      question: "麻雀で最初に目指すことはどれですか？",
      choices: ["点数を暗算する", "アガリの形と役をそろえる", "相手の牌を全部覚える"],
      answer: "アガリの形と役をそろえる",
      explanation: "初心者はまず、手を完成させる流れと、役が必要なことを覚えれば十分です。"
    },
    relatedPractice: { label: "麻雀トレーニングを開く", href: trainerHref },
    relatedTool: { label: "受け入れ枚数チェッカーを使う", href: mahjongAnalysisToolHref }
  },
  {
    slug: "tiles",
    step: 2,
    title: "牌の種類を覚える",
    seoTitle: "麻雀牌の種類を初心者向けに解説",
    description: "萬子、筒子、索子、字牌の違いを、麻雀初心者にも分かる言葉で説明します。",
    learnPoints: ["数牌は3種類ある", "字牌は東南西北と白發中", "最初は見た目で分けられれば十分"],
    body: [
      "麻雀の牌は、大きく分けると数牌と字牌があります。",
      "数牌は、萬子、筒子、索子の3種類です。それぞれ1から9まであります。",
      "字牌は、東・南・西・北・白・發・中です。数字はありませんが、役に関係しやすい大事な牌です。"
    ],
    example: "「3萬」「3筒」「3索」は同じ3でも別の牌です。マークの種類まで見て区別します。",
    misconceptions: [],
    quiz: {
      question: "数牌に含まれる種類はどれですか？",
      choices: ["萬子・筒子・索子", "東・南・西", "白・發・中"],
      choiceTiles: {
        "萬子・筒子・索子": ["man1", "man5", "man9", "pin1", "pin5", "pin9", "sou1", "sou5", "sou9"],
        "東・南・西": ["ji1", "ji2", "ji3"],
        "白・發・中": ["ji6", "ji5", "ji7"]
      },
      answer: "萬子・筒子・索子",
      explanation: "数牌は3種類あり、それぞれ1から9まであります。"
    },
    relatedPractice: { label: "牌を選ぶ練習へ", href: trainerHref },
    relatedTool: { label: "受け入れ枚数チェッカーを使う", href: mahjongAnalysisToolHref }
  },
  {
    slug: "draw-and-discard",
    step: 3,
    title: "ツモって捨てる流れを覚える",
    seoTitle: "麻雀のツモと捨て牌の流れを初心者向けに解説",
    description: "麻雀の基本動作である、1枚引いて1枚捨てる流れを初心者向けに説明します。",
    learnPoints: ["自分の番に1枚引く", "手牌から1枚捨てる", "手を完成に近づけるために選ぶ"],
    body: [
      "麻雀の基本は、自分の番に1枚引いて、手元から1枚捨てることです。",
      "引くことをツモ、捨てる牌を捨て牌と呼びます。",
      "どれを捨てるかで、次にアガリやすくなるかが変わります。最初は「仲間が少ない牌」や「使いにくそうな牌」を捨てる感覚で大丈夫です。"
    ],
    example: "手に1萬と9索がぽつんと1枚だけあるなら、ほかの牌とのつながりを見て、使いにくい方を捨てます。",
    misconceptions: ["引いた牌は必ず捨てる", "毎回正解を選ばないと負ける", "字牌は必ず最初に捨てる"],
    quiz: {
      question: "自分の番で基本的に行うことはどれですか？",
      choices: ["2枚引いて1枚捨てる", "1枚引いて1枚捨てる", "手牌を全部入れ替える"],
      answer: "1枚引いて1枚捨てる",
      explanation: "麻雀はこの基本動作をくり返して、手を完成に近づけます。"
    },
    relatedPractice: { label: "何切る問題を解く", href: trainerHref },
    relatedTool: { label: "受け入れ枚数チェッカーを使う", href: mahjongAnalysisToolHref }
  },
  {
    slug: "meld-and-pair",
    step: 4,
    title: "面子・雀頭を覚える",
    seoTitle: "麻雀の面子と雀頭とは？初心者向けに解説",
    description: "麻雀のアガリ形の土台になる面子と雀頭を、順子・刻子の例でやさしく説明します。",
    learnPoints: ["順子と刻子は3枚組", "槓子は4枚で1面子", "雀頭は同じ牌2枚"],
    body: [
      "面子には、同じ種類で数字が連続する順子、同じ牌3枚の刻子、カンで同じ牌4枚をそろえた槓子があります。",
      "雀頭は同じ牌2枚の組み合わせです。頭とも呼ばれます。",
      "通常のアガリ形を確認するときは、まず雀頭の候補を一つ仮置きし、残った牌を面子に分けます。途中で余りが出たら、同じ牌を二つの組で使うのではなく、雀頭の場所を変えて最初から分け直します。",
      "対子が二組ある状態は、どちらも雀頭にしてよいという意味ではありません。一方を雀頭にし、もう一方を刻子にできるか、あるいは順子に組み込めるかを考えます。下の三つの牌姿で、牌をどこに置けば余らないかを確かめましょう。"
    ],
    example: "2・3・4萬は順子、東・東・東は刻子、白・白は雀頭です。",
    misconceptions: ["違う種類の2・3・4でも順子になる", "同じ牌2枚は面子である", "字牌でも順子が作れる"],
    quiz: {
      question: "雀頭とはどんな組み合わせですか？",
      choices: ["同じ牌2枚", "連続した数字3枚", "同じ牌4枚"],
      answer: "同じ牌2枚",
      explanation: "雀頭はアガリ形に1組必要な、同じ牌2枚の組み合わせです。"
    },
    relatedPractice: { label: "7枚形で雀頭と面子を分ける練習", href: "/trainer/seven-tile" },
    relatedTool: { label: "牌理チェッカーで通常手の進み方を見る", href: "/analysis/mahjong-tool", status: "available" }
  },
  {
    slug: "winning-shape",
    step: 5,
    title: "4面子1雀頭を作るとアガリ形になる",
    seoTitle: "麻雀のアガリ形 4面子1雀頭を初心者向けに解説",
    description: "麻雀の基本的なアガリ形である4面子1雀頭を、初心者向けに短く説明します。",
    learnPoints: ["基本のアガリ形は4面子1雀頭", "カンがなければ合計14枚", "七対子などの例外もある"],
    body: [
      "麻雀の基本的なアガリ形は、4つの面子と1つの雀頭です。",
      "カンがなければ、面子4組で12枚、雀頭は2枚なので合計14枚です。カンをした槓子は4枚で1面子に数えるため、カン1回につき使う牌は1枚増えます。",
      "七対子など例外のアガリ形もありますが、最初は4面子1雀頭だけを覚えれば十分です。"
    ],
    example: "123萬、456萬、234筒、777索、白白のように、3枚組が4つと2枚組が1つあれば基本形です。",
    misconceptions: ["3枚組が5つ必要", "雀頭はなくてもよい", "例外形を先に覚えるべき"],
    quiz: {
      question: "基本のアガリ形に必要な雀頭はいくつですか？",
      choices: ["0組", "1組", "4組"],
      answer: "1組",
      explanation: "基本形は4面子1雀頭です。雀頭は同じ牌2枚の組です。"
    },
    relatedPractice: { label: "待ち当て問題を解く", href: trainerHref },
    relatedTool: { label: "麻雀トレーニングで待ちを練習する", href: trainerHref, status: "available" }
  },
  {
    slug: "yaku-required",
    step: 6,
    title: "あがるための役について知ろう",
    seoTitle: "麻雀は役が必要 初心者が最初に覚えるルール",
    description: "麻雀では形が完成しても役がないとアガれないことを、初心者向けに説明します。",
    learnPoints: ["形だけではアガれない", "役が1つ以上必要", "最初はよく使う役だけ覚える"],
    body: [
      "麻雀では、4面子1雀頭の形ができていても、それだけではアガれないことがあります。",
      "アガるには、役が1つ以上必要です。役は「この条件を満たしたらアガれる」という名前付きの条件です。",
      "最初から全部の役を覚える必要はありません。リーチ、タンヤオ、役牌の3つから始めましょう。"
    ],
    example: "きれいに4面子1雀頭ができていても、役が何もなければロンできません。",
    misconceptions: ["形が完成すれば必ずアガれる", "役を全部覚えないと遊べない", "鳴けばいつでも役がつく"],
    quiz: {
      question: "麻雀でアガるために、基本的に形以外で必要なものは何ですか？",
      choices: ["役", "ドラだけ", "同じ数字の牌"],
      answer: "役",
      explanation: "アガリ形に加えて、役が1つ以上必要です。"
    },
    relatedPractice: { label: "役判定クイズを解く", href: "/training/yaku-quiz" },
    relatedTool: { label: "役一覧を見る", href: "/rules/yaku" }
  },
  {
    slug: "tsumo-and-ron",
    step: 7,
    title: "ツモ・ロンを覚える",
    seoTitle: "麻雀のツモとロンの違いを初心者向けに解説",
    description: "自分で引いてアガるツモと、相手の捨て牌でアガるロンの違いを説明します。",
    learnPoints: ["ツモは自分で引いてアガる", "ロンは相手の捨て牌でアガる", "支払い方が変わる"],
    body: [
      "ツモは、自分で引いた牌でアガることです。",
      "ロンは、相手が捨てた牌でアガることです。",
      "点数の支払い方は違いますが、初心者のうちは「自分で引いたらツモ、相手の捨て牌ならロン」と覚えれば大丈夫です。"
    ],
    example: "待っていた5筒を自分で引いたらツモ。相手が5筒を捨てて、それでアガれるならロンです。",
    misconceptions: ["ツモもロンも同じ言葉", "ツモは役がなくてもアガれる"],
    quiz: {
      question: "相手の捨て牌でアガることを何と呼びますか？",
      choices: ["ツモ", "ロン", "テンパイ"],
      answer: "ロン",
      explanation: "ロンは、相手が捨てた牌でアガることです。"
    },
    relatedPractice: { label: "待ち当て問題を解く", href: trainerHref },
    relatedTool: { label: "フリテンでロンできない条件を読む", href: "/learn/guides/furiten-basics" }
  },
  {
    slug: "calling",
    step: 8,
    title: "鳴いたあともアガれる役を考える",
    seoTitle: "麻雀の鳴きとは？初心者向けに注意点を解説",
    description: "チー、ポン、カンの基本と、初心者が鳴く前に確認したい役の考え方を説明します。",
    learnPoints: ["チー・ポンで他家の牌を使う", "暗槓だけなら門前を保つ", "アガリまでに作れる役を考える"],
    body: [
      "相手の捨て牌をもらって順子や刻子を作るのがチーやポンです。チー・ポン・明槓をすると門前ではなくなり、リーチはできません。",
      "役がまだなくても鳴くこと自体はできます。初心者は、鳴いたあと何の役を作ればアガれるかを先に確認しましょう。"
    ],
    example: "白を2枚持っていて、相手の白をポンして白の刻子にすると、場風・自風に関係なく役牌1翻が付きます。",
    misconceptions: ["鳴くほど必ず強い", "どのカンでも門前が崩れる", "役がなくても鳴けばアガれる"],
    quiz: {
      question: "もともと門前のとき、行っても門前のままなのはどれですか？",
      choices: ["ポン", "大明槓", "暗槓"],
      answer: "暗槓",
      explanation: "自分でそろえた4枚を使う暗槓だけなら門前です。ポンや、他家から牌をもらう大明槓では門前ではなくなります。"
    },
    relatedPractice: { label: "鳴くか見送るかを練習する", href: "/trainer/call-or-pass" },
    relatedTool: { label: "役一覧を見る", href: "/rules/yaku" }
  },
  {
    slug: "tenpai-and-wait",
    step: 9,
    title: "テンパイ・待ちを覚える",
    seoTitle: "麻雀のテンパイとは？待ちの意味を初心者向けに解説",
    description: "あと1枚でアガれるテンパイと、アガリ牌である待ちについて初心者向けに説明します。",
    learnPoints: ["テンパイはあと1枚でアガリ形になる状態", "雀頭や面子の取り方を変えてすべての待ちを探す", "ロン・ツモの可否は役やフリテンも確認する"],
    body: [
      "テンパイは、あと1枚でアガリ形が完成する状態です。役が付くかどうかとは別に考えます。",
      "そのあと1枚にあたる牌を、待ちと呼びます。",
      "待ちを探すときは、まず崩す必要のなさそうな面子を脇に置き、残った形に1枚足します。候補を引いたと仮定し、最後にその1枚を加えた14枚全体が重複なく4面子1雀頭に分かれるか確認します。",
      "相手が待ち牌を出しても、手役がない場合やフリテンならロンできません。特に複数待ちのときは、出た牌だけでなく待ち全体を自分の捨て牌と照合します。まず形、次に役、最後にロンの可否の順で分けて考えます。"
    ],
    example: "2萬と3萬を持っていると、1萬か4萬が来れば順子になります。このように複数の待ちがあることもあります。",
    misconceptions: ["テンパイはすでにアガっている状態", "待ちは必ず1種類だけ", "待ちがあれば役なしでもアガれる"],
    quiz: {
      question: "テンパイとはどんな状態ですか？",
      choices: ["あと1枚でアガリ形が完成する状態", "点数計算が終わった状態", "鳴いた状態"],
      answer: "あと1枚でアガリ形が完成する状態",
      explanation: "テンパイになったら、どの牌でアガれるかを考えます。"
    },
    relatedPractice: { label: "7枚形で待ちをすべて選ぶ練習", href: "/trainer/seven-tile" },
    relatedTool: { label: "両面・カンチャンなど待ちの種類を読む", href: "/learn/guides/wait-types" }
  },
  {
    slug: "basic-nanikiru",
    step: 10,
    title: "簡単な何切る・受け入れに進む",
    seoTitle: "麻雀の何切るとは？初心者向けに受け入れを解説",
    description: "初心者向けに、何切る問題と受け入れ枚数の考え方を短く説明します。",
    learnPoints: ["何切るは捨てる牌を選ぶ練習", "受け入れは次にうれしい牌", "最初は広くなる選択を比べる"],
    body: [
      "何切るは、手牌からどの牌を捨てるかを考える練習です。",
      "受け入れは、そのあと引くとうれしい牌の種類や枚数のことです。",
      "初心者は、完璧な正解を探すより、どれを切ると次に進みやすいかを比べるところから始めましょう。"
    ],
    example: "下の14枚から西と3筒のどちらを切ると、すぐテンパイするでしょうか。先に完成した面子と雀頭を探し、切った後の13枚を比べてみましょう。",
    misconceptions: ["何切るには必ず1つだけ正解がある", "字牌は必ず全部残す", "受け入れ枚数だけで毎回決めればよい"],
    quiz: {
      question: "受け入れとは何を表す言葉ですか？",
      choices: ["次に引くとうれしい牌", "相手が捨てた牌", "点数の合計"],
      answer: "次に引くとうれしい牌",
      explanation: "受け入れが広いほど、次に手が進む牌が多いという意味になります。"
    },
    relatedPractice: { label: "イーシャンテン何切るを練習する", href: "/trainer/iishanten" },
    relatedTool: { label: "受け入れ枚数チェッカーを使う", href: mahjongAnalysisToolHref }
  },
  {
    slug: "score-later",
    step: 11,
    title: "点数計算について",
    seoTitle: "麻雀の点数計算を初心者向けに解説 | 点数表の見方",
    description: "麻雀の点数が決まる仕組みと、親子・ロンツモ・符・翻の順に点数表を見る方法を初心者向けに説明します。",
    learnPoints: ["点数は符と翻の組み合わせで決まる", "親子とロン・ツモで支払いが変わる", "早見表を使って点数を確認する"],
    body: [
      "麻雀の点数は、役とドラの合計である翻と、手牌の形や待ち方から決まる符を組み合わせて計算します。",
      "点数表を見るときは、最初に自分が親か子か、次にロンかツモかを確認します。そのあと符と翻が交わる欄を見れば、支払う点数が分かります。",
      "すべてを暗記する必要はありません。よく出る30符・40符や満貫から見慣れ、迷ったときは点数早見表で確認しましょう。"
    ],
    example: "子のロンで30符2翻なら2000点です。同じ符と翻でも、親のロンなら2900点になるため、まず親か子かを確認します。",
    misconceptions: ["点数表をすべて暗記しないといけない", "ロンとツモで受け取る点数は同じ", "親と子で点数は変わらない"],
    quiz: {
      question: "点数表を見るとき、最初に確認したいことはどれですか？",
      choices: ["親か子か", "ドラ表示牌の位置", "残りの山の枚数"],
      answer: "親か子か",
      explanation: "親と子では同じ符・翻でも点数が変わります。続いてロンかツモかを確認します。"
    },
    relatedPractice: { label: "実践でよく見る点数計算を読む", href: "/rules/practical-score" },
    relatedTool: { label: "点数早見表を見る", href: "/tools/score-table" }
  }
];

export const roadmapSteps: RoadmapStep[] = learnArticles.map((article) => ({
  step: article.step,
  title: article.title,
  description: article.description,
  readHref: `/learn/${article.slug}`,
  practice: article.relatedPractice.href
    ? { label: article.relatedPractice.label, href: article.relatedPractice.href }
    : { label: article.relatedPractice.label, href: trainerHref, status: "comingSoon" }
}));

export const trainingItems: TrainingItem[] = [
  {
    title: "何切る問題",
    difficulty: "基本",
    target: "牌効率を覚えはじめた人",
    focus: "どの牌を切ると受け入れが広いか",
    href: "/trainer/iishanten",
    status: "available"
  },
  {
    title: "何切る 高難易度",
    difficulty: "高難度",
    target: "基本問題に慣れた人",
    focus: "複雑な形の比較と判断速度",
    href: "/trainer/ukeire-max",
    status: "available"
  },
  {
    title: "待ち当て 基本",
    difficulty: "基本",
    target: "テンパイと待ちを覚えたい人",
    focus: "基本形の待ちの見つけ方",
    href: "/trainer/seven-tile",
    status: "available"
  },
  {
    title: "7枚形 多面待ち",
    difficulty: "中級",
    target: "待ちのパターンを増やしたい人",
    focus: "多面待ちの形を見抜く力",
    href: "/trainer/seven-tile",
    status: "available"
  },
  {
    title: "清一色 待ち当て",
    difficulty: "高難度",
    target: "一色手の待ちが苦手な人",
    focus: "清一色の複雑な待ち",
    href: "/trainer/chinitsu",
    status: "available"
  },
  {
    title: "役判定クイズ",
    difficulty: "入門",
    target: "役を覚え始めた人",
    focus: "アガれる役があるかの判断",
    href: "/training/yaku-quiz",
    status: "available"
  },
  {
    title: "点数計算トレーニング",
    difficulty: "中級",
    target: "点数申告に慣れたい人",
    focus: "条件から点数を出す練習",
    href: "/trainer/score",
    status: "available"
  }
];

export const toolItems: ToolItem[] = [
  {
    title: "点数計算ツール",
    description: "手牌と条件を入れて、ロン・ツモの支払いを確認できます。",
    beginnerNote: "最初はリーチ、ツモ、親か子かだけを変えて試すと覚えやすいです。",
    screenshots: [
      {
        src: "/tool-screenshots/score-calculator-input.png",
        alt: "点数計算チェッカーで手牌と条件を入力している画面",
        caption: "牌姿と条件を入力"
        },
        {
          src: "/tool-screenshots/score-calculator-result.png",
          alt: "点数計算チェッカーで点数結果を確認している画面",
          caption: "点数結果を確認"
        }
      ],
    checks: ["手牌から役・翻・符を確認", "親子、ロン・ツモの支払いを比較", "リーチやドラを変えた点数の違いを確認"],
    href: scoreCalculatorHref,
    status: "available"
  },
  {
    title: "受け入れ枚数チェッカー",
    description: "何を切ると次に進める牌が多いかを比較できます。",
    beginnerNote: "牌理チェッカーでサンプルの牌姿を入れると、打牌候補ごとの受け入れを比較できます。",
    screenshots: [
      {
        src: "/tool-screenshots/ukeire-checker-input.png",
        alt: "牌理チェッカーでサンプルの牌姿を入力している画面",
        caption: "サンプル牌姿を入力"
      },
      {
        src: "/tool-screenshots/ukeire-checker-comparison.png",
        alt: "牌理チェッカーで打牌候補ごとの受け入れ枚数を比較している画面",
        caption: "受け入れ枚数を比較"
      }
    ],
    checks: ["どの牌を切ると手が進みやすいか確認", "打牌候補ごとの受け入れ種類数と枚数を確認", "有効牌の内容を牌画像で比較"],
    href: mahjongAnalysisToolHref,
    status: "available"
  }
];

export const ruleItems: RuleItem[] = [
  {
    title: "実践でよく見る役一覧",
    description: "リーチ、役牌、タンヤオなど、実戦で頻出する役だけを先に確認できます。",
    href: "/rules/frequent-yaku",
    status: "available"
  },
  {
    title: "実践でよく見る点数計算",
    description: "平和、七対子、親子、ロン・ツモなど、よく出る点数の見方を確認できます。",
    href: "/rules/practical-score",
    status: "available"
  },
  {
    title: "実践でよく見る待ち一覧",
    description: "テンパイ、両面待ち、カンチャン待ちなど、実戦でよく見る待ちの基本を確認できます。",
    href: "/rules/practical-waits",
    status: "available"
  },
  {
    title: "実践でよく見る一向聴の形",
    description: "完全イーシャンテン、くっつき、雀頭なしなど、何切るでよく出る形を練習できます。",
    href: "/trainer",
    status: "available"
  }
];

export function getLearnArticle(slug: string): LearnArticle | undefined {
  return learnArticles.find((article) => article.slug === slug);
}

export function getAdjacentLearnArticles(slug: string) {
  const index = learnArticles.findIndex((article) => article.slug === slug);
  return {
    previous: index > 0 ? learnArticles[index - 1] : undefined,
    next: index >= 0 && index < learnArticles.length - 1 ? learnArticles[index + 1] : undefined
  };
}
