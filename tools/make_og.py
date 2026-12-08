import math, pathlib, sys
from PIL import Image, ImageDraw, ImageFont

# ---- ツールごとに変えるところ ----
OUT = "og.png"
NAME = ["実験計画法"]
SUBTITLE = ["直交表への割り付けから", "分散分析・SN比・最適条件の推定まで"]
CHIPS = [["直交表L4〜L18", "擬水準法"], ["SN比", "2段階設計", "確認実験"]]
FIG_W = 390
MEAN_LABEL = "全体の平均"
EN = "--en" in sys.argv
if EN:
    sys.argv.remove("--en")
    OUT = "og-en.png"
    NAME = ["Design of", "Experiments"]
    SUBTITLE = ["Orthogonal array assignment, ANOVA,", "S/N ratios, and optimum estimates"]
    CHIPS = [["Arrays L4 to L18", "Dummy levels"], ["S/N ratio", "Two-step", "Confirmation"]]
    MEAN_LABEL = "Overall mean"


def figure(d, font):
    """要因効果図：因子 A・B・C ごとの水準の平均。○は最適な水準"""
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


# ---- ここから下は QC Workbench の og 画像で共通（qc-workbench-new-tool の references/images.md） ----
REPO = pathlib.Path(__file__).resolve().parent.parent
FONT_DIRS = [pathlib.Path(sys.argv[1])] if len(sys.argv) > 1 else [pathlib.Path("C:/Windows/Fonts"), pathlib.Path.home() / ".fonts"]
FONT_FILES = {"Regular": ["BIZUDPGothic-Regular.ttf", "BIZ-UDGothicR.ttc"], "Bold": ["BIZUDPGothic-Bold.ttf", "BIZ-UDGothicB.ttc"]}
TOP, BOTTOM = (29, 92, 150), (26, 83, 136)
SOFT = (222, 232, 244)
K = 2
MARGIN, GAP = 72, 48


def font(weight, size):
    for d in FONT_DIRS:
        for name in FONT_FILES[weight]:
            path = d / name
            if not path.exists():
                continue
            for index in range(4):
                try:
                    f = ImageFont.truetype(str(path), size * K, index=index)
                except OSError:
                    break
                if f.getname()[0] == "BIZ UDPGothic":
                    return f
    sys.exit(f"BIZ UDPGothic（{weight}）が見つからない。フォントのフォルダを引数で指定する")


def main():
    W, H = 1200 * K, 630 * K
    im = Image.new("RGB", (W, H))
    g = ImageDraw.Draw(im)
    for y in range(H):
        t = y / H
        g.line([(0, y), (W, y)], fill=tuple(round(TOP[i] + (BOTTOM[i] - TOP[i]) * t) for i in range(3)))

    left = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(left)
    d.text((0, 0), "QC Workbench", font=font("Regular", 28), fill=SOFT)
    y = 44
    for line in NAME:
        d.text((-2 * K, y * K), line, font=font("Bold", 66), fill=(255, 255, 255))
        y += 80
    y += 16
    for line in SUBTITLE:
        d.text((0, y * K), line, font=font("Regular", 27), fill=SOFT)
        y += 42
    y += 26
    pf = font("Regular", 22)
    for row in CHIPS:
        x = 0
        for name in row:
            w = d.textlength(name, font=pf) + 40 * K
            d.rounded_rectangle([x, y * K, x + w, (y + 46) * K], radius=23 * K, fill=(255, 255, 255, 28), outline=(255, 255, 255, 110), width=2 * K)
            d.text((x + 20 * K, (y + 9) * K), name, font=pf, fill=(255, 255, 255))
            x += w + 12 * K
        y += 56

    right = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    figure(ImageDraw.Draw(right), font)

    lb, rb = left.getbbox(), right.getbbox()
    M = MARGIN * K
    lx, ly = M - lb[0], (H - (lb[3] - lb[1])) // 2 - lb[1]
    rx, ry = W - M - rb[2], (H - (rb[3] - rb[1])) // 2 - rb[1]
    assert lb[2] + lx + GAP * K <= rb[0] + rx, "左の文字と右の図が近すぎる"
    assert ly + lb[1] >= M // 2, "上下の余白が狭すぎる"
    im.paste(left, (lx, ly), left)
    im.paste(right, (rx, ry), right)
    im.resize((1200, 630), Image.LANCZOS).save(REPO / OUT, optimize=True)
    print(f"{OUT} を書き出した")


if __name__ == "__main__":
    main()
