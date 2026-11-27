"""
幻灯片模式渲染引擎
==================
把「有序的日记块（文字 / 图片）」渲染成竖屏 mp4。

核心思路（性能关键）：
    绝不逐帧绘制。文字屏只画 K 张静态 PNG（K = 该屏行数，逐行多一版），
    动效交给 ffmpeg 的 zoompan 与 xfade。20 屏约 20-40 张 PNG，
    整体渲染 20-40 秒，与片长几乎无关。

输出规格：1080x1920 / 30fps / H.264 / yuv420p（手机与微信都能播）
"""

from __future__ import annotations

import math
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import Iterable

from PIL import Image, ImageDraw, ImageFont

# ---------------------------------------------------------------- 基础常量
W, H, FPS = 1080, 1920, 30

BG = (250, 243, 231)        # 奶油纸面
INK = (45, 42, 38)          # 深棕黑
MUTED = (154, 142, 119)     # 次级文字
FAINT = (192, 179, 154)     # 更弱的文字

# 与前端 MOOD_COLORS 保持一致
MOOD_COLORS = {
    "治愈": "#9ECB8B", "开心": "#F2A65E", "兴奋": "#F5C842", "平静": "#7FC4E0",
    "疲惫": "#D9D2C4", "难过": "#B4A7D6", "燃": "#FF7A59", "心累": "#B8A894",
    "生气": "#E85D4A", "烦躁": "#8B8FC7", "心动": "#F58FB1", "伤心": "#8FC3E8",
}

# ---------------------------------------------------------------- 字体
_FONT_CANDIDATES = [
    ("C:/Windows/Fonts/SIMYOU.TTF", 0),   # 幼圆，最贴合界面的圆润感
    ("C:/Windows/Fonts/msyh.ttc", 0),     # 微软雅黑
    ("C:/Windows/Fonts/simhei.ttf", 0),   # 黑体
    ("C:/Windows/Fonts/simsun.ttc", 0),   # 宋体兜底
]
_font_cache: dict[int, ImageFont.FreeTypeFont] = {}


def _font_path() -> tuple[str, int]:
    for path, idx in _FONT_CANDIDATES:
        if os.path.exists(path):
            return path, idx
    raise RuntimeError("找不到可用中文字体（尝试过幼圆/雅黑/黑体/宋体）")


def font(size: int) -> ImageFont.FreeTypeFont:
    if size not in _font_cache:
        path, idx = _font_path()
        _font_cache[size] = ImageFont.truetype(path, size, index=idx)
    return _font_cache[size]


def _hex(c: str) -> tuple[int, int, int]:
    c = (c or "").lstrip("#")
    return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))  # type: ignore[return-value]


# ---------------------------------------------------------------- 文本排版
# 句子切分：在这些标点之后断开（断行时优先用标点位置，不硬切词）
_SENT_SPLIT = re.compile(r"(?<=[，。！？；：、…—～])")

MAX_LINES_PER_SCREEN = 4
SIDE_PAD = 110                 # 左右边距
LINE_GAP = 1.78                # 行高倍率

# 字号按「这一段一共有多少字」自适应，字少给大字，字多给小平
_SIZE_TIERS = [(26, 68), (56, 58), (100, 50), (10 ** 6, 44)]


def pick_font_size(char_count: int) -> int:
    for limit, size in _SIZE_TIERS:
        if char_count <= limit:
            return size
    return 44


def wrap_text(text: str, fnt: ImageFont.FreeTypeFont, max_width: int) -> list[str]:
    """
    断行策略：先按标点切句，再贪心合并到接近行宽；只有单句本身超宽时才按字硬切。
    这样能避免「看完了一整场 / 日落」这种把词拆开的断法。
    """
    lines: list[str] = []

    for para in str(text).split("\n"):
        para = para.strip()
        if not para:
            continue

        pieces: list[str] = []
        for seg in _SENT_SPLIT.split(para):
            if not seg:
                continue
            if fnt.getlength(seg) <= max_width:
                pieces.append(seg)
            else:                       # 长句无标点，只能按字切
                cur = ""
                for ch in seg:
                    if not cur or fnt.getlength(cur + ch) <= max_width:
                        cur += ch
                    else:
                        pieces.append(cur)
                        cur = ch
                if cur:
                    pieces.append(cur)

        cur = ""
        for p in pieces:
            if not cur:
                cur = p
            elif fnt.getlength(cur + p) <= max_width:
                cur += p
            else:
                lines.append(cur)
                cur = p
        if cur:
            lines.append(cur)

    return [ln for ln in lines if ln.strip()]


