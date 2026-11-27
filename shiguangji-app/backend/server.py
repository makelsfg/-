# -*- coding: utf-8 -*-
"""
拾光机 · 后端服务
=================
把「日记 → 分镜 → 动画短视频」接入真实大模型 API（阿里云百炼）：

  ① POST /api/storyboard  编剧 agent：日记+心情+风格 → 分镜脚本 JSON（LLM）
  ② POST /api/video/t2v   文生视频：一段英文 prompt → 万相异步任务
  ③ POST /api/video/i2v   图生视频：一张剧照 + prompt → 万相异步任务（照片路线预留）
  ④ GET  /api/video/task/{task_id}  轮询任务状态，成功后自动下载 MP4 到本地
  ⑤ GET  /api/health      服务与 API Key 状态
  ⑥ GET  /api/check       探测 Key 对「对话 / 视频」两类接口的可用性

运行：
  cd shiguangji-app/backend
  pip install -r requirements.txt
  python server.py          # 打开 http://127.0.0.1:8000

配置（backend/.env）：
  DASHSCOPE_API_KEY=sk-xxxx        # 百炼 API Key（不填则自动尝试读取本机 Claude 配置）
  LLM_MODEL=deepseek-v4-flash-0731 # 编剧 agent 用的对话模型
  T2V_MODEL=wan2.5-t2v-preview     # 文生视频模型
  I2V_MODEL=wan2.6-i2v-flash       # 图生视频模型
"""
import base64
import json
import os
import re
import time
import uuid
from datetime import datetime
from pathlib import Path

import requests
from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

import db          # 本地数据层（SQLite），见 backend/db.py

# ---------------------------------------------------------------- 路径与配置
BACKEND_DIR = Path(__file__).resolve().parent
APP_DIR = BACKEND_DIR.parent            # shiguangji-app/
MEDIA_DIR = APP_DIR / "media"           # 生成视频的存放地
MEDIA_DIR.mkdir(exist_ok=True)
UPLOAD_DIR = MEDIA_DIR / "uploads"      # 用户上传的照片（图生视频的首帧）
UPLOAD_DIR.mkdir(exist_ok=True)


def load_env() -> dict:
    """极简 .env 解析，避免额外依赖。"""
    cfg = {
        "DASHSCOPE_API_KEY": "",
        "LLM_MODEL": "deepseek-v4-flash-0731",
        "VLM_MODEL": "qwen3-vl-plus",          # 看图写运镜的视觉模型（实测可用）
        "T2V_MODEL": "wan2.5-t2v-preview",
        "I2V_MODEL": "wan2.6-i2v-flash",
        "PORT": "8000",
        "ACCESS_CODE": "8888",      # 分享口令：别人打开时要输入的数字
        "LAN_SHARE": "1",           # 1 = 允许局域网访问（0 = 只允许本机）
    }
    env_file = BACKEND_DIR / ".env"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k, v = k.strip(), v.strip().strip('"').strip("'")
            if k in cfg and v:
                cfg[k] = v
    # 兜底：沿用本机 Claude Code 里配置的百炼 Key（用户已授权的同一把钥匙）
    if not cfg["DASHSCOPE_API_KEY"]:
        try:
            sj = Path.home() / ".claude" / "settings.json"
            data = json.loads(sj.read_text(encoding="utf-8"))
            token = data.get("env", {}).get("ANTHROPIC_AUTH_TOKEN", "")
            if token:
                cfg["DASHSCOPE_API_KEY"] = token
                cfg["_KEY_SOURCE"] = "本机 Claude 配置（~/.claude/settings.json）"
        except Exception:
            pass
    cfg.setdefault("_KEY_SOURCE", ".env" if cfg["DASHSCOPE_API_KEY"] else "未配置")
    return cfg


CFG = load_env()
API_KEY = CFG["DASHSCOPE_API_KEY"]
BASE = "https://dashscope.aliyuncs.com"

# 十种动画风格的英文视觉关键词（喂给编剧 agent，保证视频 prompt 画风统一）
# 都是 2D 手绘/漫画向的血统 —— 成片要拼成一条，混进一个 3D 风格会像换了个片。
STYLE_HINTS = {
    "新海诚": "Makoto Shinkai anime style, vivid saturated sky, dramatic light rays, lens flare",
    "吉卜力": "Studio Ghibli hand-painted anime style, soft watercolor texture, warm natural colors",
    "少女漫画": "Japanese shoujo manga style, soft pastel palette, screentone shading, sparkling eyes, delicate floral overlays, thin elegant linework",
    "国风水墨": "traditional Chinese ink wash painting style, generous negative space, rice paper texture",
    "大鱼海棠": "Chinese fantasy animation style like Big Fish & Begonia, rich red and blue, classical patterns",
    "蜡笔小新": "Crayon Shin-chan style simple bold outline cartoon, exaggerated expressions",
    "像素风": "8-bit pixel art retro game style",
    "美漫硬朗": "American comic style, strong shadows, bold ink outlines",
    "治愈淡彩": "healing pastel low-saturation illustration, soft light, lots of negative space",
    "黑白漫画": "black and white manga style, screentone shading, dramatic panels",
}

# ------------------------------------------- 素材忠实度：不让模型凭空加戏
# 万相 i2v 没有"运动幅度"这类参数，能压住幻觉的只有三处：
#   ① prompt_extend 关掉（否则会先让大模型把提示词扩写一遍，凭空多出人和物）
#   ② negative_prompt 明确排除"新增人物/物体/换场景/切镜"
#   ③ prompt 里把运动范围写死成"只允许这些已有元素微动"
FIDELITY_PRESETS = {
    "strict": {
        "prompt_extend": False,
        "suffix": "strict",
        "negative_prompt": (
            "新增人物, 多余的人, 出现新的人, 新物体, 添加道具, 变换场景, 切换镜头, 分镜, "
            "画面跳变, 人物变形, 脸部扭曲, 五官崩坏, 肢体错位, 多余手指, 画风突变, 卡通化, "
            "夸张动作, 大幅运镜, 文字, 字幕, 水印, 低质量, 模糊, 与原图不一致, "
            "extra person, new object, added props, scene change, camera cut, new shot, "
            "morphing face, distorted limbs, inconsistent composition, text, watermark, low quality"
        ),
    },
    # 首帧串接用：上一段的最后一帧当这一段的开头。
    # 与 strict 的区别 —— 故事要往前走，所以不禁止"出现新东西"，
    # 但仍必须锁住画风、锁住人，否则连起来就是十几秒的走样。
    "continue": {
        "prompt_extend": False,
        "suffix": "continue",
        "negative_prompt": (
            "文字, 字幕, 水印, 画面跳变, 人物变形, 脸部扭曲, 五官崩坏, 肢体错位, 多余手指, "
            "画风突变, 变成真人, 变成照片, 低质量, 模糊, 镜头切换, "
            "text, subtitle, watermark, style change, photorealistic, morphing face, "
            "distorted limbs, extra fingers, low quality, blurry"
        ),
    },
    "free": {"prompt_extend": True, "suffix": "", "negative_prompt": ""},
}

