# -*- coding: utf-8 -*-
"""
拾光机 · 背景乐合成
===================
自作曲，不引用任何外部音频素材 —— 所以没有版权问题，也不依赖网盘链接。

为什么不用现成免版权音乐：
    ① 「免版权」的授权条款经常要署名、禁用商用、禁用二次分发，答辩演示时说不清楚；
    ② 素材文件动辄几十 MB，进不了交接包；
    ③ 这段片子要的是「不抢戏」，正弦叠加的柔和小调和弦刚好够。

音乐设计（36 秒一循环，够覆盖 6-8 段的成片并留余量）：
    · 和声：C - G - Am - F，每个和弦 4.5 秒，走两遍
    · 铺垫：每个和弦三个音，慢起慢落，左右声道轻微失谐 → 有宽度
    · 低音：每小节根音，让手机小喇叭也听得出低频
    · 点缀：稀疏的长音铃，八度上方，指数衰减
    · 空间：一次性反馈延迟 0.36 秒，模拟小房间

用法：
    python make_bgm.py               # 生成 assets/bgm_soft.wav 并转成 .m4a
"""
from __future__ import annotations

import subprocess
import wave
from pathlib import Path

import numpy as np

SR = 44100
DUR_PER_CHORD = 4.5
CYCLES = 2
ASSETS = Path(__file__).resolve().parent / "assets"


def midi_freq(n: float) -> float:
    return 440.0 * (2.0 ** ((n - 69) / 12.0))


def adsr(n: int, attack: float, release: float) -> np.ndarray:
    """起音渐强、尾音渐弱；中间保持 1。避免点击声（爆音）的关键。"""
    env = np.ones(n, dtype=np.float64)
    a = min(n, int(attack * SR))
    r = min(n, int(release * SR))
    if a > 1:
        env[:a] = np.linspace(0.0, 1.0, a) ** 1.5
    if r > 1:
        env[-r:] *= np.linspace(1.0, 0.0, r) ** 1.2
    return env


def tone(freq: float, dur: float, amp: float, attack: float, release: float,
         harmonics: tuple[tuple[float, float], ...] = ((1.0, 1.0), (2.0, 0.22)),
         decay: float = 0.0) -> np.ndarray:
    """一个音：基频 + 少量二次谐波。decay>0 时整体呈指数衰减（铃/拨弦感）。"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    wave_ = np.zeros(n, dtype=np.float64)
    for mult, gain in harmonics:
        wave_ += gain * np.sin(2 * np.pi * freq * mult * t)
    env = adsr(n, attack, release)
    if decay > 0:
        env *= np.exp(-decay * t)
    return wave_ * env * amp


# (铺垫音, 低音根音)
PROGRESSION = [
    ([48, 55, 64], 36),   # Cmaj：C3 G3 E4
    ([43, 50, 59], 31),   # Gmaj：G2 D3 B3
    ([45, 52, 60], 33),   # Am  ：A2 E3 C4
    ([41, 48, 57], 29),   # Fmaj：F2 C3 A3
]

# 上方点缀：每个和弦落两个长音铃（和弦内音 + 八度）
SPARKLE = [
    (0.35, 72), (2.60, 76),
    (0.35, 74), (2.60, 71),
    (0.35, 72), (2.60, 69),
    (0.35, 69), (2.60, 72),
]


def build_channel(detune: float) -> np.ndarray:
    total = int(DUR_PER_CHORD * len(PROGRESSION) * CYCLES * SR)
    buf = np.zeros(total, dtype=np.float64)

    for cycle in range(CYCLES):
        for ci, (pad, bass) in enumerate(PROGRESSION):
            start = int((cycle * len(PROGRESSION) + ci) * DUR_PER_CHORD * SR)

            for note in pad:
                f = midi_freq(note) * (1.0 + detune)
                seg = tone(f, DUR_PER_CHORD, 0.16, 1.1, 1.6,
                           harmonics=((1.0, 1.0), (2.0, 0.18), (3.0, 0.07)))
                buf[start:start + len(seg)] += seg

            b = tone(midi_freq(bass) * (1.0 + detune), DUR_PER_CHORD, 0.19, 0.35, 1.4,
                     harmonics=((1.0, 1.0), (2.0, 0.30)))
            buf[start:start + len(b)] += b

        for ci in range(len(PROGRESSION)):
            base = (cycle * len(PROGRESSION) + ci)
            for offset, note in SPARKLE[ci * 2:ci * 2 + 2]:
                start = int((base * DUR_PER_CHORD + offset) * SR)
                seg = tone(midi_freq(note) * (1.0 + detune), 2.2, 0.085,
                           attack=0.012, release=0.5,
                           harmonics=((1.0, 1.0), (2.0, 0.35), (3.0, 0.14)),
                           decay=1.6)
                end = min(total, start + len(seg))
                buf[start:end] += seg[:end - start]

    return buf


def feedback_delay(x: np.ndarray, delay_s: float, feedback: float, wet: float) -> np.ndarray:
    """一次性反馈延迟：让声音有房间感，又不会糊成一团。"""
    d = int(delay_s * SR)
    out = x.copy()
    for k in (1, 2, 3):
        if k * d >= len(x):
            break
        out[k * d:] += x[:len(x) - k * d] * (feedback ** k) * wet
    return out


def main() -> None:
    ASSETS.mkdir(parents=True, exist_ok=True)

    left = build_channel(+0.0012)
    right = build_channel(-0.0012)
    left = feedback_delay(left, 0.36, 0.30, 0.26)
    right = feedback_delay(right, 0.42, 0.28, 0.24)

    stereo = np.stack([left, right], axis=1)
    peak = float(np.max(np.abs(stereo))) or 1.0
    stereo = stereo / peak * 0.72                     # 留出余量，别削波
    stereo = np.tanh(stereo * 1.06) * 0.94            # 极轻的软削，压掉尖锐感

    pcm = (stereo * 32767).astype("<i2")
    wav_path = ASSETS / "bgm_soft.wav"
    with wave.open(str(wav_path), "wb") as f:
        f.setnchannels(2)
        f.setsampwidth(2)
        f.setframerate(SR)
        f.writeframes(pcm.tobytes())
    print(f"wav  {wav_path}  {wav_path.stat().st_size / 1024 / 1024:.1f} MB")

    m4a = ASSETS / "bgm_soft.m4a"
    try:
        import imageio_ffmpeg
        exe = imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        import shutil
        exe = shutil.which("ffmpeg")
    if exe:
        subprocess.run([exe, "-y", "-i", str(wav_path), "-c:a", "aac",
                        "-b:a", "112k", "-ac", "2", str(m4a)],
                       check=True, capture_output=True)
        print(f"m4a  {m4a}  {m4a.stat().st_size / 1024 / 1024:.2f} MB")
        wav_path.unlink(missing_ok=True)             # 只留压缩版，交接包小一半
    else:
        print("没找到 ffmpeg，保留 wav")


if __name__ == "__main__":
    main()