# ---------------------------------------------------------------- 句子接续
# 照片可以插在句子正中间（编辑体验需要），但成片必须按句子断屏。
# 所以切屏前先把被图片切断的那句话补回来，让照片落到整句之后。
_SENT_END = "。！？!?…；;"
_SENT_CLOSERS = "”』」）)】》〉\"'"


def _is_open(text: str) -> bool:
    """这段文字还没说完（结尾不是句末标点），说明是被图片切断了。"""
    if not text:
        return False
    if text.endswith("\n"):
        return False                     # 用户自己换了行，算段落边界
    t = text.rstrip()
    if not t:
        return False
    return t[-1] not in _SENT_END and t[-1] not in _SENT_CLOSERS


def _sentence_cut(text: str) -> int:
    """从开头取到第一个句子结束处（含标点与紧跟的引号）；找不到句末标点就整段取走。"""
    for i, ch in enumerate(text):
        if ch in _SENT_END:
            j = i + 1
            while j < len(text) and (text[j] in _SENT_CLOSERS or text[j] in _SENT_END):
                j += 1
            return j
    return len(text)


def merge_split_sentences(blocks) -> list[dict]:
    """
    把图片断口两侧的文字接回去：

        "去了湖" / img / "边，风很大。我们坐了很久。"
            → "去了湖边，风很大。" / img / "我们坐了很久。"

    这样用户在图前随便插，成片仍然是「文字屏 → 照片屏 → 文字屏」，
    不会出现半句话单独占一屏。
    """
    out = [dict(b) for b in (blocks or []) if isinstance(b, dict)]

    for i, b in enumerate(out):
        if b.get("type") != "img":
            continue

        prev = next((out[k] for k in range(i - 1, -1, -1)
                     if out[k].get("type") == "text"), None)
        if prev is None or not _is_open(prev.get("value") or ""):
            continue

        nxt = next((out[k] for k in range(i + 1, len(out))
                    if out[k].get("type") == "text"), None)
        if nxt is None:
            continue

        raw = nxt.get("value") or ""
        cut = _sentence_cut(raw)
        if cut <= 0:
            continue

        prev["value"] = (prev.get("value") or "").rstrip() + raw[:cut]
        nxt["value"] = raw[cut:]

    return [b for b in out
            if not (b.get("type") == "text" and not (b.get("value") or "").strip())]


# ---------------------------------------------------------------- 块的切屏
def _spans(blocks: Iterable[dict]) -> list[dict]:
    """
    把 block 序列切成「屏」：
      连续 text 块合并后按行数拆屏；单个 img 块独立成照片屏。
    返回 [{type:'text', text:...}, {type:'photo', src:...}, ...]
    """
    screens: list[dict] = []
    buffer = ""

    def flush_text():
        nonlocal buffer
        raw = buffer.strip()
        buffer = ""
        if not raw:
            return

        size = pick_font_size(len(raw))
        # 字号还要服从「最长的一个完整句子必须能放下一行」，
        # 否则就会出现「看完了一整场日 / 落」这种把词拆开的断法。
        segs = [s for s in _SENT_SPLIT.split(raw) if s.strip()]
        if segs:
            longest = max(len(s) for s in segs)
            limit = int((W - SIDE_PAD * 2) * 0.96 / max(1, longest))
            if limit >= 44:                 # 太小的字号不如让长句硬切
                size = min(size, limit)

        lines = wrap_text(raw, font(size), W - SIDE_PAD * 2)
        for i in range(0, len(lines), MAX_LINES_PER_SCREEN):
            chunk = lines[i:i + MAX_LINES_PER_SCREEN]
            screens.append({"type": "text", "lines": chunk, "size": size})

    for b in merge_split_sentences(blocks):
        kind = (b or {}).get("type")
        if kind == "img" and b.get("src"):
            flush_text()
            screens.append({"type": "photo", "src": b["src"], "caption": b.get("caption", "")})
        elif kind == "text":
            buffer += str(b.get("value") or "")
        # 其它类型忽略，保证向前兼容
    flush_text()
    return screens