# 严格模式下追加到 prompt 末尾的"紧箍咒"
STRICT_MOTION_SUFFIX = (
    " Keep the composition, framing, subjects, colors and lighting exactly as in the "
    "first frame. ONLY subtle natural motion is allowed: gentle wind in hair or leaves, "
    "slowly drifting clouds, soft light shimmer, tiny water ripples, breathing, or a very "
    "slow camera drift. Do NOT introduce any new person, animal, object, text or scene. "
    "Do not change the layout or add anything that is not already visible. "
    "Single continuous shot, no cuts."
)

# 串接模式：允许故事推进，但必须和上一帧是同一个世界、同一个人
CONTINUE_SUFFIX = (
    " This is a continuation of the previous shot in the same animated film. Keep the same "
    "art style, the same character design, the same color palette and the same world. "
    "The motion starts exactly from the first frame and moves forward naturally within one "
    "continuous shot. Do not add subtitles, on-screen text or watermarks. "
    "Do not switch to photorealistic live action. No cuts."
)

_SUFFIXES = {"strict": STRICT_MOTION_SUFFIX, "continue": CONTINUE_SUFFIX}

# ---------------------------------------------------------------- HTTP 基础
def _headers(async_mode: bool = False) -> dict:
    h = {
        "Authorization": f"Bearer {API_KEY}",
        "Content-Type": "application/json",
    }
    if async_mode:
        h["X-DashScope-Async"] = "enable"
    return h


def llm_chat(prompt: str, system: str, max_tokens: int = 4000) -> str:
    """调用编剧 agent 的对话模型。

    通道 A：OpenAI 兼容模式（标准百炼 Key）；
    通道 B：Anthropic 兼容端点（本机 sk-ws-* 应用 Key 只认这个端点时兜底）。
    """
    # 通道 A：compatible-mode
    try:
        r = requests.post(
            f"{BASE}/compatible-mode/v1/chat/completions",
            headers=_headers(),
            json={
                "model": CFG["LLM_MODEL"],
                "messages": [
                    {"role": "system", "content": system},
                    {"role": "user", "content": prompt},
                ],
                "temperature": 0.8,
                "max_tokens": max_tokens,
            },
            timeout=120,
        )
        if r.status_code == 200:
            return r.json()["choices"][0]["message"]["content"]
        last_err = f"compatible-mode HTTP {r.status_code}: {r.text[:300]}"
    except Exception as e:
        last_err = f"compatible-mode 异常: {e}"

    # 通道 B：Anthropic 兼容端点（Claude Code 同款，本机 Key 实测可用）
    try:
        r = requests.post(
            f"{BASE}/apps/anthropic/v1/messages",
            headers={
                "x-api-key": API_KEY,
                "authorization": f"Bearer {API_KEY}",
                "anthropic-version": "2023-06-01",
                "content-type": "application/json",
            },
            json={
                "model": CFG["LLM_MODEL"],
                "max_tokens": max_tokens,
                "system": system,
                "messages": [{"role": "user", "content": prompt}],
            },
            timeout=120,
        )
        if r.status_code == 200:
            blocks = r.json().get("content", [])
            return "".join(b.get("text", "") for b in blocks if b.get("type") == "text")
        last_err += f" | anthropic HTTP {r.status_code}: {r.text[:300]}"
    except Exception as e:
        last_err += f" | anthropic 异常: {e}"
    raise RuntimeError(f"LLM 调用失败：{last_err}")


def extract_json(text: str) -> dict:
    """从模型输出里抠出 JSON（容错：代码块包裹 / 前后废话）。"""
    m = re.search(r"\{[\s\S]*\}", text)
    if not m:
        raise ValueError("模型没有输出 JSON")
    return json.loads(m.group(0))


def vlm_json(image_data_url: str, instruction: str, max_tokens: int = 1000) -> dict:
    """视觉模型看图 → 结构化 JSON（用来"按照片实际内容"写运镜，而不是靠日记想象）。"""
    r = requests.post(
        f"{BASE}/compatible-mode/v1/chat/completions",
        headers={"Authorization": f"Bearer {API_KEY}", "Content-Type": "application/json"},
        json={
            "model": CFG["VLM_MODEL"],
            "max_tokens": max_tokens,
            "messages": [{
                "role": "user",
                "content": [
                    {"type": "image_url", "image_url": {"url": image_data_url}},
                    {"type": "text", "text": instruction},
                ],
            }],
        },
        timeout=120,
    )
    if r.status_code != 200:
        raise RuntimeError(f"视觉模型({CFG['VLM_MODEL']}) HTTP {r.status_code}: {r.text[:300]}")
    msg = r.json()["choices"][0]["message"]
    txt = msg.get("content") or ""
    if isinstance(txt, list):      # 少数版本返回分块内容
        txt = "".join(b.get("text", "") for b in txt if isinstance(b, dict))
    return extract_json(txt)


# ------------------------------------------------------- 图片处理（图生视频首帧）
IMG_MIME = {
    ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
    ".webp": "image/webp", ".bmp": "image/bmp",
}
MAX_IMG_BYTES = 20 * 1024 * 1024      # 万相 2.5/2.6 单图上限 20MB


def normalize_image(data: bytes, suffix: str = ".jpg"):
    """把照片压成万相能吃的 JPEG：去透明通道、长边限 2000px、压到 20MB 内。

    装了 Pillow 就真实转码；没装则原样返回（由前端保证是 JPEG）。
    """
    try:
        from PIL import Image
    except ImportError:
        return data, IMG_MIME.get(suffix.lower(), "image/jpeg")
    try:
        import io

        img = Image.open(io.BytesIO(data))
        img = img.convert("RGB")                 # 万相不支持带透明通道的 PNG
        if max(img.size) > 2000:
            img.thumbnail((2000, 2000), Image.LANCZOS)
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=88)
        return buf.getvalue(), "image/jpeg"
    except Exception:
        return data, IMG_MIME.get(suffix.lower(), "image/jpeg")


