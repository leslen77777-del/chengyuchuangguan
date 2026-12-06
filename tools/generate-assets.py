"""生成本地图标与转发封面，不依赖网络资源。"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
FONT_BOLD = Path("C:/Windows/Fonts/msyhbd.ttc")
FONT_REGULAR = Path("C:/Windows/Fonts/msyh.ttc")


def font(path, size):
    return ImageFont.truetype(str(path), size)


def make_share_cover():
    width, height = 600, 500
    image = Image.new("RGB", (width, height), "#C83C32")
    draw = ImageDraw.Draw(image)
    for y in range(height):
        ratio = y / height
        r = int(200 + (232 - 200) * ratio)
        g = int(60 + (104 - 60) * ratio)
        b = int(50 + (63 - 50) * ratio)
        draw.line((0, y, width, y), fill=(r, g, b))
    for x, y, radius, outline in [
        (530, 80, 120, 18),
        (40, 420, 150, 22),
        (300, 250, 210, 10),
    ]:
        draw.ellipse(
            (x - radius, y - radius, x + radius, y + radius),
            outline=(255, 247, 232, 90),
            width=outline,
        )
    title_font = font(FONT_BOLD, 68)
    sub_font = font(FONT_REGULAR, 28)
    small_font = font(FONT_REGULAR, 24)
    draw.rounded_rectangle((52, 58, 156, 162), radius=22, fill="#E6B85C")
    draw.text((76, 76), "字", font=font(FONT_BOLD, 62), fill="#C83C32")
    draw.text((52, 208), "中华文字大闯关", font=title_font, fill="#FFF7E8")
    draw.text((56, 300), "成语接龙 · 歇后语猜答案", font=sub_font, fill="#FFF0D6")
    draw.text((56, 352), "每天玩一局，知识涨一点", font=sub_font, fill="#FFF0D6")
    draw.rounded_rectangle((52, 414, 354, 466), radius=26, fill="#FFF7E8")
    draw.text((74, 427), "转发给好友，一起闯关", font=small_font, fill="#C83C32")
    out = ROOT / "assets" / "images" / "share-cover.png"
    image.save(out)
    print("saved", out)


def make_tab_icons():
    items = [
        ("home", "家", "#8A6B55"),
        ("game", "戏", "#8A6B55"),
        ("mine", "我", "#8A6B55"),
        ("home-active", "家", "#C83C32"),
        ("game-active", "戏", "#C83C32"),
        ("mine-active", "我", "#C83C32"),
    ]
    size = 96
    for name, glyph, color in items:
        image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        draw = ImageDraw.Draw(image)
        draw.rounded_rectangle((8, 8, 88, 88), radius=24, fill=color)
        f = font(FONT_BOLD, 46)
        box = draw.textbbox((0, 0), glyph, font=f)
        tw, th = box[2] - box[0], box[3] - box[1]
        draw.text(((size - tw) / 2 - box[0], (size - th) / 2 - box[1]), glyph, font=f, fill=(255, 255, 255, 255))
        out = ROOT / "assets" / "tab" / (name + ".png")
        image.save(out)
        print("saved", out)


if __name__ == "__main__":
    make_share_cover()
    make_tab_icons()
