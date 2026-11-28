"""Crazy Coffee Shop - ingredient database + combination scorer.

*** NOTA 28 Nov 2026: fail ini SEJARAH (v0.5, 1 base + 1 flavour + 1 topping). ***
Formula sekarang (v0.6) ialah src/core/recipe.ts — itu sumber kebenaran. Perubahan v0.6:
  - Resepi: 1 base + 1-3 flavour (set, susunan tak penting) + 0-1 topping + bentuk.
  - Profil rasa: base + w(n) * setiap flavour + 0.7 * topping, w = [1.0, 0.6, 0.45] ikut bilangan flavour.
  - SEDAP asas: 20 + 2 * (base + PURATA flavour + 0.7 * topping); tanpa topping guna sedapAsas neutral 6.
  - Setiap flavour tambahan: -2 SEDAP. Synergy padan kalau flavour-nya ada dalam set.
  - CRAZY: weirdness flavour = purata; tanpa topping guna weirdness 20; bonus savoury [0,10,20,20,20].
  - Kos: base + w(n) * setiap flavour + topping.
  - Had gred: A 58, B 50, C 42, D 34 (dulu 64/57/49/40).
  - Legendary baru (10) dalam public/data/ccs_ingredients.json; SS/S dijana oleh scripts/gen-recipes-core.ts
    (greedy ikut skor, kuota bentuk resepi, mana-mana 2 resepi rahsia kongsi <= 1 bahan).
Semua nombor ada dalam public/data/ccs_ingredients.json -> scoring.
"""
import json, itertools, csv, math, collections

TAGS = ["manis", "masin", "pedas", "masam", "umami", "pahit", "busuk", "creamy", "segar"]

def ing(id, name, slot, tags, asas, weird, price, source, family, note):
    t = {k: 0 for k in TAGS}; t.update(tags)
    return dict(id=id, name=name, slot=slot, tags=t, sedapAsas=asas, weirdness=weird,
                basePrice=price, source=source, family=family, note=note)