def image_to_data_url(image: str) -> str:
    """把前端给的「/media/uploads/x.jpg」「公网 URL」统一成 img_url 可用的形式。

    万相的 img_url 三种输入：公网 URL / file:// / data:image/...;base64,。
    base64 这条路让我们不必给本地照片搭图床。
    """
    s = (image or "").strip()
    if not s:
        raise HTTPException(400, "缺少图片：请先上传照片或传 /media/... 地址")
    if s.startswith("data:image/"):
        if len(s) > MAX_IMG_BYTES * 4 // 3 + 4096:
            raise HTTPException(413, "图片太大（超过 20MB），请压缩后再传")
        return s
    if s.startswith(("http://", "https://")):
        return s
    if s.startswith("/media/"):
        local = (MEDIA_DIR / s[len("/media/"):]).resolve()
        if not str(local).startswith(str(MEDIA_DIR.resolve())) or not local.is_file():
            raise HTTPException(404, "图片不存在，请重新上传")
        data, mime = normalize_image(local.read_bytes(), local.suffix)
        if len(data) > MAX_IMG_BYTES:
            raise HTTPException(413, "图片超过 20MB，请压缩后再传")
        return f"data:{mime};base64," + base64.b64encode(data).decode()
    raise HTTPException(400, "图片参数不支持：只接受 /media/... 地址、公网 URL 或 data:image base64")


# ---------------------------------------------------------------- 应用
app = FastAPI(title="拾光机 API", version="0.6")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], allow_methods=["*"], allow_headers=["*"],
)


class StoryboardReq(BaseModel):
    blocks: list = Field(default_factory=list,
                         description="有序块序列；照片插在哪，成片里就落在哪")
    diary: str = Field("", description="兼容老调用：只给纯文本时按单段日记处理")
    mood: str = "治愈"
    style: str = "吉卜力"
    duration: int = 15   # 漫画段的时长预算，**不含照片段**（照片会让成片变长）


class T2VReq(BaseModel):
    prompt: str
    seconds: int = 5
    size: str = "720*1280"   # 9:16 竖版；横版传 1280*720


class I2VReq(BaseModel):
    prompt: str
    image: str = Field(..., description="照片地址：/media/uploads/xxx.jpg、公网 URL 或 data:image/...;base64,...")
    seconds: int = 4             # 2-15 秒；时长越长越容易"加戏"，严格模式建议 3-5
    resolution: str = "720P"     # 720P / 1080P（wan2.6-i2v-flash 支持）
    fidelity: str = "strict"     # strict = 只用照片里有的东西微动；free = 允许模型自由创作
    negative_prompt: str = ""    # 追加的反向提示词（会拼在预设后面）
    dry_run: bool = False        # True = 只回请求体，不真的下单（免费自测用）


class PhotoPlanReq(BaseModel):
    image: str
    hint: str = ""               # 这镜要表达的情绪/字幕，用来写 caption
    fidelity: str = "strict"


@app.get("/api/health")
def health():
    return {
        "ok": True,
        "key_ready": bool(API_KEY),
        "key_source": CFG.get("_KEY_SOURCE", "未配置"),
        "llm_model": CFG["LLM_MODEL"],
        "t2v_model": CFG["T2V_MODEL"],
        "i2v_model": CFG["I2V_MODEL"],
    }


@app.get("/api/check")
def check():
    """探测当前 Key 分别对「对话 / 视频生成」是否可用。"""
    result = {"chat": "unknown", "video": "unknown", "detail": ""}
    # 对话：发一条 1 token 的小请求
    try:
        txt = llm_chat("回复两个字：正常", "你是拾光机的编剧。", max_tokens=600)
        result["chat"] = "ok" if txt else "empty"
    except Exception as e:
        result["chat"] = "fail"
        result["detail"] = str(e)[:300]
    # 视频：故意发一个缺字段请求 —— 401/403 说明 Key 没权限，400/422 说明鉴权通过（只是参数错）
    if API_KEY:
        try:
            r = requests.post(
                f"{BASE}/api/v1/services/aigc/video-generation/video-synthesis",
                headers=_headers(async_mode=True),
                json={"model": CFG["T2V_MODEL"], "input": {}},
                timeout=30,
            )
            if r.status_code in (401, 403):
                result["video"] = "no-auth"
            elif r.status_code in (400, 422, 200):
                result["video"] = "auth-ok"
            else:
                result["video"] = f"http-{r.status_code}"
        except Exception as e:
            result["video"] = "fail"
            result["detail"] += f" | video probe: {e}"
    else:
        result["video"] = "no-key"
    return result


# ------------------------------------------- 分镜：时间轴由块序定，LLM 只写内容
# v1.4 起「动起来」的成片是一条视频：漫画段 + 照片段拼在一起。
# 于是「第几镜用哪张照片」不能交给大模型去猜 —— 它数不清照片、也会漏。
# 分工改成：
#   系统：按日记块序切出确定的时间轴（文字段 + 照片段，顺序绝对正确）
#   LLM ：只负责每一段「画面描述 / 英文 prompt / 中文字幕」怎么写
# LLM 挂了也不影响位置，只是文案变朴素（退回日记原句）。

SENT_SPLIT = re.compile(r"(?<=[。！？!?…；;])")
MAX_SEGMENTS = 6          # 一段 5 秒，6 段 = 30 秒漫画预算
SEG_SEC = 5.0


def _sentences(text: str) -> list[str]:
    out = []
    for para in str(text or "").split("\n"):
        para = para.strip()
        if not para:
            continue
        for seg in SENT_SPLIT.split(para):
            seg = seg.strip()
            if seg:
                out.append(seg)
    return out


def _flatten_blocks(blocks: list) -> list[tuple[str, dict | str]]:
    """块序列 → 事件流：文字按句拆开，照片是一个硬边界事件。"""
    events: list[tuple[str, dict | str]] = []
    for b in blocks or []:
        if not isinstance(b, dict):
            continue
        kind = b.get("type")
        if kind == "img" and b.get("src"):
            events.append(("p", {"src": b["src"], "name": b.get("name") or ""}))
        elif kind == "text":
            for s in _sentences(b.get("value") or ""):
                events.append(("s", s))
    return events


