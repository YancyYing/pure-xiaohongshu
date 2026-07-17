# -*- coding: utf-8 -*-
"""Build deterministic Chrome Web Store artwork for Pure Xiaohongshu.

The script reuses only repository-owned artwork and controlled demo content.
It never captures a personal browser session or fabricates store approval state.
"""

from __future__ import annotations

import hashlib
import json
import shutil
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "store-assets"
BRAND_RED = "#ff2442"
BRAND_RED_DARK = BRAND_RED
BRAND_RED_SOFT = "#fff0f3"
CANVAS = "#f5f5f7"
SURFACE = "#ffffff"
INK = "#202124"
MUTED = "#5c6068"
LINE = "#dedfe3"
SOFT_LINE = "#ececef"
SWITCH_OFF = "#c9cbd1"
SUCCESS = "#4d7c2d"


FONT_CANDIDATES = {
    "regular": (
        Path("C:/Windows/Fonts/msyh.ttc"),
        Path("C:/Windows/Fonts/NotoSansSC-VF.ttf"),
        Path("/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"),
        Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
    ),
    "bold": (
        Path("C:/Windows/Fonts/msyhbd.ttc"),
        Path("C:/Windows/Fonts/NotoSansSC-VF.ttf"),
        Path("/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"),
        Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
    ),
}


def font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    key = "bold" if bold else "regular"
    for candidate in FONT_CANDIDATES[key]:
        if candidate.exists():
            return ImageFont.truetype(str(candidate), size=size)
    raise FileNotFoundError("A supported CJK font is required to build store assets.")


def paste_contain(
    canvas: Image.Image,
    source: Image.Image,
    box: tuple[int, int, int, int],
    padding: int = 0,
) -> None:
    left, top, right, bottom = box
    width = max(1, right - left - padding * 2)
    height = max(1, bottom - top - padding * 2)
    item = source.copy().convert("RGBA")
    item.thumbnail((width, height), Image.Resampling.LANCZOS)
    x = left + padding + (width - item.width) // 2
    y = top + padding + (height - item.height) // 2
    canvas.alpha_composite(item, (x, y))


def paste_mark(
    canvas: Image.Image,
    source: Image.Image,
    box: tuple[int, int, int, int],
) -> None:
    """Paste the visible alpha bounds so the horizontal capsule stays legible."""

    item = source.copy().convert("RGBA")
    alpha_bounds = item.getchannel("A").getbbox()
    if alpha_bounds is None:
        raise ValueError("Brand mark is fully transparent.")
    paste_contain(canvas, item.crop(alpha_bounds), box)


def paste_popup_wordmark(canvas: Image.Image, source: Image.Image, xy: tuple[int, int]) -> None:
    """Match the popup's intentionally taller, narrower 58×30 wordmark box."""

    item = source.copy().convert("RGBA").resize((58, 30), Image.Resampling.LANCZOS)
    canvas.alpha_composite(item, xy)


def draw_header_moon(draw: ImageDraw.ImageDraw, cx: int, cy: int) -> None:
    draw.ellipse((cx - 7, cy - 7, cx + 7, cy + 7), outline=INK, width=2)
    draw.ellipse((cx - 1, cy - 9, cx + 9, cy + 3), fill=CANVAS)


def draw_header_globe(draw: ImageDraw.ImageDraw, cx: int, cy: int) -> None:
    draw.ellipse((cx - 8, cy - 8, cx + 8, cy + 8), outline=INK, width=2)
    draw.ellipse((cx - 4, cy - 8, cx + 4, cy + 8), outline=INK, width=1)
    draw.line((cx - 8, cy, cx + 8, cy), fill=INK, width=1)


def draw_github_mark(draw: ImageDraw.ImageDraw, cx: int, cy: int, color: str = INK) -> None:
    """Draw a compact GitHub-style mark for the controlled popup preview."""

    draw.ellipse((cx - 7, cy - 7, cx + 7, cy + 7), fill=color)
    draw.polygon(((cx - 6, cy - 4), (cx - 4, cy - 9), (cx - 1, cy - 5)), fill=color)
    draw.polygon(((cx + 6, cy - 4), (cx + 4, cy - 9), (cx + 1, cy - 5)), fill=color)
    draw.rectangle((cx - 2, cy + 5, cx + 2, cy + 9), fill=color)