INGREDIENTS = [
    # ---- BASE (8)
    ing("espresso", "Espresso", "base", dict(pahit=8, segar=2), 7, 0, 1.5, "pasar_borong", "kopi", "Asas kopi klasik"),
    ing("teh_hitam", "Teh Hitam", "base", dict(pahit=5, masam=1, segar=3), 6, 5, 0.8, "pasar_borong", "teh", "Asas teh tarik / teh O"),
    ing("matcha", "Matcha", "base", dict(pahit=4, umami=3, segar=4), 7, 15, 2.5, "tanah_tinggi", "teh", "Teh hijau serbuk premium"),
    ing("susu_segar", "Susu Segar", "base", dict(manis=3, creamy=7), 6, 0, 1.0, "pasar_borong", "tenusu", "Asas latte / milkshake"),
    ing("air_kelapa", "Air Kelapa", "base", dict(manis=4, segar=7), 7, 15, 1.5, "kampung", "tropika", "Segar, sesuai iced/sparkling"),
    ing("soda", "Air Soda", "base", dict(segar=8, masam=1), 5, 10, 0.8, "pasar_borong", "soda", "Untuk drink berbuih"),
    ing("milo", "Malt Coklat", "base", dict(manis=6, pahit=3, creamy=4), 7, 5, 1.2, "pasar_borong", "malt", "Coklat malt (generic, bukan jenama)"),
    ing("susu_soya", "Susu Soya", "base", dict(manis=3, creamy=5, umami=1), 5, 15, 1.0, "pasar_borong", "kekacang", "Alternatif susu"),
    ing("santan", "Santan", "base", dict(creamy=8, manis=2), 6, 30, 1.0, "kampung", "tropika", "Lemak berkrim, rasa kuih"),
    ing("air_tebu", "Air Tebu", "base", dict(manis=7, segar=6), 7, 25, 1.2, "pasar_borong", "tropika", "Manis segar pasar malam"),
    ing("susu_kambing", "Susu Kambing", "base", dict(creamy=6, masin=1, busuk=3), 4, 55, 2.0, "kampung", "tenusu", "Lemak, bau sikit, untuk berani"),
    # ---- FLAVOUR (14)
    ing("gula_melaka", "Gula Melaka", "flavour", dict(manis=8, masin=1, pahit=1), 8, 10, 1.0, "kampung", "manisan", "Manis karamel berasap"),
    ing("pandan", "Pandan", "flavour", dict(manis=2, segar=4, creamy=1), 7, 15, 0.5, "kampung", "herba", "Wangi kuih"),
    ing("durian", "Durian", "flavour", dict(manis=6, creamy=6, busuk=7), 6, 55, 4.0, "kampung", "buah_kuat", "Raja buah, bau kuat"),
    ing("mangga", "Mangga", "flavour", dict(manis=7, masam=3, segar=5), 7, 15, 2.0, "pasar_borong", "buah", "Tropika manis"),
    ing("strawberry", "Strawberry", "flavour", dict(manis=5, masam=5, segar=5), 7, 10, 2.5, "tanah_tinggi", "buah", "Buah tanah tinggi"),
    ing("kurma", "Kurma", "flavour", dict(manis=8, creamy=2), 7, 20, 1.5, "pasar_borong", "manisan", "Laku musim Ramadan"),
    ing("cili_padi", "Cili Padi", "flavour", dict(pedas=9, segar=2), 4, 60, 0.3, "kampung", "pedas", "Pedas menggila"),
    ing("belacan", "Sambal Belacan", "flavour", dict(masin=8, umami=7, busuk=6, pedas=2), 3, 90, 0.5, "jeti", "fermentasi_laut", "Udang fermentasi"),
    ing("petai", "Petai", "flavour", dict(pahit=4, busuk=7, umami=3), 3, 85, 1.5, "kampung", "sayur_busuk", "Busuk tapi ada peminat"),
    ing("salmon", "Salmon", "flavour", dict(umami=7, masin=4, creamy=3), 3, 90, 6.0, "jeti", "laut", "Ikan premium, mahal"),
    ing("kimchi", "Kimchi", "flavour", dict(masam=6, pedas=5, umami=4, busuk=4), 4, 75, 2.0, "pasar_borong", "fermentasi", "Kubis fermentasi"),
    ing("budu", "Budu", "flavour", dict(masin=10, umami=8, busuk=8), 1, 100, 0.5, "jeti", "fermentasi_laut", "Boss level gila"),
    ing("rempah_rendang", "Rempah Rendang", "flavour", dict(pedas=5, umami=5, masin=3, creamy=2), 4, 80, 2.0, "pasar_borong", "rempah", "Rasa Raya"),
    ing("limau_kasturi", "Limau Kasturi", "flavour", dict(masam=8, segar=8), 7, 10, 0.3, "kampung", "buah_masam", "Masam segar"),
    # ---- TOPPING (8)
    ing("cheese_foam", "Cheese Foam", "topping", dict(masin=4, creamy=8, manis=2), 8, 15, 2.0, "pasar_borong", "tenusu", "Masin-lemak, penyelamat banyak drink"),
    ing("buttercream", "Buttercream", "topping", dict(manis=6, creamy=8), 7, 15, 1.5, "pasar_borong", "tenusu", "Manis lemak"),
    ing("brown_sugar_pearl", "Pearl Gula Perang", "topping", dict(manis=7), 8, 10, 1.0, "pasar_borong", "manisan", "Kenyal manis"),
    ing("crystal_boba", "Crystal Boba", "topping", dict(manis=2, segar=3), 6, 20, 0.8, "pasar_borong", "jeli", "Pearl jernih kenyal"),
    ing("jelly_kopi", "Jeli Kopi", "topping", dict(pahit=4, manis=2), 6, 15, 0.8, "pasar_borong", "kopi", "Jeli rasa kopi"),
    ing("keropok_lekor", "Keropok Lekor", "topping", dict(masin=5, umami=5), 3, 80, 1.5, "jeti", "laut", "Hiasan rangup Terengganu"),
    ing("serunding", "Serunding", "topping", dict(masin=5, manis=4, umami=5, pedas=2), 4, 75, 1.5, "pasar_borong", "rempah", "Taburan Raya"),
    ing("kacang_tanah", "Kacang Tanah", "topping", dict(masin=3, manis=2, creamy=2, umami=2), 6, 30, 0.5, "pasar_borong", "kekacang", "Rangup masin"),
    ing("cendol", "Cendol", "topping", dict(manis=3, segar=2, creamy=1), 7, 25, 0.8, "pasar_borong", "jeli", "Hijau kenyal, rasa pandan"),
    ing("ais_krim", "Ais Krim Vanila", "topping", dict(manis=6, creamy=7), 8, 10, 1.5, "pasar_borong", "tenusu", "Float / affogato"),
    ing("ikan_bilis", "Ikan Bilis Goreng", "topping", dict(masin=6, umami=6), 2, 95, 0.8, "jeti", "laut", "Rangup masin, sangat gila"),
]
assert len(INGREDIENTS) == 36
BY = {i["id"]: i for i in INGREDIENTS}
BENTUK = ["hot", "iced", "blended", "sparkling"]
BENTUK_BM = {"hot": "Panas", "iced": "Ais", "blended": "Blended", "sparkling": "Berbuih"}
SAVOURY = {"ikan_bilis", "belacan", "petai", "salmon", "kimchi", "budu", "rempah_rendang", "cili_padi", "keropok_lekor", "serunding"}