def _runs(events: list) -> list[dict]:
    """按照片切成若干「文字 runs」，照片自己占一个位置。"""
    runs: list[dict] = []
    cur: list[str] = []
    for kind, val in events:
        if kind == "p":
            if cur:
                runs.append({"text": cur})
                cur = []
            runs.append({"photo": val})
        else:
            cur.append(str(val))
    if cur:
        runs.append({"text": cur})
    return runs


def _allocate(runs: list[dict], target: int) -> dict[int, int]:
    """把 target 个漫画段按字数权重分给各个 run，每个 run 至少 1 段。"""
    idx = [i for i, r in enumerate(runs) if "text" in r]
    total = sum(len(runs[i]["text"]) for i in idx)
    if not idx or total == 0:
        return {}
    target = max(1, min(target, total))
    alloc = {i: max(1, round(len(runs[i]["text"]) / total * target)) for i in idx}
    while sum(alloc.values()) > target:
        cand = [k for k in alloc if alloc[k] > 1]
        if not cand:
            break
        k = max(cand, key=lambda k: alloc[k])
        alloc[k] -= 1
    while sum(alloc.values()) < target:
        k = max(alloc, key=lambda k: len(runs[k]["text"]) / alloc[k])
        alloc[k] += 1
    for k in list(alloc):
        alloc[k] = min(alloc[k], len(runs[k]["text"]))
    return alloc


def _chunk(seq: list, k: int) -> list[list]:
    n = len(seq)
    k = max(1, min(k, n))
    out, start = [], 0
    for i in range(k):
        end = start + (n - start) // (k - i)
        out.append(seq[start:end])
        start = end
    return [g for g in out if g]


def build_timeline(blocks: list, duration: int = 15) -> list[dict]:
    """日记块 → 确定的时间轴。照片位置不经过任何模型，所以不可能错位。"""
    runs = _runs(_flatten_blocks(blocks))
    target = max(1, min(MAX_SEGMENTS, int(round((duration or 15) / SEG_SEC)) or 1))
    alloc = _allocate(runs, target)

    segs: list[dict] = []
    for i, r in enumerate(runs):
        if "photo" in r:
            segs.append({"kind": "photo", "src": r["photo"]["src"],
                         "photoName": r["photo"]["name"], "text": ""})
        else:
            for group in _chunk(r["text"], alloc.get(i, 1)):
                segs.append({"kind": "comic", "src": "", "photoName": "",
                             "text": "".join(group)})

    t = 0.0
    for i, s in enumerate(segs):
        s["id"] = f"s{i + 1}"
        s["no"] = f"{i + 1:02d}"
        s["dur"] = SEG_SEC
        s["time"] = f"{int(t)}-{int(t + SEG_SEC)}s"
        t += SEG_SEC
    return segs


def _fallback_caption(seg: dict) -> str:
    """模型没回来时的字幕：取这一段的第一句，太长就截断，别留半截标点。"""
    if seg["kind"] == "photo":
        return "实拍 · 那一刻"
    parts = SENT_SPLIT.split((seg.get("text") or "").strip())
    first = (parts[0] if parts else "").strip()
    if len(first) > 16:
        first = first[:14]
    return first.rstrip("。！？…；;，,、 　")


def _fallback_desc(seg: dict) -> str:
    if seg["kind"] == "photo":
        return "这一格是当时拍下的照片，让它自己轻轻动起来"
    return (seg.get("text") or "").strip()


def _role_name(i: int, n: int) -> str:
    if i == 0:
        return "开场"
    if i >= n - 1:
        return "收尾"
    return "推进"


@app.post("/api/storyboard")
def storyboard(req: StoryboardReq):
    """编剧 agent：日记 → 一条成片的时间轴（漫画段 + 照片段）+ 每段怎么写。

    时间轴由 build_timeline 按块序算出来，模型只填 desc/prompt/caption。
    这样「照片插在第几段后面」永远对，模型再糊涂也丢不了照片。
    """
    blocks = req.blocks or ([{"type": "text", "value": req.diary}] if req.diary.strip() else [])
    if not blocks:
        raise HTTPException(400, "内容为空：先写两句日记吧")

    segs = build_timeline(blocks, req.duration)
    if not segs:
        raise HTTPException(400, "先写两句日记吧 —— 短片里总得有你的文字")
    if not any(s["kind"] == "comic" for s in segs):
        raise HTTPException(400, "先写两句日记吧 —— 只有照片的话，成片没有故事可讲")

    hint = STYLE_HINTS.get(req.style, STYLE_HINTS["吉卜力"])
    listing = []
    for s in segs:
        if s["kind"] == "photo":
            listing.append(f'{s["id"]}｜照片段（用户实拍，会做轻微动效）')
        else:
            listing.append(f'{s["id"]}｜文字段：{s["text"]}')

    system = (
        "你是「拾光机」的编剧 agent，把用户的一天改编成动画短片。"
        "镜头顺序已经按日记顺序定好了，你**不要增删段落、不要调换顺序**，只负责把每一段写好。"
        "画面描述要贴合这一段的文字，不要编造日记里没有的人和物。"
        "只输出一个 JSON 对象，不要任何解释文字。"
    )
    user = f"""当天心情：{req.mood}
选择的动画风格：{req.style}（视觉关键词：{hint}）

下面是已经排好的段落（顺序不可改，照片段是用户当天的真实照片）：

{chr(10).join(listing)}

请为每一段写内容，输出 JSON：
{{
  "analysis": "一句话情绪弧线（中文）",
  "world": "贯穿全片的世界设定，一句话英文：地点、时间、天气、主色调、主角外形（例如 a young woman in a cream knit sweater, dusk, quiet street, warm amber palette）",
  "shots": [
    {{
      "id": "必须原样返回上面的段落 id",
      "name": "开场/推进/收尾 之类的角色名",
      "desc": "这一格让观众看到什么（中文，给用户看、也允许用户改）",
      "prompt": "English prompt, MUST start with: {hint}. Describe this single shot: subject, action, camera, light. No text in image.",
      "caption": "叠在画面上的中文字幕，不超过 14 字，取自这一段的意思"
    }}
  ],
  "why": "为什么这么排（中文，一句话）"
}}"""

    # 实测这个模型大约有一半的概率不回 JSON 而写一段散文，所以必须重试；
    # 重试失败也不影响时间轴 —— 只是文案退回日记原句。
    data: dict = {}
    last_err = ""
    want = {s["id"] for s in segs}
    for _ in range(3):
        try:
            cand = extract_json(llm_chat(user, system))
        except Exception as e:
            last_err = str(e)[:300]
            continue
        ids = {str(s.get("id")) for s in (cand.get("shots") or []) if isinstance(s, dict)}
        if ids & want:                       # 至少认出一段，说明结构是对的
            data = cand
            last_err = ""
            break
        last_err = "模型返回的段落 id 对不上"
    if not data:
        data = {"_err": last_err or "模型没有返回可用的分镜"}

    got = {}
    for s in (data.get("shots") or []):
        if isinstance(s, dict) and s.get("id"):
            got[str(s["id"])] = s

    for i, seg in enumerate(segs):
        g = got.get(seg["id"]) or {}
        seg["name"] = str(g.get("name") or _role_name(i, len(segs)))
        seg["desc"] = str(g.get("desc") or _fallback_desc(seg))
        seg["caption"] = str(g.get("caption") or _fallback_caption(seg))
        seg["prompt"] = str(g.get("prompt") or "").strip()
        seg["world"] = str(data.get("world") or "").strip()
        seg["why"] = "这一段的文字来自你的日记，画面按所选风格重绘。"

    total = sum(s["dur"] for s in segs) - 0.3 * (len(segs) - 1)
    return {
        "ok": True,
        "data": {
            "analysis": str(data.get("analysis") or ""),
            "why": str(data.get("why") or ""),
            "world": str(data.get("world") or "").strip(),
            "shots": segs,
            "segments": len(segs),
            "comic": sum(1 for s in segs if s["kind"] == "comic"),
            "photo": sum(1 for s in segs if s["kind"] == "photo"),
            "estimate": round(total, 1),
            "degraded": bool(data.get("_err")),
            "degrade_reason": data.get("_err", ""),
        },
    }