def estimate_duration(blocks: Iterable[dict], photo_sec: float = 3.0) -> int:
    """预估成片秒数，供前端在生成前展示。"""
    total = 0.0
    for s in _spans(blocks):
        if s["type"] == "photo":
            total += photo_sec
        else:
            total += max(3.0, min(6.0, len(s["lines"]) * 1.2))
    return max(3, int(round(total)))


# ---------------------------------------------------------------- 画面绘制
def _base_canvas() -> tuple[Image.Image, ImageDraw.ImageDraw]:
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    # 顶部一条极细的心情色，作为全片的视觉线索
    d.rectangle([0, 0, W, 6], fill=(237, 225, 203))
    return img, d


def _draw_header(d: ImageDraw.ImageDraw, date_label: str, mood: str, mood_rgb):
    d.text((SIDE_PAD, 132), date_label, font=font(30), fill=MUTED)
    if mood:
        cy = 200
        d.ellipse([SIDE_PAD, cy - 8, SIDE_PAD + 16, cy + 8], fill=mood_rgb)
        d.text((SIDE_PAD + 26, cy - 18), mood, font=font(27), fill=MUTED)


def _draw_footer(d: ImageDraw.ImageDraw, mood_rgb):
    y = H - 190
    d.rectangle([SIDE_PAD, y, SIDE_PAD + 26, y + 26], fill=mood_rgb)
    d.text((SIDE_PAD + 42, y - 2), "拾 光 机", font=font(28), fill=FAINT)


def render_text_variants(screen: dict, out_dir: Path, idx: int,
                         date_label: str, mood: str, mood_rgb) -> list[Path]:
    """一屏文字 → K 张 PNG（第 1 行、前 2 行、…… 逐行多一版）。"""
    lines = screen["lines"]
    size = screen.get("size") or 56
    fnt = font(size)
    paths: list[Path] = []
    line_h = int(size * LINE_GAP)
    block_h = len(lines) * line_h
    # 整块垂直居中，再上移 5%，让视觉重心略高于几何中心（短视频的常规做法）
    start_y = int((H - block_h) / 2 - H * 0.05)

    for shown in range(1, len(lines) + 1):
        img, d = _base_canvas()
        _draw_header(d, date_label, mood, mood_rgb)
        # 心情色竖线，与首行对齐
        d.rectangle([SIDE_PAD, start_y + 8, SIDE_PAD + 4, start_y + line_h - 12], fill=mood_rgb)
        y = start_y
        for ln in lines[:shown]:
            d.text((SIDE_PAD + 28, y), ln, font=fnt, fill=INK)
            y += line_h
        _draw_footer(d, mood_rgb)
        p = out_dir / f"s{idx:02d}_{shown}.png"
        img.save(p, "PNG")
        paths.append(p)
    return paths


# ---------------------------------------------------------------- ffmpeg
def ffmpeg_exe() -> str:
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        exe = shutil.which("ffmpeg")
        if not exe:
            raise RuntimeError("找不到 ffmpeg（imageio-ffmpeg 未安装且系统无 ffmpeg）")
        return exe