# Legendary recipes = the 10 SSS. Each has a unique flavour, a locked bentuk,
# and no two share more than one ingredient. Wrong bentuk = only OFF_BENTUK of the bonus.
# (base, flavour, topping, bentuk, bonus, name)
LEGENDARY = [
    ("air_kelapa", "budu", "keropok_lekor", "iced", 0, "Pantai Timur Special"),
    ("susu_segar", "rempah_rendang", "serunding", "hot", 0, "Rendang Raya Latte"),
    ("milo", "petai", "cheese_foam", "blended", 0, "Petai Keju Misteri"),
    ("matcha", "salmon", "cheese_foam", "iced", 0, "Sushi Latte"),
    ("milo", "cili_padi", "buttercream", "hot", 0, "Malt Pedas Mexico"),
    ("espresso", "durian", "brown_sugar_pearl", "blended", 0, "Durian Kaw Boba"),
    ("soda", "kimchi", "crystal_boba", "sparkling", 0, "Kimchi Fizz"),
    ("air_kelapa", "belacan", "kacang_tanah", "iced", 0, "Rojak Kelapa"),
    ("susu_soya", "mangga", "keropok_lekor", "blended", 0, "Mango Lekor Smoothie"),
    ("teh_hitam", "kurma", "serunding", "hot", 0, "Teh Kurma Serunding"),
]
OFF_BENTUK = 0.25
SS_MIN, S_MIN = 999, 999  # SS/S come only from the Signature lists
# v0.5 balance: gred mostly = taste. CRAZY still drives hype/virality in the economy.
W_SEDAP, W_CRAZY = 0.8, 0.2
LEGEND_TARGET = 99  # bonus is set per recipe so the right bentuk lands at this SEDAP
# Minor (non-SSS) synergy
SYNERGIES = [
    ("air_kelapa", "pandan", "crystal_boba", None, 15, "Pandan Kelapa Klasik"),
]

def profile(b, f, t):
    p = {}
    for k in TAGS:
        p[k] = b["tags"][k] + f["tags"][k] + 0.7 * t["tags"][k]
    return p

def score_raw(b, f, t, bentuk):
    p = profile(b, f, t)
    notes = []
    s = 20 + 2 * (b["sedapAsas"] + f["sedapAsas"] + 0.7 * t["sedapAsas"])
    if p["manis"] >= 4 and 2 <= p["masin"] <= 8: s += 8; notes.append("manis-masin")
    if p["manis"] >= 5 and 2 <= p["pedas"] <= 8: s += 5; notes.append("manis-pedas")
    if p["pedas"] > 10: s -= (p["pedas"] - 10) * 3; notes.append("terlalu pedas")
    if p["masin"] > 10: s -= (p["masin"] - 10) * 3; notes.append("terlalu masin")
    busuk_mult = {"hot": 1.0, "iced": 0.8, "blended": 0.7, "sparkling": 1.0}[bentuk]
    busuk_pen = p["busuk"] * 2.2 * busuk_mult - min(p["manis"] + p["creamy"], 16) * 0.6
    if busuk_pen > 0: s -= busuk_pen; notes.append("bau kuat")
    if p["umami"] > 8: s -= (p["umami"] - 8) * 2.5; notes.append("terlalu umami")
    elif 2 <= p["umami"] <= 6 and p["manis"] >= 5: s += 4; notes.append("umami-manis")
    if p["pahit"] > 9 and p["manis"] < 5: s -= 8; notes.append("pahit")
    elif 3 <= p["pahit"] <= 9 and p["manis"] >= 4: s += 5; notes.append("kopi manis")
    if p["masam"] >= 5 and p["creamy"] >= 6: s -= 10; notes.append("susu pecah")
    if p["masam"] >= 4 and p["manis"] >= 4 and p["segar"] >= 4: s += 6; notes.append("segar")
    strong = sum(1 for k in TAGS if p[k] >= 6)
    if strong > 3: s -= (strong - 3) * 6; notes.append("rasa berselerak")
    # bentuk
    if bentuk == "hot":
        if p["pahit"] >= 4 or p["pedas"] >= 3: s += 4
        if b["id"] == "soda": s -= 15; notes.append("soda panas?!")
    elif bentuk == "iced":
        s += 4
    elif bentuk == "blended":
        if p["manis"] + p["creamy"] >= 12: s += 6
        if p["masin"] >= 6 or p["umami"] >= 6: s -= 8; notes.append("blended masin")
    elif bentuk == "sparkling":
        if p["segar"] >= 8 or p["masam"] >= 4: s += 6
        if p["creamy"] >= 8: s -= 10; notes.append("buih + krim")
        if p["umami"] >= 6: s -= 6
    syn = []
    for sb, sf, st, sbt, bonus, name in SYNERGIES:
        if (sb in (None, b["id"])) and sf == f["id"] and (st in (None, t["id"])) and (sbt in (None, bentuk)):
            s += bonus; syn.append(name)
    return s, notes, syn