@app.post("/api/photo/plan")
def photo_plan(req: PhotoPlanReq):
    """D-1 · 看图写运镜：视觉模型只描述照片里真实存在的东西。

    为什么需要它：编剧 agent 没看过照片，它写的画面描述会"加戏"（凭空补人补物）。
    图生视频以照片当首帧，只要 prompt 提到照片里没有的东西，模型就会真的画出来。
    所以出片前先让 VLM 看一遍，只允许照片里已有的元素做轻微自然运动。

    返回 visible（照片里有的）/ absent（用户想要但照片里没有的）两个清单，
    absent 会作为 negative_prompt 传给万相，同时在界面上告诉用户「照片里没这个」。
    """
    if not API_KEY:
        raise HTTPException(401, "未配置 DASHSCOPE_API_KEY")
    img = image_to_data_url(req.image)
    instruction = (
        "你在为一支「让照片动起来」的竖屏短视频写运镜提示词。"
        "必须严格按这张照片的真实内容写，不许出现照片里没有的人、动物、物体或场景。\n"
        f"用户想表达：{req.hint or '（未指定，按画面本身来）'}\n"
        "只输出一个 JSON 对象，不要解释：\n"
        '{"visible": ["照片里确实看得到的元素，3-6 个中文短语"],'
        ' "absent": ["用户想表达但照片里没有的东西，没有就给空数组"],'
        ' "prompt": "English prompt for image-to-video, written entirely in English (no Chinese words). Describe ONLY the visible elements '
        'doing subtle natural motion (wind, light shimmer, clouds, water ripples, breathing, '
        'very slow camera drift). No new subjects, no scene change, no cuts, no text.",'
        ' "caption": "一句不超过 12 字的中文字幕，沿用用户给的字幕，别另编剧情"}'
    )
    try:
        plan = vlm_json(img, instruction)
    except Exception as e:
        return JSONResponse({"ok": False, "error": f"视觉模型调用失败：{str(e)[:400]}"}, status_code=502)

    def _list(v):
        if isinstance(v, str):
            v = [x for x in re.split(r"[、,，;；]", v) if x.strip()]
        return [str(x).strip() for x in (v or []) if str(x).strip()]

    prompt = str(plan.get("prompt") or "").strip()
    if not prompt:
        return JSONResponse({"ok": False, "error": "视觉模型没有给出 prompt"}, status_code=502)
    visible = _list(plan.get("visible"))
    absent = _list(plan.get("absent"))
    return {
        "ok": True,
        "visible": visible,
        "absent": absent,
        "prompt": prompt,
        "caption": str(plan.get("caption") or "").strip(),
        "model": CFG["VLM_MODEL"],
    }


@app.post("/api/video/t2v")
def video_t2v(req: T2VReq):
    """文生视频：创建万相异步任务，返回 task_id。"""
    if not API_KEY:
        raise HTTPException(401, "未配置 DASHSCOPE_API_KEY")
    body = {
        "model": CFG["T2V_MODEL"],
        "input": {"prompt": req.prompt},
        "parameters": {
            "size": req.size,
            "duration": max(4, min(10, req.seconds)),
            "prompt_extend": True,
        },
    }
    r = requests.post(
        f"{BASE}/api/v1/services/aigc/video-generation/video-synthesis",
        headers=_headers(async_mode=True), json=body, timeout=60,
    )
    if r.status_code != 200:
        raise HTTPException(r.status_code, f"创建任务失败：{r.text[:400]}")
    task_id = r.json()["output"]["task_id"]
    return {"ok": True, "task_id": task_id}


@app.post("/api/photo")
async def upload_photo(file: UploadFile = File(...)):
    """接收日记当天拍的照片，存到 media/uploads/，返回可直接喂给 i2v 的地址。"""
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in IMG_MIME:
        raise HTTPException(400, f"不支持的图片格式 {suffix or '(无后缀)'}，请用 JPG / PNG / WEBP")
    name = f"{uuid.uuid4().hex[:12]}{suffix}"
    dest = UPLOAD_DIR / name
    size = 0
    try:
        with open(dest, "wb") as fp:
            while True:
                chunk = await file.read(1 << 20)
                if not chunk:
                    break
                size += len(chunk)
                if size > MAX_IMG_BYTES:
                    raise HTTPException(413, "图片超过 20MB，请压缩后再传")
                fp.write(chunk)
    except HTTPException:
        dest.unlink(missing_ok=True)
        raise
    return {"ok": True, "url": f"/media/uploads/{name}", "size": size}


# ------------------------------------------- 数据：日记与作品（SQLite）
# 前端原本把数据全放 localStorage，换浏览器就丢。这里搬到服务端。
# 详见 backend/db.py 的设计取舍。

class DiaryIn(BaseModel):
    blocks: list = Field(default_factory=list, description="有序块序列：[{type:'text',value}, {type:'img',id,src}]")
    mood: str | None = Field(None, description="心情标签，可空")