def draw_card_surface(
    document: Image.Image,
    draw: ImageDraw.ImageDraw,
    box: tuple[int, int, int, int],
    fill: str = SURFACE,
    top_fill: str | None = None,
    top_height: int = 0,
) -> None:
    """Draw one clipped rounded card with the popup's restrained elevation."""

    left, top, right, bottom = box
    width = right - left + 1
    height = bottom - top + 1
    draw.rounded_rectangle((left, top + 2, right, bottom + 2), radius=16, fill="#e9e9ec")

    layer = Image.new("RGBA", (width, height), fill)
    layer_draw = ImageDraw.Draw(layer)
    if top_fill is not None and top_height > 0:
        layer_draw.rectangle((0, 0, width, min(height, top_height)), fill=top_fill)
    mask = Image.new("L", (width, height), 0)
    mask_draw = ImageDraw.Draw(mask)
    mask_draw.rounded_rectangle((0, 0, width - 1, height - 1), radius=16, fill=255)
    layer.putalpha(mask)
    document.alpha_composite(layer, (left, top))
    draw.rounded_rectangle(box, radius=16, outline=LINE)


def draw_wrapped(
    draw: ImageDraw.ImageDraw,
    text: str,
    xy: tuple[int, int],
    width: int,
    typeface: ImageFont.FreeTypeFont,
    fill: str,
    spacing: int = 6,
) -> int:
    x, y = xy
    lines: list[str] = []
    for paragraph in text.split("\n"):
        if not paragraph:
            lines.append("")
            continue
        current = ""
        for character in paragraph:
            proposal = current + character
            if current and draw.textlength(proposal, font=typeface) > width:
                lines.append(current)
                current = character
            else:
                current = proposal
        if current:
            lines.append(current)
    bbox = draw.multiline_textbbox((x, y), "\n".join(lines), font=typeface, spacing=spacing)
    draw.multiline_text((x, y), "\n".join(lines), font=typeface, fill=fill, spacing=spacing)
    return bbox[3] - bbox[1]