LEG_BY = {(a, f, t): (bt, nm) for a, f, t, bt, _, nm in LEGENDARY}

def score(b, f, t, bentuk):
    s, notes, syn = score_raw(b, f, t, bentuk)
    legendary = None
    key = (b["id"], f["id"], t["id"])
    if key in LEG_BY:
        lb, nm = LEG_BY[key]
        s_locked = score_raw(b, f, t, lb)[0]
        bonus = max(0, LEGEND_TARGET - s_locked)
        if bentuk == lb:
            s += bonus; legendary = nm; syn = syn + [nm + " (LEGENDARY)"]
        else:
            s += bonus * OFF_BENTUK; syn = syn + [nm + " (bentuk salah, " + BENTUK_BM[lb] + " baru jadi)"]
    sedap_f = max(0.0, min(100.0, s)); sedap = round(sedap_f)
    # CRAZY
    g = 0.25 * b["weirdness"] + 0.5 * f["weirdness"] + 0.25 * t["weirdness"]
    sav = sum(1 for x in (f["id"], t["id"]) if x in SAVOURY)
    g += {0: 0, 1: 10, 2: 20}[sav]
    if sav and bentuk in ("sparkling", "blended"): g += 5
    if bentuk == "hot" and b["id"] == "soda": g += 10
    crazy_f = max(0.0, min(100.0, g)); crazy = round(crazy_f)
    return sedap, crazy, notes, syn, legendary, sedap_f, crazy_f

def kuadran(sedap, crazy):
    if sedap >= 60 and crazy >= 45: return "JACKPOT"
    if sedap >= 60: return "Steady"
    if crazy >= 45: return "Viral Roast"
    return "Flop"

def gred(sedap, crazy):
    if sedap < 40:
        x = sedap * 0.6 + crazy * 0.2
    else:
        x = sedap * W_SEDAP + crazy * W_CRAZY
    for th, g in [(999, "SSS"), (SS_MIN, "SS"), (S_MIN, "S"), (64, "A"), (57, "B"), (49, "C"), (40, "D")]:
        if x >= th - 1e-9: return g, round(x, 3)
    return "F", round(x, 3)

def harga_jual(kos):
    return math.ceil(kos * 3) - 0.10 if kos * 3 > 1 else 2.90

rows = []
bases = [i for i in INGREDIENTS if i["slot"] == "base"]
flavs = [i for i in INGREDIENTS if i["slot"] == "flavour"]
tops = [i for i in INGREDIENTS if i["slot"] == "topping"]
n = 0
for b, f, t, bt in itertools.product(bases, flavs, tops, BENTUK):
    n += 1
    sedap, crazy, notes, syn, leg, sf, gf = score(b, f, t, bt)
    g, skor = gred(sf, gf)
    if leg: g = "SSS"
    kos = round(b["basePrice"] + f["basePrice"] + t["basePrice"], 2)
    rows.append(dict(
        no=n, nama=f"{f['name']} {b['name']} + {t['name']} ({BENTUK_BM[bt]})",
        base=b["name"], flavour=f["name"], topping=t["name"], bentuk=BENTUK_BM[bt],
        sedap=sedap, crazy=crazy, kuadran=kuadran(sedap, crazy), gred=g, skor=skor,
        synergy=", ".join(syn), kos=kos, harga=round(harga_jual(kos), 2), nota=", ".join(notes)))