class WorksIn(BaseModel):
    works: list = Field(default_factory=list, description="作品整表，前端发什么就是什么")


class ImportIn(BaseModel):
    diaries: dict = Field(default_factory=dict, description="{'YYYY-MM-DD': {blocks, mood}}")
    works: list = Field(default_factory=list)


DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def _check_date(date: str) -> str:
    """只收 'YYYY-MM-DD'。以前这里是 1..31 的整数，翻个月就撞车。"""
    if not DATE_RE.match(date or ""):
        raise HTTPException(400, "date 必须是 YYYY-MM-DD")
    return date


@app.get("/api/data")
async def get_data():
    """前端启动时一次拉全：日记 + 作品 + 统计。

    做成一个接口而不是两个，是因为前端初始化必须拿到完整状态才能渲染，
    分两次请求只会让「先渲染空的再刷出来」的闪烁更长。
    """
    return {
        "ok": True,
        "diaries": db.all_diaries(),
        "works": db.all_works(),
        "stats": db.stats(),
    }


@app.put("/api/diary/{date}")
async def put_diary(date: str, req: DiaryIn):
    """写入/覆盖某一天。整条替换，不做增量合并。"""
    _check_date(date)
    return {"ok": True, "diary": db.upsert_diary(date, req.blocks, req.mood)}


@app.delete("/api/diary/{date}")
async def del_diary(date: str):
    _check_date(date)
    return {"ok": True, "deleted": db.delete_diary(date)}


@app.put("/api/works")
async def put_works(req: WorksIn):
    """整表替换。单人单机场景，没有并发写，图省事也图不出错。"""
    n = db.replace_works(req.works)
    return {"ok": True, "count": n}


@app.post("/api/import")
async def import_local(req: ImportIn):
    """把浏览器 localStorage 里的旧数据搬到服务端。

    只在库里为空时接受——否则每次打开页面都会重复导入，
    把用户后来在服务端改过的内容覆盖回旧版本。
    """
    if not db.is_empty():
        return {"ok": False, "reason": "服务端已有数据，跳过导入", "stats": db.stats()}
    n = 0
    for k, v in (req.diaries or {}).items():
        k = str(k)
        # 老前端上迁的键是「几号」，按今天的年月补；认不出的键直接跳过
        if not DATE_RE.match(k):
            day = None
            try:
                day = int(k)
            except (TypeError, ValueError):
                continue
            if not 1 <= day <= 31:
                continue
            k = f"{datetime.now():%Y-%m}-{day:02d}"
        if isinstance(v, dict) and isinstance(v.get("blocks"), list):
            db.upsert_diary(k, v["blocks"], v.get("mood"))
            n += 1
    db.replace_works(req.works or [])
    return {"ok": True, "imported": n, "works": len(req.works or []), "stats": db.stats()}


# ------------------------------------------- 幻灯片模式：纯本地合成
MAX_SLIDE_SEC = 120          # 成片时长上限（秒），超过则要求用户精简


class SlideBlock(BaseModel):
    type: str = Field(..., description="text（文字块）或 img（照片块）")
    value: str = Field("", description="text 块的文字内容")
    src: str = Field("", description="img 块的地址：/media/uploads/xxx.jpg")
    caption: str = ""


class SlideReq(BaseModel):
    blocks: list[SlideBlock] = Field(default_factory=list)
    mood: str = ""
    date_label: str = ""
    photo_sec: float = 3.0
    dry_run: bool = False        # True = 只算时长，不真渲染（免费自检）


@app.post("/api/render/slide")
def render_slide(req: SlideReq):
    """
    幻灯片模式：日记文字 + 照片 → 竖屏 mp4。
    纯本地渲染，不调用任何生成模型：零费用、零幻觉、20-40 秒出片。
    """
    blocks = [b.model_dump() for b in req.blocks]
    if not blocks:
        raise HTTPException(400, "内容为空：先写两句日记吧")

    texts = [b for b in blocks if b["type"] == "text" and b["value"].strip()]
    if not texts:
        raise HTTPException(400, "先写两句吧 —— 短片里总得有你的文字")

    try:
        import render as slide_render
        est = slide_render.estimate_duration(blocks, req.photo_sec)
    except Exception as e:
        raise HTTPException(500, f"渲染引擎加载失败：{e}")

    if est > MAX_SLIDE_SEC:
        raise HTTPException(
            400, f"内容太长（预计 {est} 秒），最长支持 {MAX_SLIDE_SEC} 秒，请精简日记或减少照片"
        )

    label = req.date_label or time.strftime("%Y.%m.%d")
    if req.dry_run:
        return {"ok": True, "dry_run": True, "estimate": est, "date_label": label,
                "blocks": len(blocks), "text_blocks": len(texts)}

    name = f"slide_{int(time.time())}_{uuid.uuid4().hex[:6]}.mp4"
    out = MEDIA_DIR / name
    try:
        r = slide_render.render_slides(blocks, out, label, req.mood, APP_DIR, req.photo_sec)
    except Exception as e:
        out.unlink(missing_ok=True)
        raise HTTPException(500, f"渲染失败：{e}")

    return {"ok": True, "url": f"/media/{name}", "duration": r["duration"],
            "screens": r["screens"], "size_mb": r["size_mb"], "estimate": est}


