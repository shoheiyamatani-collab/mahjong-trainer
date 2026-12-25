"""Generate deterministic score/yaku supplements using an independent reference engine.
Run with mahjong==1.4.0 from MahjongRepository installed into a separate directory,
and JONGFOLIO_ORACLE_DIR pointing at that directory (not this repo's mahjong package).
Legacy snapshot is exported by the Vitest corpus export documented in docs.
"""
import json, os, random, re, sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, os.environ["JONGFOLIO_ORACLE_DIR"])
from mahjong.hand_calculating.hand import HandCalculator
from mahjong.hand_calculating.hand_config import HandConfig, OptionalRules
from mahjong.meld import Meld

ROOT = Path(__file__).resolve().parents[1]
RNG = random.Random(2026122503)
TILES = [f"{i}{s}" for s in "mps" for i in range(1,10)] + list("東南西北白發中")
INDEX = {t:i for i,t in enumerate(TILES)}
INDEX["発"] = 32
ASSETS = [f"{s}{i}" for s in ["man","pin","sou"] for i in range(1,10)] + ["ji1","ji2","ji3","ji4","ji6","ji5","ji7"]
ASSET_INDEX = {a:i for i,a in enumerate(ASSETS)}
YAKU_MAP = {
    "Riichi":"リーチ","Tanyao":"断么九","Tsumo":"門前清自摸和","Pinfu":"平和",
    "Chiitoitsu":"七対子","Iipeiko":"一盃口","Ryanpeikou":"二盃口","Sanshoku":"三色同順",
    "SanshokuDoukou":"三色同刻","Toitoi":"対々和","Honitsu":"混一色","Chinitsu":"清一色",
    "Ittsu":"一気通貫","Chantai":"混全帯么九","Junchan":"純全帯么九","Honroto":"混老頭",
    "Sanankou":"三暗刻","SanKantsu":"三槓子","Shosangen":"小三元","Dora":"ドラ","Ippatsu":"一発",
    **{x:"役牌" for x in ["Chun","Haku","Hatsu","YakuhaiEast","YakuhaiSouth","YakuhaiWest","YakuhaiNorth","YakuhaiOfPlace","YakuhaiOfRound"]}
}
TARGETS = {
    "reach":("リーチ","リーチ","門前でテンパイしリーチを宣言したことが条件です。"),
    "tanyao":("タンヤオ","断么九","数牌の2〜8だけで作ります。1・9・字牌は使えません。"),
    "yakuhai":("役牌","役牌","白・發・中、または場風・自風を刻子にすると成立します。"),
    "tsumo":("ツモ","門前清自摸和","門前のまま、自分で和了牌を引くことで成立する役です。"),
    "pinfu":("平和","平和","門前の順子4組、役牌でない雀頭、両面待ちのすべてが必要です。"),
    "chiitoitsu":("七対子","七対子","異なる7種類の牌を2枚ずつそろえる和了形です。"),
    "iipeikou":("一盃口","一盃口","門前で同じ種類・同じ並びの順子を2組そろえます。"),
    "toitoi":("対々和","対々和","4つの面子がすべて刻子または槓子です。"),
    "sanshoku":("三色同順","三色同順","萬子・筒子・索子すべてで同じ数字の順子をそろえます。"),
    "honitsu":("混一色","混一色","1種類の数牌と字牌だけで手を作ります。"),
    "chinitsu":("清一色","清一色","字牌を使わず、1種類の数牌だけで手を作ります。"),
}
DISTRACTORS = {
    "reach":["yakuhai","pinfu","iipeikou","tanyao","tsumo"],
    "tsumo":["reach","pinfu","yakuhai","iipeikou","tanyao"],
    "pinfu":["iipeikou","tanyao","yakuhai","sanshoku","toitoi"],
    "chiitoitsu":["iipeikou","toitoi","pinfu","honitsu"],
    "iipeikou":["sanshoku","pinfu","chiitoitsu","toitoi"],
    "sanshoku":["iipeikou","honitsu","pinfu","tanyao"],
    "honitsu":["chinitsu","tanyao","yakuhai","toitoi"],
    "chinitsu":["honitsu","iipeikou","chiitoitsu","toitoi"],
    "toitoi":["chiitoitsu","yakuhai","honitsu","tanyao"],
    "yakuhai":["honitsu","toitoi","tanyao","pinfu"],
    "tanyao":["pinfu","iipeikou","chiitoitsu","yakuhai"],
}
def parse(s):
    a=[]
    for digits,suit,honor in re.findall(r"([1-9]+)([mps])|([東南西北白發発中])",s):
        if honor: a.append(INDEX[honor])
        else: a += [INDEX[d+suit] for d in digits]
    return a