# ---- SS & S tiers: curated "Signature" recipes, same rule as Legendary.
# Each recipe appears once, locked to its best bentuk. No two of the top 90 share more than
# one ingredient (needs 11 bases x 11 toppings = 121 pairs >= 90). Max 7 per flavour.
# Every other drink is graded by formula but capped at A.
def _share(a, b):
    return sum(1 for x, y in zip(a, b) if x == y)

MAX_PER_FLAVOUR = 7
SIGNATURE_SEDAP = {"SS": 92, "S": 85}  # sedap floor once a Signature recipe is made right

def build_tiers(rows_by_key):
    taken = [(a, f, t) for a, f, t, *_ in LEGENDARY]
    best = {}
    for key, r in rows_by_key.items():
        fam = key[:3]
        if fam in LEG_BY: continue
        if fam not in best or r["skor"] > best[fam][1]["skor"]:
            best[fam] = (key[3], r)
    cands = sorted(best.items(), key=lambda kv: (-kv[1][1]["skor"], kv[1][1]["no"]))
    ss, s_ = [], []
    leg = list(taken)
    for fam, (bt, r) in cands:
        # strict: no two of the top 90 share more than one ingredient
        if all(_share(fam, x) <= 1 for x in taken) \
                and sum(1 for x in taken[len(leg):] if x[1] == fam[1]) < MAX_PER_FLAVOUR:
            taken.append(fam)
            (ss if len(ss) < 30 else s_).append((fam, bt))
            if len(ss) == 30 and len(s_) == 50: break
    return ss, s_

_rows_by_key = {}
_i = 0
for b, f, t, bt in itertools.product(bases, flavs, tops, BENTUK):
    _rows_by_key[(b["id"], f["id"], t["id"], bt)] = rows[_i]; _i += 1
SS_LIST, S_LIST = build_tiers(_rows_by_key)
_tier = {}
for fam, bt in SS_LIST: _tier[fam] = ("SS", bt)
for fam, bt in S_LIST: _tier[fam] = ("S", bt)
for key, r in _rows_by_key.items():
    if r["gred"] == "SSS": continue
    fam, bt = key[:3], key[3]
    if fam in _tier and _tier[fam][1] == bt:
        g_ = _tier[fam][0]
        r["gred"] = g_; r["signature"] = True
        r["sedap"] = max(r["sedap"], SIGNATURE_SEDAP[g_])
        r["kuadran"] = kuadran(r["sedap"], r["crazy"])
        r["skor"] = round(r["sedap"] * W_SEDAP + r["crazy"] * W_CRAZY, 3)
        r["synergy"] = (r["synergy"] + ", " if r["synergy"] else "") + "Signature " + g_
    else:
        if r["gred"] in ("SS", "S"): r["gred"] = "A"
        if fam in _tier:
            r["nota"] = (r["nota"] + ", " if r["nota"] else "") + "hampir Signature (" + BENTUK_BM[_tier[fam][1]] + " baru jadi)"

if __name__ == "__main__":
    import sys
    print("total", len(rows))
    print(collections.Counter(r["kuadran"] for r in rows))
    c = collections.Counter(r["gred"] for r in rows)
    print({k: c[k] for k in ["SSS", "SS", "S", "A", "B", "C", "D", "F"]})
    for r in sorted(rows, key=lambda r: -r["skor"])[:25]:
        print(r["gred"], r["sedap"], r["crazy"], r["nama"], r["synergy"])
    print("--- worst")
    for r in sorted(rows, key=lambda r: r["skor"])[:8]:
        print(r["gred"], r["sedap"], r["crazy"], r["nama"], r["nota"])
    if "write" in sys.argv:
        json.dump({"ingredients": INGREDIENTS, "bentuk": BENTUK, "synergies": [
            dict(base=a, flavour=b2, topping=c2, bentuk=d, bonus=e, name=nm) for a, b2, c2, d, e, nm in SYNERGIES]},
            open("ingredients.json", "w"), ensure_ascii=False, indent=2)
        print("json written")