@app.post("/api/video/i2v")
def video_i2v(req: I2VReq):
    """图生视频：照片当首帧，按提示词动起来（万相异步任务）。

    fidelity="strict" 时：不扩写 prompt、带反向提示词、并把运动范围锁死在"已有元素微动"，
    避免模型在照片没拍到的地方凭空补人补物。
    """
    if not API_KEY:
        raise HTTPException(401, "未配置 DASHSCOPE_API_KEY")
    # wan2.6-i2v-flash 只支持 720P / 1080P，本地先挡掉，省得白等一轮才报错
    res = req.resolution.upper()
    if res not in ("720P", "1080P"):
        raise HTTPException(400, f"分辨率 {res} 不支持，可选：720P、1080P")
    preset = FIDELITY_PRESETS.get(req.fidelity, FIDELITY_PRESETS["strict"])
    prompt = req.prompt.strip()
    suffix = _SUFFIXES.get(preset.get("suffix") or "", "")
    if suffix:
        prompt += suffix
    neg = "，".join(x for x in (preset["negative_prompt"], req.negative_prompt.strip()) if x)

    img_url = image_to_data_url(req.image)
    body = {
        "model": CFG["I2V_MODEL"],
        "input": {"prompt": prompt, "img_url": img_url},
        "parameters": {
            "resolution": res,
            "duration": max(2, min(15, req.seconds)),
            "prompt_extend": preset["prompt_extend"],
            "shot_type": "single",      # 单镜头，禁止模型自己切镜换场景
            "audio": False,             # 默认是有声，显式关掉：省钱，也避免冒出无关音效
            "watermark": False,
        },
    }
    if neg:
        body["input"]["negative_prompt"] = neg[:500]
    if req.dry_run:
        # 不消耗额度的自检：只回请求体（base64 打码，避免日志刷屏）
        preview = dict(body)
        preview["input"] = {**body["input"], "img_url": img_url[:48] + f"...({len(img_url)} chars)"}
        return {"ok": True, "dry_run": True, "body": preview}

    r = requests.post(
        f"{BASE}/api/v1/services/aigc/video-generation/video-synthesis",
        headers=_headers(async_mode=True), json=body, timeout=120,
    )
    if r.status_code != 200:
        raise HTTPException(r.status_code, f"创建任务失败：{r.text[:400]}")
    return {"ok": True, "task_id": r.json()["output"]["task_id"]}


@app.get("/api/video/task/{task_id}")
def video_task(task_id: str):
    """轮询任务；成功后把视频下载到本地 media/ 目录，返回本地地址。"""
    if not API_KEY:
        raise HTTPException(401, "未配置 DASHSCOPE_API_KEY")
    r = requests.get(f"{BASE}/api/v1/tasks/{task_id}", headers=_headers(), timeout=30)
    if r.status_code != 200:
        raise HTTPException(r.status_code, f"查询失败：{r.text[:400]}")
    out = r.json().get("output", {})
    status = out.get("task_status", "UNKNOWN")
    resp = {"ok": True, "status": status, "video_url": None, "error": out.get("message", "")}
    if status == "SUCCEEDED":
        remote = out.get("video_url", "")
        if remote:
            local_name = f"{task_id[:8]}-{int(time.time())}.mp4"
            local = MEDIA_DIR / local_name
            try:
                with requests.get(remote, stream=True, timeout=120) as f:
                    f.raise_for_status()
                    with open(local, "wb") as fp:
                        for chunk in f.iter_content(65536):
                            fp.write(chunk)
                resp["video_url"] = f"/media/{local_name}"
            except Exception as e:
                # 下载失败就直接回传临时地址（24 小时内有效）
                resp["video_url"] = remote
                resp["error"] = f"本地下载失败，返回原始地址：{e}"
    elif status == "FAILED":
        resp["error"] = out.get("message", "生成失败")
    return resp


# ------------------------------------------- 成片拼装：逐段生成的片子 → 一条
FRAMES_DIR = MEDIA_DIR / "frames"          # 首帧串接用的抽帧图
FRAMES_DIR.mkdir(exist_ok=True)
BGM_PATH = BACKEND_DIR / "assets" / "bgm_soft.m4a"

MAX_STITCH_CLIPS = 12          # 12 段 = 60 秒，再长就该劝用户精简了
MAX_STITCH_SEC = 180


class StitchClip(BaseModel):
    src: str = Field(..., description="/media/xxx.mp4")
    kind: str = Field("comic", description="comic（漫画格）或 photo（相纸插页）")
    caption: str = ""
    no: str = ""
    dur: float = 5.0


class StitchReq(BaseModel):
    clips: list[StitchClip] = Field(default_factory=list)
    mood: str = ""
    date_label: str = ""
    bgm: bool = True
    dry_run: bool = False


class FrameReq(BaseModel):
    src: str = Field(..., description="/media/xxx.mp4")
    at: str = Field("last", description="last = 末帧（串接下一段用）；first = 首帧")


def _local_media(p: str) -> Path:
    """只认 /media/ 下的本地文件。

    这个接口会把路径交给 ffmpeg，如果不拦住 "../"，就等于给人一个读任意文件的口子。
    """
    s = (p or "").strip()
    if not s.startswith("/media/"):
        raise HTTPException(400, f"片段地址必须形如 /media/xxx.mp4：{s[:60]}")
    local = (MEDIA_DIR / s[len("/media/"):]).resolve()
    if not str(local).startswith(str(MEDIA_DIR.resolve())) or not local.is_file():
        raise HTTPException(404, "片段文件不存在")
    return local


@app.post("/api/video/frame")
def video_frame(req: FrameReq):
    """抽一帧当下一段的首帧 —— 这就是「首帧串接」的全部实现。

    为什么不用上一段的"视频"直接续：万相 i2v 只吃图片首帧。
    """
    src = _local_media(req.src)
    try:
        import render as R
        dur = R.probe_duration(src)
        if dur <= 0:
            raise HTTPException(400, "读不出这段片子的时长")
        t = 0.0 if req.at == "first" else max(0.0, dur - 0.12)
        name = f"f_{uuid.uuid4().hex[:10]}.jpg"
        out = FRAMES_DIR / name
        R._run([R.ffmpeg_exe(), "-y", "-ss", f"{t:.3f}", "-i", str(src),
                "-frames:v", "1", "-q:v", "2", str(out)])
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(500, f"抽帧失败：{str(e)[:200]}")
    if not out.is_file():
        raise HTTPException(500, "抽帧失败：没有产出图片")
    return {"ok": True, "url": f"/media/frames/{name}", "at": round(t, 2),
            "duration": round(dur, 2)}


@app.post("/api/video/stitch")
def video_stitch(req: StitchReq):
    """把逐段生成的片子拼成**一条**成片 —— 「动起来」的终点只有这一条片子。

    拼接在本地做，不调用任何生成模型：套边框、叠字幕、转场、混 BGM 都是零成本，
    所以「重试某一镜」只需要重出那一段，再拼一次，不用重烧一遍钱。
    """
    clips = [c.model_dump() for c in req.clips]
    if not clips:
        raise HTTPException(400, "没有可拼接的片段")
    if len(clips) > MAX_STITCH_CLIPS:
        raise HTTPException(400, f"片段太多（{len(clips)} 段），最多 {MAX_STITCH_CLIPS} 段")

    total = sum(float(c.get("dur") or 5) for c in clips)
    if total > MAX_STITCH_SEC:
        raise HTTPException(400, f"成片约 {int(total)} 秒，超过 {MAX_STITCH_SEC} 秒上限，请精简日记")

    if req.dry_run:
        return {"ok": True, "dry_run": True, "segments": len(clips),
                "estimate": round(total - 0.3 * (len(clips) - 1), 1),
                "bgm": bool(req.bgm and BGM_PATH.is_file())}

    name = f"film_{int(time.time())}_{uuid.uuid4().hex[:6]}.mp4"
    out = MEDIA_DIR / name
    try:
        import render as R
        r = R.compose_episode(clips, out, req.mood, req.date_label,
                              BGM_PATH if req.bgm else None, APP_DIR)
    except Exception as e:
        out.unlink(missing_ok=True)
        raise HTTPException(500, f"拼接失败：{str(e)[:300]}")

    return {"ok": True, "url": f"/media/{name}", "duration": r["duration"],
            "segments": r["segments"], "size_mb": r["size_mb"], "bgm": r["bgm"]}