def rounded_label(
    draw: ImageDraw.ImageDraw,
    xy: tuple[int, int],
    text: str,
    typeface: ImageFont.FreeTypeFont,
    fill: str = BRAND_RED_SOFT,
    ink: str = BRAND_RED_DARK,
) -> tuple[int, int, int, int]:
    x, y = xy
    bbox = draw.textbbox((0, 0), text, font=typeface)
    width = bbox[2] - bbox[0] + 28
    height = bbox[3] - bbox[1] + 18
    rect = (x, y, x + width, y + height)
    draw.rounded_rectangle(rect, radius=height // 2, fill=fill)
    draw.text((x + 14, y + 8), text, font=typeface, fill=ink)
    return rect


def draw_switch(draw: ImageDraw.ImageDraw, x: int, y: int, enabled: bool) -> None:
    track = (x, y, x + 44, y + 24)
    color = BRAND_RED if enabled else SWITCH_OFF
    draw.rounded_rectangle(track, radius=12, fill=color, outline=color, width=1)
    knob_left = x + 22 if enabled else x + 3
    draw.ellipse((knob_left, y + 3, knob_left + 18, y + 21), fill=SURFACE)


def draw_popup(lang: str, scroll_offset: int = 0) -> Image.Image:
    document_height = 1096
    viewport_height = 540
    document = Image.new("RGBA", (380, document_height), CANVAS)
    draw = ImageDraw.Draw(document)
    logo = Image.open(ROOT / "assets" / "brand" / "logo-popup.png").convert("RGBA")

    header_box = (14, 12, 366, 94)
    draw_card_surface(document, draw, header_box)
    paste_popup_wordmark(document, logo, (28, 38))

    primary_name = "纯净书：干净的小红书" if lang == "zh" else "Pure Xiaohongshu"
    secondary_name = "Pure Xiaohongshu" if lang == "zh" else "纯净书：干净的小红书"
    draw.text((94, 35), primary_name, font=font(14, True), fill=BRAND_RED_DARK)
    draw.text((94, 57), secondary_name, font=font(10), fill=MUTED)

    # The 44×44 targets stay adjacent for accessibility, while the visible
    # 34×34 controls remain independent with a clear 10px visual gap.
    draw.rounded_rectangle((269, 36, 303, 70), radius=9, fill=CANVAS, outline=LINE)
    draw.rounded_rectangle((313, 36, 347, 70), radius=9, fill=CANVAS, outline=LINE)
    draw_header_moon(draw, 286, 53)
    draw_header_globe(draw, 330, 53)

    group_titles = {
        "home": ("主页", "Home"),
        "sidebar": ("边栏", "Sidebar"),
        "search": ("搜索框屏蔽", "Search blocking"),
    }
    rows = {
        "home": [
            ("主页推荐内容隐藏", "Hide home recommendations", True),
            ("全局图片隐藏", "Hide all images", False),
        ],
        "sidebar": [
            ("点点 AI 隐藏", "Hide Diandian AI", True),
            ("RED 短视频隐藏", "Hide RED videos", True),
            ("直播入口隐藏", "Hide Live", True),
            ("消息入口隐藏", "Hide Messages", True),
            ("隐藏账号头像", "Hide account avatar only", True),
        ],
        "search": [
            ("搜索发现隐藏", "Hide search discovery", True),
            ("猜你想看隐藏", "Hide suggested searches", True),
            ("历史搜索记录隐藏", "Hide search history", True),
            ("问点点 AI 隐藏", "Hide Ask Diandian AI", True),
        ],
    }

    group_y = 104
    for group_id in ("home", "sidebar", "search"):
        group_height = 42 + 52 * len(rows[group_id])
        group_box = (14, group_y, 366, group_y + group_height)
        draw_card_surface(document, draw, group_box, top_fill="#fafafb", top_height=42)
        draw.line((15, group_y + 41, 365, group_y + 41), fill=LINE, width=1)
        zh_title, en_title = group_titles[group_id]
        primary_title, secondary_title = (zh_title, en_title) if lang == "zh" else (en_title, zh_title)
        draw.text((27, group_y + 11), primary_title, font=font(14, True), fill=BRAND_RED_DARK)
        primary_width = int(draw.textlength(primary_title, font=font(14, True)))
        draw.text((35 + primary_width, group_y + 14), secondary_title, font=font(10, True), fill=MUTED)
        row_y = group_y + 42
        for index, (zh_text, en_text, enabled) in enumerate(rows[group_id]):
            if index:
                draw.line((15, row_y, 365, row_y), fill=SOFT_LINE, width=1)
            primary, secondary = (zh_text, en_text) if lang == "zh" else (en_text, zh_text)
            draw.text((27, row_y + 10), primary, font=font(13, True), fill=INK)
            draw.text((27, row_y + 31), secondary, font=font(9), fill=MUTED)
            draw_switch(draw, 312, row_y + 14, enabled)
            row_y += 52
        draw.rounded_rectangle(group_box, radius=16, outline=LINE)
        group_y += group_height + 10

    footer_y = group_y
    footer_box = (14, footer_y, 366, footer_y + 98)
    draw_card_surface(document, draw, footer_box, fill=SURFACE)
    draw.ellipse((31, footer_y + 17, 39, footer_y + 25), fill=SUCCESS)
    status = "已就绪 · Ready" if lang == "zh" else "Ready · 已就绪"
    draw.text((47, footer_y + 13), status, font=font(12, True), fill=INK)

    meta_divider_y = footer_y + 47
    draw.line((31, meta_divider_y, 349, meta_divider_y), fill=LINE, width=1)
    version_label = "版本" if lang == "zh" else "Version"
    meta_top = footer_y + 57
    meta_font = font(12, True)
    draw.text((31, meta_top + 7), version_label, font=meta_font, fill=MUTED)
    label_width = int(draw.textlength(version_label, font=meta_font))
    version_left = 31 + label_width + 8
    draw.rounded_rectangle(
        (version_left, meta_top + 1, version_left + 58, meta_top + 25),
        radius=12,
        fill=BRAND_RED_SOFT,
    )
    draw.text((version_left + 9, meta_top + 6), "V1.0.0", font=font(12, True), fill=BRAND_RED_DARK)

    draw.rounded_rectangle(footer_box, radius=16, outline=LINE)

    support_top = footer_box[3] + 10
    review_box = (14, support_top, 366, support_top + 82)
    draw_card_surface(document, draw, review_box)
    review_title = "喜欢纯净书？" if lang == "zh" else "Enjoying Pure Xiaohongshu?"
    review_detail = (
        "在 Chrome 应用商店留下真实评价，\n帮助更多人发现它。"
        if lang == "zh"
        else "Leave an honest Chrome Web Store review\nto help others discover it."
    )
    review_note = "上线后开放" if lang == "zh" else "After launch"
    draw.text((30, support_top + 26), "★", font=font(22, True), fill="#e6a800")
    draw.text((66, support_top + 17), review_title, font=font(11, True), fill=INK)
    draw.multiline_text((66, support_top + 38), review_detail, font=font(9), fill=MUTED, spacing=2)
    draw.text((350, support_top + 34), review_note, font=font(9, True), fill=MUTED, anchor="ra")
    draw.rounded_rectangle(review_box, radius=16, outline=LINE)

    star_top = review_box[3] + 10
    star_box = (14, star_top, 366, star_top + 50)
    draw.rounded_rectangle((14, star_top + 2, 366, star_top + 52), radius=16, fill="#e9e9ec")
    draw.rounded_rectangle(star_box, radius=16, fill=BRAND_RED, outline=BRAND_RED)
    star_label = "在 GitHub 点亮 Star" if lang == "zh" else "Star on GitHub"
    star_font = font(12, True)
    star_width = int(draw.textlength(star_label, font=star_font))
    total_width = 16 + 8 + star_width + 8 + 14
    start_x = 190 - total_width // 2
    draw_github_mark(draw, start_x + 8, star_top + 25, SURFACE)
    draw.text((start_x + 24, star_top + 17), star_label, font=star_font, fill=SURFACE)
    draw.text((start_x + 24 + star_width + 8, star_top + 17), "★", font=font(12, True), fill=SURFACE)

    max_offset = document_height - viewport_height
    offset = max(0, min(scroll_offset, max_offset))
    viewport = document.crop((0, offset, 380, offset + viewport_height))
    viewport_draw = ImageDraw.Draw(viewport)
    thumb_height = max(44, int((viewport_height / document_height) * (viewport_height - 16)))
    thumb_travel = viewport_height - 16 - thumb_height
    thumb_y = 8 + int((offset / max_offset) * thumb_travel) if max_offset else 8
    viewport_draw.rounded_rectangle((374, thumb_y, 377, thumb_y + thumb_height), radius=2, fill="#9a9da5")
    return viewport


def base_screenshot() -> tuple[Image.Image, ImageDraw.ImageDraw, Image.Image]:
    image = Image.new("RGBA", (1280, 800), CANVAS)
    draw = ImageDraw.Draw(image)
    logo = Image.open(ROOT / "icons" / "icon128.png").convert("RGBA")
    return image, draw, logo


def draw_brand_header(image: Image.Image, draw: ImageDraw.ImageDraw, logo: Image.Image) -> None:
    paste_mark(image, logo, (76, 66, 140, 94))
    draw.text((156, 57), "Pure Xiaohongshu", font=font(22, True), fill=INK)
    draw.text((156, 87), "纯净书：干净的小红书", font=font(13), fill=MUTED)
    draw.text((1202, 74), "V1.0.0", font=font(12, True), fill=MUTED, anchor="ra")


def draw_bullet(draw: ImageDraw.ImageDraw, y: int, title: str, detail: str) -> None:
    draw.ellipse((88, y + 5, 98, y + 15), fill=BRAND_RED)
    draw.text((116, y), title, font=font(17, True), fill=INK)
    draw.text((116, y + 27), detail, font=font(13), fill=MUTED)


def screenshot_panel(lang: str) -> Image.Image:
    image, draw, logo = base_screenshot()
    draw_brand_header(image, draw, logo)

    if lang == "zh":
        rounded_label(draw, (82, 150), "把注意力留给原本的计划", font(13, True))
        draw.multiline_text((82, 210), "想搜索内容，\n却被推荐流带走？", font=font(43, True), fill=INK, spacing=8)
        draw_wrapped(
            draw,
            "本想进入个人空间，却误触 RED 短视频或直播？纯净书帮助你管理想看与不想看的内容。",
            (84, 330),
            620,
            font(18),
            MUTED,
            8,
        )
        draw_bullet(draw, 430, "搜索不绕路", "减少首页个性化推荐，保留搜索")
        draw_bullet(draw, 498, "个人空间不误触", "可隐藏 RED 短视频 / 直播等边栏入口")
        draw_bullet(draw, 566, "想看与不想看", "按需开关，随时恢复原始页面排布")
        disclaimer = "非小红书官方产品，无隶属、授权或背书关系。"
        popup = draw_popup("zh", 0)
    else:
        rounded_label(draw, (82, 150), "Keep your original intent in view", font(13, True))
        draw.multiline_text((82, 210), "Came to search.\nLost to the feed?", font=font(43, True), fill=INK, spacing=8)
        draw_wrapped(
            draw,
            "A trip to your profile can become a RED video or Live detour. Choose what you want to see—and what you do not.",
            (84, 330),
            620,
            font(18),
            MUTED,
            8,
        )
        draw_bullet(draw, 430, "Search without detours", "Reduce personalized home recommendations")
        draw_bullet(draw, 498, "Reach your profile", "Hide RED video / Live detours in the sidebar")
        draw_bullet(draw, 566, "Choose your view", "Toggle what you see and restore the page anytime")
        disclaimer = "Independent, unofficial extension. No affiliation, authorization, or endorsement."
        popup = draw_popup("en", 556)

    draw.text((84, 730), disclaimer, font=font(11), fill=MUTED)
    draw.text((84, 754), "github.com/BeiningYing/pure-xiaohongshu", font=font(11, True), fill=BRAND_RED_DARK)
    panel_x, panel_y = 790, 132
    draw.rounded_rectangle((panel_x - 1, panel_y - 1, panel_x + 381, panel_y + 541), radius=16, fill=SURFACE, outline=LINE)
    image.alpha_composite(popup, (panel_x, panel_y))
    return image


def draw_browser_demo(
    image: Image.Image,
    box: tuple[int, int, int, int],
    cleanup_enabled: bool,
) -> None:
    draw = ImageDraw.Draw(image)
    left, top, right, bottom = box
    width = right - left
    height = bottom - top
    draw.rounded_rectangle(box, radius=14, fill=SURFACE, outline=LINE, width=2)
    draw.rectangle((left + 1, top + 42, right - 1, bottom - 1), fill=SURFACE)
    draw.line((left, top + 42, right, top + 42), fill=LINE, width=1)
    for offset, color in ((0, "#ff5f57"), (20, "#febc2e"), (40, "#28c840")):
        draw.ellipse((left + 18 + offset, top + 16, left + 28 + offset, top + 26), fill=color)
    draw.rounded_rectangle((left + 94, top + 10, right - 22, top + 32), radius=11, fill=CANVAS)
    draw.text((left + 112, top + 15), "xiaohongshu.com", font=font(9), fill=MUTED)

    sidebar_right = left + 126
    draw.rectangle((left + 1, top + 43, sidebar_right, bottom - 1), fill="#fafafa")
    draw.line((sidebar_right, top + 43, sidebar_right, bottom), fill=LINE, width=1)
    nav_items = ["首页", "搜索"]
    if not cleanup_enabled:
        nav_items.extend(["点点 AI", "RED 视频", "直播", "消息"])
    nav_items.append("我")
    nav_y = top + 78
    for item in nav_items:
        if item == "我":
            draw.rounded_rectangle((left + 22, nav_y - 1, left + 46, nav_y + 23), radius=7, outline=LINE)
            draw.text((left + 60, nav_y + 3), item, font=font(12, True), fill=INK)
        else:
            draw.ellipse((left + 26, nav_y + 4, left + 38, nav_y + 16), fill=BRAND_RED if item == "首页" else LINE)
            draw.text((left + 56, nav_y + 3), item, font=font(11, True), fill=INK)
        nav_y += 42

    content_left = sidebar_right + 24
    draw.rounded_rectangle((content_left, top + 64, right - 24, top + 101), radius=12, fill=CANVAS, outline=LINE)
    draw.ellipse((content_left + 15, top + 76, content_left + 28, top + 89), outline=MUTED, width=2)
    draw.line((content_left + 26, top + 88, content_left + 32, top + 94), fill=MUTED, width=2)

    if cleanup_enabled:
        draw.rounded_rectangle((content_left + 42, top + 176, right - 66, top + 273), radius=14, fill=BRAND_RED_SOFT)
        draw.text((content_left + 64, top + 196), "主页推荐内容已隐藏", font=font(19, True), fill=BRAND_RED_DARK)
        draw.text((content_left + 64, top + 230), "搜索框和“我”入口仍可使用", font=font(12), fill=MUTED)
        draw.line((content_left + 44, top + 320, right - 66, top + 320), fill=LINE, width=1)
        draw.text((content_left + 44, top + 338), "只整理已开启的项目", font=font(13, True), fill=INK)
    else:
        card_x = [content_left, content_left + 116, content_left + 232]
        card_heights = ((88, 108), (120, 88), (100, 120))
        for column, x in enumerate(card_x):
            y = top + 126
            for row_height in card_heights[column]:
                draw.rounded_rectangle((x, y, x + 98, y + row_height), radius=12, fill="#f0f0f2")
                draw.rounded_rectangle((x + 10, y + 12, x + 88, y + row_height - 34), radius=8, fill="#dedfe3")
                draw.line((x + 10, y + row_height - 22, x + 72, y + row_height - 22), fill="#a8aab1", width=3)
                y += row_height + 14
        draw.text((content_left, bottom - 38), "关闭后恢复原始排布，无需刷新", font=font(12, True), fill=BRAND_RED_DARK)


def screenshot_boundaries() -> Image.Image:
    image, draw, logo = base_screenshot()
    draw_brand_header(image, draw, logo)
    rounded_label(draw, (82, 138), "可逆 · 精准边界", font(13, True))
    draw.text((82, 190), "隐藏所选干扰项，保留必要入口", font=font(38, True), fill=INK)
    draw.text(
        (84, 247),
        "搜索框和“我”入口保留；关闭首页清理后，内容恢复正常排布。",
        font=font(17),
        fill=MUTED,
    )
    draw.text((84, 304), "清理开启", font=font(15, True), fill=BRAND_RED_DARK)
    draw.text((674, 304), "清理关闭", font=font(15, True), fill=BRAND_RED_DARK)
    draw_browser_demo(image, (82, 336, 610, 730), cleanup_enabled=True)
    draw_browser_demo(image, (672, 336, 1200, 730), cleanup_enabled=False)
    draw.text((82, 764), "受控演示内容 · 非小红书官方产品，无隶属、授权或背书关系。", font=font(10), fill=MUTED)
    draw.text((1198, 764), "github.com/BeiningYing/pure-xiaohongshu", font=font(10, True), fill=BRAND_RED_DARK, anchor="ra")
    return image


def small_promo() -> Image.Image:
    image = Image.new("RGBA", (440, 280), SURFACE)
    draw = ImageDraw.Draw(image)
    logo = Image.open(ROOT / "icons" / "icon128.png").convert("RGBA")
    draw.rectangle((0, 0, 440, 88), fill=BRAND_RED)
    paste_mark(image, logo, (24, 30, 90, 58))
    draw.text((98, 20), "Pure Xiaohongshu", font=font(25, True), fill=SURFACE)
    draw.text((99, 53), "纯净书：干净的小红书", font=font(12), fill=SURFACE)
    draw.text((28, 126), "搜索，不被信息流带走", font=font(26, True), fill=INK)
    draw.text((29, 170), "避开 RED 短视频与直播误触", font=font(15), fill=MUTED)
    draw.line((28, 210, 412, 210), fill=LINE, width=1)
    draw.text((28, 222), "管理想看与不想看的内容", font=font(12, True), fill=BRAND_RED_DARK)
    draw.text((28, 247), "github.com/BeiningYing/pure-xiaohongshu", font=font(9, True), fill=MUTED)
    draw.text((28, 265), "独立非官方扩展 · Unofficial", font=font(8), fill=MUTED)
    return image


def marquee_promo() -> Image.Image:
    image = Image.new("RGBA", (1400, 560), SURFACE)
    draw = ImageDraw.Draw(image)
    logo = Image.open(ROOT / "icons" / "icon128.png").convert("RGBA")
    draw.rectangle((900, 0, 1400, 560), fill=BRAND_RED)
    paste_mark(image, logo, (74, 111, 202, 163))
    draw.text((216, 88), "Pure Xiaohongshu", font=font(52, True), fill=INK)
    draw.text((219, 154), "纯净书：干净的小红书", font=font(25), fill=BRAND_RED_DARK)
    draw.multiline_text((78, 246), "想搜索内容，\n别被推荐流带走。", font=font(43, True), fill=INK, spacing=8)
    draw.text((80, 382), "避开 RED 短视频 / 直播误触", font=font(17, True), fill=BRAND_RED_DARK)
    draw.text((80, 424), "管理想看与不想看的内容 · 中文 / English", font=font(13, True), fill=INK)
    draw.text((80, 454), "Independent, unofficial extension.", font=font(12), fill=MUTED)
    draw.text((80, 478), "github.com/BeiningYing/pure-xiaohongshu", font=font(12, True), fill=BRAND_RED_DARK)

    panel = draw_popup("zh", 0).resize((304, 432), Image.Resampling.LANCZOS)
    draw.rounded_rectangle((998, 64, 1304, 498), radius=14, fill=SURFACE)
    image.alpha_composite(panel, (999, 65))
    draw.text((1150, 520), "V1.0.0", font=font(12, True), fill=SURFACE, anchor="ma")
    return image


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def save_png(image: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, format="PNG", optimize=False, compress_level=9)


def verify_asset(path: Path, expected_size: tuple[int, int]) -> dict[str, object]:
    with Image.open(path) as image:
        image.load()
        if image.size != expected_size:
            raise ValueError(f"{path}: expected {expected_size}, got {image.size}")
        mode = image.mode
        if path.name == "icon-128.png":
            rgba = image.convert("RGBA")
            corners = (rgba.getpixel((0, 0))[3], rgba.getpixel((127, 0))[3], rgba.getpixel((0, 127))[3], rgba.getpixel((127, 127))[3])
            if any(corners):
                raise ValueError("Store icon transparent-corner check failed.")
    return {
        "path": path.relative_to(ROOT).as_posix(),
        "dimensions": f"{expected_size[0]}x{expected_size[1]}",
        "mode": mode,
        "bytes": path.stat().st_size,
        "sha256": sha256(path),
    }


def main() -> None:
    outputs = (
        (OUTPUT / "screenshots" / "zh-CN" / "02-control-panel-zh-1280x800.png", screenshot_panel("zh"), (1280, 800)),
        (OUTPUT / "screenshots" / "en" / "01-control-panel-en-1280x800.png", screenshot_panel("en"), (1280, 800)),
        (OUTPUT / "screenshots" / "zh-CN" / "03-cleanup-boundaries-1280x800.png", screenshot_boundaries(), (1280, 800)),
        (OUTPUT / "promotional" / "promo-small-440x280.png", small_promo(), (440, 280)),
        (OUTPUT / "promotional" / "promo-marquee-1400x560.png", marquee_promo(), (1400, 560)),
    )

    for path, image, _ in outputs:
        save_png(image.convert("RGB"), path)

    icon_target = OUTPUT / "icon-128.png"
    icon_target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(ROOT / "icons" / "icon128.png", icon_target)

    preserved_actual_page = OUTPUT / "screenshots" / "zh-CN" / "01-clean-xiaohongshu-default-1280x800.png"
    if not preserved_actual_page.exists():
        raise FileNotFoundError(f"Preserved actual-page screenshot is missing: {preserved_actual_page}")

    manifest = [verify_asset(preserved_actual_page, (1280, 800))]
    manifest.extend(verify_asset(path, size) for path, _, size in outputs)
    manifest.insert(0, verify_asset(icon_target, (128, 128)))
    print(json.dumps(manifest, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
