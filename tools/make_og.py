from qcw_og import EN, K, SOFT, render

OUT = "og.png"
NAME = ["実験計画法"]
SUBTITLE = ["直交表への割り付けから", "分散分析・SN比・最適条件の推定まで"]
CHIPS = [["直交表L4〜L18", "擬水準法"], ["SN比", "2段階設計", "確認実験"]]
FIG_W = 390
MEAN_LABEL = "全体の平均"
if EN:
    OUT = "og-en.png"
    NAME = ["Design of", "Experiments"]
    SUBTITLE = ["Orthogonal array assignment, ANOVA,", "S/N ratios, and optimum estimates"]
    CHIPS = [["Arrays L4 to L18", "Dummy levels"], ["S/N ratio", "Two-step", "Confirmation"]]
    MEAN_LABEL = "Overall mean"


def figure(d, font):
    y0, y1, pw = 52, 360, FIG_W / 3
    mean_y = (y0 + y1) / 2 + 10
    lf = font("Regular", 22)
    for x in range(FIG_W - 164, FIG_W - 124, 14):
        d.line([(x * K, 14 * K), ((x + 7) * K, 14 * K)], fill=(255, 255, 255, 150), width=2 * K)
    d.text(((FIG_W - 116) * K, 14 * K), MEAN_LABEL, font=lf, fill=SOFT, anchor="lm")
    for i in (1, 2):
        d.line([(i * pw * K, y0 * K), (i * pw * K, y1 * K)], fill=(255, 255, 255, 50), width=2 * K)
    for x in range(0, FIG_W, 14):
        d.line([(x * K, mean_y * K), ((x + 7) * K, mean_y * K)], fill=(255, 255, 255, 150), width=2 * K)
    d.line([(0, y1 * K), (FIG_W * K, y1 * K)], fill=(255, 255, 255, 90), width=2 * K)
    panels = [[0.35, 0.55, 0.62], [0.15, 0.45, 0.95], [0.5, 0.42, 0.48]]
    for i, vals in enumerate(panels):
        strong = i < 2
        col = (255, 255, 255) if strong else (255, 255, 255, 120)
        pts = [((i * pw + pw * (j + 0.5) / 3) * K, (y1 - 20 - v * (y1 - y0 - 40)) * K) for j, v in enumerate(vals)]
        d.line(pts, fill=col, width=6 * K, joint="curve")
        best = max(range(3), key=lambda j: vals[j])
        for j, (x, y) in enumerate(pts):
            if strong and j == best:
                r = 17 * K
                d.ellipse([x - r, y - r, x + r, y + r], outline=(255, 255, 255, 170), width=2 * K)
            r = (11 if strong and j == best else 8) * K
            d.ellipse([x - r, y - r, x + r, y + r], fill=col)
    bf = font("Bold", 26)
    for i, t in enumerate("ABC"):
        d.text(((i + 0.5) * pw * K, (y1 + 30) * K), t, font=bf, fill=SOFT, anchor="mm")


render(OUT, NAME, SUBTITLE, CHIPS, figure)