def concealed(q):
    return [INDEX[t] for t in q["tiles"]] if q.get("tiles") else parse(q["handText"])

def shape_key(q):
    # Canonicalize physical suit permutation; regard kind of declared set as significant.
    c=Counter(concealed(q))
    melds=[(m["kind"],tuple(INDEX[t] for t in m["tiles"])) for m in q.get("melds",[])]
    suits=[]
    for s in range(3):
        v=tuple(c[i] for i in range(s*9,s*9+9))
        ms=tuple(sorted((k,tuple(i%9 for i in tiles)) for k,tiles in melds if tiles[0]//9==s))
        suits.append((v,ms))
    return tuple(sorted(suits)),tuple(c[i] for i in range(27,34)),tuple(sorted((k,tiles) for k,tiles in melds if tiles[0]>=27))

def yaku_shape_key(q):
    return shape_key({"tiles":[TILES[ASSET_INDEX[a]] for a in q["tiles"]]})

def dora_for_indicator(i):
    if i<27: return i//9*9+(i%9+1)%9
    if i<31: return 27+(i-27+1)%4
    return 31+(i-31+1)%3

def oracle(q, dora_indicators=None):
    counts=Counter()
    def physical(i):
        n=counts[i]; counts[i]+=1
        if n>=4: raise ValueError("more than four copies")
        return i*4+n
    hand=[physical(i) for i in concealed(q)]
    winning=next(i for i in hand if i//4==INDEX[q["winningTile"]])
    melds=[]
    for m in q.get("melds",[]):
        tiles=[physical(INDEX[t]) for t in m["tiles"]]
        hand+=tiles
        melds.append(Meld(meld_type="kan" if m["kind"]=="ankan" else m["kind"],tiles=tiles,opened=m["kind"]!="ankan"))
    if dora_indicators is None:
        dora_indicators=[]
        dora=q.get("dora",0)
        # Legacy numeric dora: find a legal single indicator for its amount.
        if dora:
            dora_indicators=[next(i for i in range(34) if counts[i]<4 and counts[dora_for_indicator(i)]==dora)]
    dora_136=[physical(i) for i in dora_indicators]
    config=HandConfig(
        player_wind=INDEX[q.get("seatWind","東" if q.get("isDealer") else "南")],
        round_wind=INDEX[q.get("roundWind","東")],is_tsumo=q["winMethod"]=="tsumo",
        is_riichi=q.get("riichi",False),is_ippatsu=q.get("ippatsu",False),
        options=OptionalRules(has_open_tanyao=True,has_aka_dora=False,has_double_yakuman=False,kiriage=False)
    )
    if config.is_dealer != q.get("isDealer",False): raise ValueError("dealer condition inconsistent")
    r=HandCalculator().estimate_hand_value(hand,winning,melds=melds,dora_indicators=dora_136,config=config)
    if r.error or any(type(y).__name__ not in YAKU_MAP for y in (r.yaku or [])): return None
    yaku=[]
    for y in r.yaku:
        name=YAKU_MAP[type(y).__name__]
        if name=="ドラ":
            h=y.han_open if r.is_open_hand else y.han_closed
            if h!=q.get("dora",0): return None
        else: h=y.han_open if r.is_open_hand else y.han_closed
        yaku.append([name,h])
    if sum(h for _,h in yaku)!=r.han: return None
    cost=r.cost
    payments=[cost["main"]] if q["winMethod"]=="ron" or q.get("isDealer") else [cost["additional"],cost["main"]]
    return {"han":r.han,"fu":r.fu,"total":cost["total"],"payments":payments,"yaku":sorted(yaku)}

def seq(s,r): return (s*9+r,s*9+r+1,s*9+r+2)
def trip(i): return (i,i,i)
def sample_hand(kind):
    # Structure-based sampling, not suit-flipped copies of a few fixed examples.
    suits=list(range(3))
    if kind in ("chinitsu","honitsu"): suits=[RNG.randrange(3)]
    simple=kind=="tanyao"
    starts=list(range(1,6)) if simple else list(range(7))
    rank_pool=list(range(1,8)) if simple else list(range(9))
    seqs=[seq(s,k) for s in suits for k in starts]
    nums=[s*9+r for s in suits for r in rank_pool]
    honors=[] if kind in ("chinitsu","tanyao","pinfu") else list(range(27,34))
    pool=nums+honors
    if kind=="chiitoitsu":
        return [], sorted(RNG.sample(list(range(34)),7)*2)
    if kind=="pinfu": groups=[RNG.choice(seqs) for _ in range(4)]
    elif kind=="toitoi": groups=[trip(i) for i in RNG.sample(pool,4)]
    elif kind=="sanshoku":
        start=RNG.randrange(7); groups=[seq(s,start) for s in range(3)]+[RNG.choice(seqs)]
    elif kind=="iipeikou":
        repeated=RNG.choice(seqs); groups=[repeated,repeated,RNG.choice(seqs),RNG.choice(seqs)]
    elif kind=="ittsu":
        s=RNG.randrange(3); groups=[seq(s,i) for i in (0,3,6)]+[RNG.choice(seqs)]
    elif kind=="chanta":
        groups=[RNG.choice([seq(s,k) for s in suits for k in (0,6)]) for _ in range(4)]
        if RNG.random()<0.6: groups[0]=trip(RNG.randrange(27,34))
        pair=RNG.choice([s*9+k for s in suits for k in (0,8)]+honors)
        return groups,[pair,pair]
    elif kind=="yakuhai":
        groups=[trip(RNG.randrange(31,34))]+[RNG.choice(seqs) if RNG.random()<0.8 else trip(RNG.choice(pool)) for _ in range(3)]
    elif kind=="honitsu":
        groups=[trip(RNG.randrange(27,34))]+[RNG.choice(seqs) if RNG.random()<0.75 else trip(RNG.choice(pool)) for _ in range(3)]
    elif kind.startswith("hard"):
        groups=[trip(RNG.choice(pool)) for _ in range(2 if kind in ("hard-kan2","hard-open2") else 1)]
        if kind=="hard-toitoi": groups=[trip(i) for i in RNG.sample(pool,4)]
        while len(groups)<4:
            groups.append(RNG.choice(seqs) if RNG.random()<0.57 else trip(RNG.choice(pool)))
    else:
        groups=[RNG.choice(seqs) if RNG.random()<0.83 else trip(RNG.choice(pool)) for _ in range(4)]
    pair=RNG.choice(pool)
    return groups,[pair,pair]

def make_question(kind, yaku=False):
    groups,pair=sample_hand(kind)
    if not groups: # chiitoitsu
        tiles=pair[:]; melds=[]
    else:
        tiles=pair[:]; melds=[]
        trip_idx=[i for i,g in enumerate(groups) if len(set(g))==1]
        kan_indices=set()
        if kind.startswith("hard") and kind in ("hard-kan1","hard-kan2","hard-open2"):
            count=2 if kind in ("hard-kan2","hard-open2") else 1
            if len(trip_idx)<count: return None
            kan_indices=set(RNG.sample(trip_idx,count))
        open_hand=(not yaku and (kind in ("hard-open2","hard-toitoi","hard-open") or RNG.random()<0.34))
        # Keep pinfu, iipeikou, reach, tsumo closed.
        if kind in ("pinfu","iipeikou","reach","tsumo","hard-kan1","hard-kan2"): open_hand=False
        open_indices=set()
        if open_hand:
            candidates=list(range(len(groups)))
            count=RNG.randint(1, min(3,len(groups)))
            open_indices=set(RNG.sample(candidates,count))
        for idx,g in enumerate(groups):
            if idx in kan_indices:
                melds.append({"kind":"kan" if idx in open_indices else "ankan","tiles":[TILES[g[0]]]*4})
            elif idx in open_indices:
                melds.append({"kind":"pon" if len(set(g))==1 else "chi","tiles":[TILES[i] for i in g]})
            else:
                tiles.extend(g)
    counts=Counter(tiles+[INDEX[t] for m in melds for t in m["tiles"]])
    if max(counts.values(),default=0)>4: return None
    closed=all(m["kind"]=="ankan" for m in melds)
    dealer=False if yaku else RNG.random()<0.34
    tsumo=kind=="tsumo" or (kind!="reach" and RNG.random()<0.43)
    riichi=closed and (kind=="reach" or (not yaku and RNG.random()<0.57))
    if yaku and kind!="reach": riichi=False
    if yaku and kind!="tsumo": tsumo=False
    winning=RNG.choice(tiles)
    q={"tiles":[TILES[i] for i in sorted(tiles)],"winningTile":TILES[winning],
       "isDealer":dealer,"winMethod":"tsumo" if tsumo else "ron","riichi":riichi,
       "roundWind":"東" if yaku else RNG.choice(["東","南"]),
       "seatWind":"南" if yaku else "東" if dealer else RNG.choice(["南","西","北"]),
       "dora":0}
    if melds: q["melds"]=melds
    indicators=[]
    if not yaku:
        # Build a physically possible visible indicator set; one for each own kan
        # plus original indicator. No red dora/ura are assumed. Numeric dora is
        # shown in existing quiz UX. Keep no-dora examples common.
        seen=counts.copy()
        wanted=RNG.choice([0,0,0,1,1,2,3])
        for _ in range(1+len([m for m in melds if m["kind"] in ("kan","ankan")])):
            options=[i for i in range(34) if seen[i]<4 and q["dora"]+counts[dora_for_indicator(i)]<=4]
            if not options: return None
            best=min(abs(wanted-q["dora"]-counts[dora_for_indicator(i)]) for i in options)
            i=RNG.choice([i for i in options if abs(wanted-q["dora"]-counts[dora_for_indicator(i)])==best])
            indicators.append(i); seen[i]+=1; q["dora"]+=counts[dora_for_indicator(i)]
    value=oracle(q,indicators)
    if value is None: return None
    return q,value,indicators

def pts_text(q,v):
    p=v["payments"]
    return (f"{p[0]:,}点" if q["winMethod"]=="ron" else
            f"{p[0]:,}オール" if q["isDealer"] else f"子{p[0]:,} / 親{p[1]:,}")

def score_additions(legacy,kind_counts,prefix,hard=False):
    seen={shape_key(q) for q in legacy}
    generated=[]
    for kind,n in kind_counts.items():
        accepted=0
        for _ in range(100000):
            if accepted==n: break
            v=make_question(kind)
            if not v: continue
            q,r,indicators=v
            if hard:
                if r["fu"]<40 or r["han"]>8: continue
            else:
                if r["fu"] not in [20,25,30,40] or r["han"]>7: continue
                if kind in TARGETS and TARGETS[kind][1] not in [name for name,_ in r["yaku"]]: continue
            key=shape_key(q)
            if key in seen: continue
            seen.add(key)
            q.update({"id":f"{prefix}-{kind}-{accepted+1:03d}",
                      "title":"点数計算の練習","lesson":"役・翻数・符数を順に数え、親子と和了方法を確認しましょう。",
                      "expectedHan":r["han"],"expectedFu":r["fu"],
                      "explanation":f'{r["han"]}翻{r["fu"]}符。支払いは{pts_text(q,r)}です。',
                      "oracle":{"yaku":r["yaku"],"total":r["total"],"payments":r["payments"],"indicators":[TILES[i] for i in indicators]}})
            generated.append(q); accepted+=1
        print(prefix,kind,accepted,"/",n,flush=True)
        if accepted!=n: raise RuntimeError(f"insufficient {kind}: {accepted}/{n}")
    RNG.shuffle(generated)
    return generated

def yaku_additions(legacy,quota):
    seen={yaku_shape_key(q) for q in legacy}; result=[]
    for kind,n in quota.items():
        accepted=0
        for _ in range(100000):
            if accepted==n: break
            v=make_question(kind,yaku=True)
            if not v: continue
            q,r,_=v; names={x[0] for x in r["yaku"]}
            answer,oracle_name,rule=TARGETS[kind]
            if oracle_name not in names: continue
            key=shape_key(q)
            if key in seen: continue
            wrong=[x for x in DISTRACTORS[kind] if TARGETS[x][1] not in names]
            # choose related incorrect roles first; no ambiguity even if other
            # non-offered roles are simultaneously present.
            if len(wrong)<2: wrong += [x for x in TARGETS if x!=kind and TARGETS[x][1] not in names and x not in wrong]
            if len(wrong)<2: continue
            seen.add(key)
            distractors=RNG.sample(wrong,2)
            choices=[answer]+[TARGETS[x][0] for x in distractors]
            RNG.shuffle(choices)
            a={"id":f"yaku-{kind}-{accepted+1:03d}","title":"成立する役を選ぶ",
               "prompt":"この牌姿と和了条件で、次のうち成立する役はどれでしょう？",
               "tiles":[ASSETS[INDEX[t]] for t in q["tiles"]],"choices":choices,"answer":answer,
               "explanation":rule,"condition":{k:q[k] for k in ("winningTile","winMethod","riichi")},
               "choiceFeedback":{TARGETS[x][0]:f"{TARGETS[x][2]} 今回の牌姿・条件では成立しません。" for x in distractors},
               "relatedRuleHref":f"/rules/{kind}","oracleYaku":r["yaku"]}
            result.append(a); accepted+=1
        print("yaku",kind,accepted,"/",n,flush=True)
        if accepted!=n: raise RuntimeError(f"insufficient yaku {kind}: {accepted}/{n}")
    RNG.shuffle(result)
    return result

def main():
    legacy=json.loads((ROOT/"work/training-score-legacy.json").read_text(encoding="utf-8"))
    legacy_score={}
    for mode in ("beginner","hard"):
        for q in legacy[mode]:
            value=oracle(q)
            if value is None: raise RuntimeError(f"incorrect legacy score {q['id']}")
            legacy_score[q["id"]]=value
    legacy_yaku={}
    for q in legacy["yaku"]:
        hand={**q["condition"],"tiles":[TILES[ASSET_INDEX[t]] for t in q["tiles"]],
              "isDealer":False,"roundWind":"東","seatWind":"南","dora":0}
        value=oracle(hand,[])
        if value is None: raise RuntimeError(f"incorrect legacy yaku {q['id']}")
        legacy_yaku[q["id"]]=value["yaku"]
    (ROOT/"apps/web/app/trainer/legacyScoreOracle.json").write_text(
        json.dumps(legacy_score,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
    (ROOT/"apps/web/app/training/yaku-quiz/legacyYakuOracle.json").write_text(
        json.dumps(legacy_yaku,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
    beginner=score_additions(legacy["beginner"],dict(pinfu=130,tanyao=140,yakuhai=128,chiitoitsu=110,iipeikou=80,sanshoku=80,honitsu=75,chinitsu=55,ittsu=70,chanta=66,toitoi=50),"score-v2")
    hard=score_additions(legacy["hard"],{"hard-kan1":100,"hard-kan2":75,"hard-open2":75,"hard-open":100,"hard-toitoi":75,"hard-varied":75},"hard-v2",True)
    yaku=yaku_additions(legacy["yaku"],{"reach":35,"tsumo":35,"tanyao":115,"yakuhai":115,"pinfu":115,"chiitoitsu":115,"iipeikou":100,"toitoi":80,"sanshoku":100,"honitsu":100,"chinitsu":79})
    assert len(beginner)==984 and len(hard)==500 and len(yaku)==989
    out=ROOT/"apps/web/app/trainer/scoreQuestionAdditions.json"
    out.write_text(json.dumps({"beginner":beginner,"hard":hard},ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
    out=ROOT/"apps/web/app/training/yaku-quiz/quizAdditions.json"
    out.write_text(json.dumps(yaku,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")

if __name__=="__main__": main()