def _run(args: list[str]):
    proc = subprocess.run(args, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if proc.returncode != 0:
        tail = (proc.stderr or "")[-1200:]
        raise RuntimeError(f"ffmpeg 失败（退出码 {proc.returncode}）：{tail}")
    return proc


def _photo_clip(src: Path, dur: float, out: Path):
    """照片屏：cover 裁成 9:16，再做 1.0→1.05 的缓慢推拉。"""
    frames = max(1, int(round(dur * FPS)))
    vf = (
        f"scale={W}:{H}:force_original_aspect_ratio=increase,"
        f"crop={W}:{H},"
        f"zoompan=z='min(1.0+0.05*on/{frames},1.05)':"
        f"x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s={W}x{H}:fps={FPS},"
        f"format=yuv420p"
    )
    _run([ffmpeg_exe(), "-y", "-loop", "1", "-i", str(src),
          "-t", f"{dur:.3f}", "-vf", vf, "-r", str(FPS),
          "-c:v", "libx264", "-preset", "medium", "-crf", "20", str(out)])


def _text_clip(variants: list[Path], dur: float, out: Path):
    """文字屏：把逐行出现的几张 PNG 按时间轴硬切，各帧停留时长按行均分。"""
    n = len(variants)
    per = dur / n
    lst = out.with_suffix(".txt")
    lines = []
    for p in variants:
        lines.append(f"file '{p.as_posix()}'")
        lines.append(f"duration {per:.4f}")
    lines.append(f"file '{variants[-1].as_posix()}'")   # concat 需要最后重复一次
    lst.write_text("\n".join(lines), encoding="utf-8")

    vf = f"scale={W}:{H},format=yuv420p"
    _run([ffmpeg_exe(), "-y", "-f", "concat", "-safe", "0", "-i", str(lst),
          "-vf", vf, "-r", str(FPS), "-fps_mode", "cfr",
          "-c:v", "libx264", "-preset", "medium", "-crf", "20", str(out)])
    lst.unlink(missing_ok=True)


def _concat_xfade(clips: list[tuple[Path, float]], out: Path, fade: float = 0.35,
                  crf: int = 20, preset: str = "medium"):
    """用 xfade 把所有片段淡接起来（比硬切自然，且不会每屏黑一下）。"""
    if len(clips) == 1:
        shutil.copy(clips[0][0], out)
        return

    args = [ffmpeg_exe(), "-y"]
    for p, _ in clips:
        args += ["-i", str(p)]

    parts = []
    prev = "[0:v]"
    offset = 0.0
    for i in range(1, len(clips)):
        dur_prev = clips[i - 1][1]
        offset += dur_prev - fade
        label = f"[v{i}]"
        parts.append(
            f"{prev}[{i}:v]xfade=transition=fade:duration={fade}:offset={max(0.0, offset):.4f}{label}"
        )
        prev = label

    filter_complex = ";".join(parts)
    total = sum(d for _, d in clips) - fade * (len(clips) - 1)
    _run(args + ["-filter_complex", filter_complex, "-map", prev,
                 "-t", f"{total:.3f}", "-r", str(FPS),
                 "-c:v", "libx264", "-preset", preset, "-crf", str(crf),
                 "-pix_fmt", "yuv420p", str(out)])


# ---------------------------------------------------------------- 成片拼装
# 「动起来」的新链路：每段是万相生成的一段 5 秒片子（漫画段 / 照片段），
# 这里负责把它们统一规格、套上边框与字幕、淡接成**一条**成片，再混入 BGM。
#
# 为什么边框和字幕在本地画、而不是写进 prompt：
#   ① 生成模型画中文必糊，字幕只能后期叠；
#   ② 边框是「漫画感」的主要来源，交给模型等于每段画得都不一样，接起来就散了；
#   ③ 本地画 = 零成本、可复现、改文案不用重新生成视频。

FRAME_INSET = 34          # 漫画格外框离画面边缘
FRAME_W = 9               # 外框线宽
PAPER_MARGIN = 58         # 相纸白边（左右/上）
PAPER_BOTTOM = 208        # 相纸下沿留白（写字的地方）


def _rgba(c: tuple[int, int, int], a: int = 255) -> tuple[int, int, int, int]:
    return (c[0], c[1], c[2], a)


def _caption_bubble(d: ImageDraw.ImageDraw, text: str, top: int,
                    ink: tuple[int, int, int]) -> None:
    """底部对白框：白底 + 墨线 + 左下小尖角，字幕折行后不会顶出画外。"""
    text = (text or "").strip()
    if not text:
        return
    fnt = font(42)
    lines = wrap_text(text, fnt, W - 2 * 150)[:3]
    if not lines:
        return
    line_h = 62
    tw = max(fnt.getlength(ln) for ln in lines)
    bw = int(min(W - 120, max(260, tw + 72)))
    bh = line_h * len(lines) + 44
    x0 = (W - bw) // 2
    y0 = top
    d.rounded_rectangle([x0, y0, x0 + bw, y0 + bh], radius=18,
                        fill=(255, 253, 246, 235), outline=_rgba(ink), width=4)
    # 小尖角：让对白框像从画面里"说"出来的
    ax = x0 + 46
    d.polygon([(ax, y0 + bh - 2), (ax + 26, y0 + bh - 2), (ax + 10, y0 + bh + 22)],
              fill=(255, 253, 246, 235), outline=_rgba(ink))
    d.line([(ax, y0 + bh - 2), (ax + 26, y0 + bh - 2)], fill=(255, 253, 246, 235), width=5)
    y = y0 + 22
    for ln in lines:
        d.text(((W - fnt.getlength(ln)) / 2, y), ln, font=fnt, fill=_rgba(ink))
        y += line_h


def comic_overlay(caption: str, no_label: str, mood_rgb, out: Path) -> Path:
    """漫画格：外框 + 内衬细线 + 左上序号 + 底部对白框。透明底，叠在视频上。"""
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    box = [FRAME_INSET, FRAME_INSET, W - FRAME_INSET, H - FRAME_INSET]
    d.rounded_rectangle(box, radius=26, outline=_rgba(INK), width=FRAME_W)
    inner = [FRAME_INSET + 16, FRAME_INSET + 16, W - FRAME_INSET - 16, H - FRAME_INSET - 16]
    d.rounded_rectangle(inner, radius=16, outline=(255, 255, 255, 96), width=2)

    # 左上序号牌：漫画分格的习惯，读者一眼知道这是第几格
    if no_label:
        fnt = font(34)
        tw = fnt.getlength(no_label)
        pad = 16
        bx = FRAME_INSET + 30
        by = FRAME_INSET + 30
        d.rounded_rectangle([bx, by, bx + tw + pad * 2, by + 54], radius=10, fill=_rgba(INK))
        d.text((bx + pad, by + 8), no_label, font=fnt, fill=(250, 243, 231, 255))

    # 心情色小点：跟幻灯片模式一脉相承的视觉线索，放在右上角，别在画面里挡东西
    d.ellipse([W - FRAME_INSET - 62, FRAME_INSET + 36,
               W - FRAME_INSET - 44, FRAME_INSET + 54], fill=_rgba(mood_rgb))

    _caption_bubble(d, caption, H - FRAME_INSET - 236, INK)

    fnt = font(26)
    d.text((FRAME_INSET + 56, H - FRAME_INSET - 62), "拾 光 机", font=fnt,
           fill=(120, 110, 96, 190))
    img.save(out, "PNG")
    return out


def photo_overlay(caption: str, out: Path) -> Path:
    """相纸：四周白边 + 内沿细线 + 下沿写字。照片本身一格不动（保真优先）。"""
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    paper = (255, 252, 244, 255)
    inner = [PAPER_MARGIN, PAPER_MARGIN, W - PAPER_MARGIN, H - PAPER_BOTTOM]

    d.rectangle([0, 0, W, PAPER_MARGIN], fill=paper)
    d.rectangle([0, H - PAPER_BOTTOM, W, H], fill=paper)
    d.rectangle([0, 0, PAPER_MARGIN, H], fill=paper)
    d.rectangle([W - PAPER_MARGIN, 0, W, H], fill=paper)
    d.rectangle(inner, outline=(214, 205, 188, 255), width=2)

    text = (caption or "").strip()
    if text:
        fnt = font(36)
        lines = wrap_text(text, fnt, W - 2 * (PAPER_MARGIN + 24))[:2]
        y = H - PAPER_BOTTOM + 52
        for ln in lines:
            d.text(((W - fnt.getlength(ln)) / 2, y), ln, font=fnt, fill=_rgba(MUTED))
            y += 54

    fnt = font(24)
    d.text((PAPER_MARGIN + 4, H - 52), "拾 光 机", font=fnt, fill=_rgba(FAINT))
    img.save(out, "PNG")
    return out


def probe_duration(path: Path) -> float:
    """读时长。imageio-ffmpeg 只带 ffmpeg 不带 ffprobe，只能从 -i 的输出里抠。"""
    proc = subprocess.run([ffmpeg_exe(), "-i", str(path)],
                          capture_output=True, text=True,
                          encoding="utf-8", errors="replace")
    m = re.search(r"Duration:\s*(\d+):(\d+):(\d+\.?\d*)", proc.stderr or "")
    if not m:
        return 0.0
    h, mi, s = m.groups()
    return int(h) * 3600 + int(mi) * 60 + float(s)


def _normalize_clip(src: Path, out: Path, dur: float) -> None:
    """统一到 1080x1920 / 30fps / 无音轨。生成模型给的分辨率与帧率都不一定听话。

    中间文件用 crf16 + veryfast：后面还要叠边框、再拼一遍，中间这一道不能有损，
    但也不需要慢慢压 —— 交付码率由最后一道决定。
    """
    vf = (f"scale={W}:{H}:force_original_aspect_ratio=increase,"
          f"crop={W}:{H},setsar=1,fps={FPS},format=yuv420p")
    _run([ffmpeg_exe(), "-y", "-i", str(src), "-t", f"{dur:.3f}", "-an",
          "-vf", vf, "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", str(out)])


def _bake_overlay(norm: Path, overlay: Path, out: Path, dur: float) -> None:
    """把透明 PNG 叠到画面上。字幕与边框是静态的 —— 一个 5 秒镜头里它们本来也不该动。"""
    _run([ffmpeg_exe(), "-y", "-i", str(norm), "-loop", "1", "-i", str(overlay),
          "-filter_complex", "[0:v][1:v]overlay=0:0:format=auto,format=yuv420p",
          "-t", f"{dur:.3f}", "-r", str(FPS), "-an",
          "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", str(out)])


def _mux_bgm(silent: Path, bgm: Path, out: Path, total: float) -> None:
    """混入 BGM：首尾各淡一下，音量压到 -11dB 左右，别抢画面。"""
    fade_out = max(0.0, total - 1.4)
    af = f"afade=t=in:st=0:d=1.0,afade=t=out:st={fade_out:.3f}:d=1.4,volume=0.52"
    _run([ffmpeg_exe(), "-y", "-i", str(silent), "-stream_loop", "-1", "-i", str(bgm),
          "-filter_complex", f"[1:a]{af}[a]",
          "-map", "0:v", "-map", "[a]", "-shortest",
          "-c:v", "copy", "-c:a", "aac", "-b:a", "128k", "-ac", "2",
          "-movflags", "+faststart", str(out)])


def compose_episode(clips: list[dict], out_path: str | Path,
                    mood: str = "", date_label: str = "",
                    bgm_path: str | Path | None = None,
                    media_root: str | Path | None = None,
                    fade: float = 0.30) -> dict:
    """
    把逐段生成的片子拼成一条成片。

    clips: [{"src": "/media/x.mp4", "kind": "comic"|"photo",
             "caption": "这一格的字幕", "no": "01", "dur": 5.0}]
            src 支持 /media/... 相对地址（配 media_root）或绝对路径。
    返回  {ok, path, duration, segments, size_mb, bgm}
    """
    out_path = Path(out_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    mood_rgb = _hex(MOOD_COLORS.get(mood, "#9ECB8B"))

    if not clips:
        raise ValueError("没有可拼接的片段")

    work = Path(tempfile.mkdtemp(prefix="sgj_compose_"))
    try:
        baked: list[tuple[Path, float]] = []
        for i, c in enumerate(clips):
            src = Path(str(c.get("src") or ""))
            if not src.is_absolute():
                base = Path(media_root) if media_root else Path.cwd()
                src = base / str(c.get("src")).lstrip("/")
            if not src.is_file():
                raise FileNotFoundError(f"第 {i + 1} 段找不到片子：{src}")
            dur = float(c.get("dur") or 0) or probe_duration(src)
            if dur <= 0:
                continue

            norm = work / f"n{i:02d}.mp4"
            _normalize_clip(src, norm, dur)

            ov_png = work / f"o{i:02d}.png"
            if c.get("kind") == "photo":
                photo_overlay(c.get("caption") or "", ov_png)
            else:
                comic_overlay(c.get("caption") or "",
                              str(c.get("no") or f"{i + 1:02d}"), mood_rgb, ov_png)

            baked_p = work / f"b{i:02d}.mp4"
            _bake_overlay(norm, ov_png, baked_p, dur)
            baked.append((baked_p, dur))

        if not baked:
            raise ValueError("所有片段都不可用")

        silent = work / "silent.mp4"
        _concat_xfade(baked, silent, fade, crf=22, preset="medium")
        total = sum(d for _, d in baked) - fade * (len(baked) - 1)

        used_bgm = False
        if bgm_path:
            bp = Path(bgm_path)
            if bp.is_file():
                _mux_bgm(silent, bp, out_path, total)
                used_bgm = True
        if not used_bgm:
            shutil.copy(silent, out_path)

        return {
            "ok": True,
            "path": str(out_path),
            "duration": round(total, 2),
            "segments": len(baked),
            "size_mb": round(out_path.stat().st_size / 1024 / 1024, 2),
            "bgm": used_bgm,
        }
    finally:
        shutil.rmtree(work, ignore_errors=True)


# ---------------------------------------------------------------- 主入口
def render_slides(blocks: list[dict], out_path: str | Path,
                  date_label: str = "", mood: str = "",
                  media_root: str | Path | None = None,
                  photo_sec: float = 3.0) -> dict:
    """
    blocks     有序块序列：[{'type':'text','value':...}, {'type':'img','src':'/media/uploads/x.jpg'}]
    out_path   输出 mp4 路径
    media_root 用于解析 /media/... 相对路径（指向 shiguangji-app 目录）
    """
    out_path = Path(out_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    mood_rgb = _hex(MOOD_COLORS.get(mood, "#9ECB8B"))

    screens = _spans(blocks)
    if not screens:
        raise ValueError("没有任何可渲染的内容（日记和照片都是空的）")

    work = Path(tempfile.mkdtemp(prefix="sgj_render_"))
    try:
        clips: list[tuple[Path, float]] = []
        for i, s in enumerate(screens):
            if s["type"] == "photo":
                src = Path(s["src"])
                if not src.is_absolute():
                    base = Path(media_root) if media_root else Path.cwd()
                    # /media/uploads/x.jpg → <app>/media/uploads/x.jpg
                    src = base / str(s["src"]).lstrip("/")
                if not src.exists():
                    continue          # 源图丢了就跳过这一屏，不中断整片
                clip = work / f"c{i:02d}.mp4"
                _photo_clip(src, photo_sec, clip)
                clips.append((clip, photo_sec))
            else:
                variants = render_text_variants(s, work, i, date_label, mood, mood_rgb)
                dur = max(3.0, min(6.0, len(s["lines"]) * 1.2))
                clip = work / f"c{i:02d}.mp4"
                _text_clip(variants, dur, clip)
                clips.append((clip, dur))

        if not clips:
            raise ValueError("没有可用的照片，也没有文字")

        _concat_xfade(clips, out_path)

        total = sum(d for _, d in clips) - 0.35 * (len(clips) - 1)
        return {
            "ok": True,
            "path": str(out_path),
            "duration": round(total, 2),
            "screens": len(clips),
            "size_mb": round(out_path.stat().st_size / 1024 / 1024, 2),
        }
    finally:
        shutil.rmtree(work, ignore_errors=True)