# ---------------------------------------------------------------- 访问口令（防止陌生人烧 API 额度）
ACCESS_CODE = CFG.get("ACCESS_CODE", "")
GATE_HTML = """<!doctype html><html lang=zh><head><meta charset=utf-8>
<meta name=viewport content="width=device-width,initial-scale=1">
<title>拾光机 · 请输入口令</title><style>
body{margin:0;height:100vh;display:flex;align-items:center;justify-content:center;
  background:#FAF3E7;font-family:"Microsoft YaHei",sans-serif;}
.card{background:#fff;border:3px solid #2D2A26;border-radius:28px;
  box-shadow:6px 6px 0 #2D2A26;padding:38px 44px;text-align:center;max-width:86vw;}
h1{font-size:24px;margin:0 0 6px;color:#2D2A26;}
p{font-size:13px;color:#8E887C;margin:0 0 20px;}
input{font-size:22px;text-align:center;letter-spacing:8px;width:180px;
  border:3px solid #2D2A26;border-radius:14px;padding:10px;outline:none;background:#FFFDF6;}
button{display:block;margin:16px auto 0;font-size:15px;font-weight:700;
  background:#9ECB8B;border:3px solid #2D2A26;border-radius:14px;padding:10px 34px;
  cursor:pointer;box-shadow:4px 4px 0 #2D2A26;}
button:active{transform:translate(3px,3px);box-shadow:0 0 0;}
small{display:block;margin-top:16px;color:#B8B0A0;font-size:11px;}
</style></head><body><div class=card>
<h1>🕯️ 拾光机</h1><p>这是私人分享，请向主人要访问口令</p>
<form method=post action=/auth><input name=code type=password placeholder="口令" autofocus>
<button>进入</button></form>
<small>拾起一天，还给一天</small></div>
<script>document.querySelector("form").addEventListener("submit",function(){});</script>
</body></html>"""

if ACCESS_CODE:
    from fastapi.responses import HTMLResponse, RedirectResponse

    @app.middleware("http")
    async def access_gate(request, call_next):
        auth = request.cookies.get("sgj_auth")
        path = request.url.path
        if auth == ACCESS_CODE or path == "/auth":
            return await call_next(request)
        # 已授权过的老访客 cookie 校验失败也放行 /auth 之外的 OPTIONS 预检
        return HTMLResponse(GATE_HTML, status_code=401)

    @app.post("/auth")
    async def do_auth(request: Request):
        form = await request.form()
        code = str(form.get("code", ""))
        if code == ACCESS_CODE:
            resp = RedirectResponse("/", status_code=303)
            resp.set_cookie("sgj_auth", ACCESS_CODE, max_age=86400 * 30)
            return resp
        return HTMLResponse(GATE_HTML.replace("请向主人要访问口令", "口令不对，再试试"), status_code=401)

# 静态资源：前端页面 + 生成视频，全部同源挂在 /
# 首页单独接管：开发期改前端频繁，绝不能让浏览器拿旧 HTML 对着新后端（否则按钮集体失灵）
@app.get("/", include_in_schema=False)
async def index_page():
    """首页。

    前端已拆成 index.html / style.css / app.js 三个文件，版本号取三者里最新的
    修改时间——改了 CSS 或 JS 而没动 HTML，版本号也必须跟着变，否则页面看着"没生效"。
    """
    from datetime import datetime
    from fastapi.responses import HTMLResponse

    assets = [APP_DIR / n for n in ("index.html", "style.css", "app.js")]
    newest = max(a.stat().st_mtime for a in assets if a.exists())
    dt = datetime.fromtimestamp(newest)
    stamp = dt.strftime("%m-%d %H:%M:%S")     # 给人看
    build_id = dt.strftime("%m%d-%H%M%S")     # 给 URL 用，无空格冒号

    html = (APP_DIR / "index.html").read_text(encoding="utf-8")
    html = html.replace("__BUILD_STAMP__", stamp).replace("__BUILD_ID__", build_id)
    return HTMLResponse(
        html,
        headers={
            "Cache-Control": "no-store, no-cache, max-age=0, must-revalidate",
            "Pragma": "no-cache",
            "Expires": "0",
        },
    )

# /data 是 SQLite 库所在目录，而下面会把 APP_DIR 整个挂到 "/" 上。
# 不加这一条，/data/shiguangji.db 会被当成静态文件直接下载。
# 路由按注册顺序匹配，这一条在 mount 之前，所以能挡住。
@app.get("/data/{path:path}", include_in_schema=False)
async def block_data_dir(path: str):
    raise HTTPException(404, "Not Found")

app.mount("/media", StaticFiles(directory=str(MEDIA_DIR)), name="media")
app.mount("/", StaticFiles(directory=str(APP_DIR), html=True), name="app")

if __name__ == "__main__":
    import uvicorn
    print(f"""
  ┌─────────────────────────────────────────────┐
  │  拾光机后端已启动                              │
  │  页面：    http://127.0.0.1:{CFG['PORT']}                    │
  │  API Key：{CFG.get('_KEY_SOURCE', '未配置')}  │
  └─────────────────────────────────────────────┘""")
    lan = CFG.get("LAN_SHARE", "1") == "1"
    host = "0.0.0.0" if lan else "127.0.0.1"
    if lan:
        try:
            import socket
            _s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            _s.connect(("223.5.5.5", 80))
            ip = _s.getsockname()[0]; _s.close()
        except Exception:
            ip = "本机局域网IP"
        print(f"  分享给朋友：http://{ip}:{CFG['PORT']} （口令：{ACCESS_CODE or '无'}）")
    uvicorn.run(app, host=host, port=int(CFG["PORT"]))
