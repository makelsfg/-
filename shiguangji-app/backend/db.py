# -*- coding: utf-8 -*-
"""
拾光机 · 数据层（SQLite）
=========================
前端原本把日记/块序列/作品全放在浏览器 localStorage，换个浏览器或清缓存就全丢。
这里把它们搬到服务端，库文件在 `shiguangji-app/data/shiguangji.db`。

两张表：

  diary(date, blocks, mood, updated_at)
    date    'YYYY-MM-DD'，一天一条（主键）。v0.8 之前是 `day 1..31`，
            只能表示「几号」，一翻月就串：10 月 5 号和 11 月 5 号是同一行。
    blocks  有序块序列的 JSON：`[{"type":"text","value":"…"},{"type":"img","id":"…","src":"…"}]`
    mood    心情标签，可空

  work(id, cid, date, day, mode, style, dur, mood, at, videos, snap_diary, snap_photos, created_at)
    一条作品 = 一次生成。`videos` 是地址数组的 JSON。
    `date` 是作品对应哪一天的日记（'YYYY-MM-DD'）；`day` 是同日期的「几号」，
    留着是给旧代码和旧数据兜底，新写入两边都会填。
    `cid` 是前端生成的稳定 id（'w-xxx'）。`id` 是自增 rowid，但写入是整表替换
    （DELETE → INSERT），rowid 每次都会变，拿它当作品身份，播放页刷新一下就换了个人。
    `snap_diary` / `snap_photos` 是生成当时的素材快照（E-4）：
      日记改过之后，作品里放的仍是当时那几句；
      照片删了之后，作品里仍能看到当时用的是哪几张。

设计取舍：
- **不用 ORM**。这个项目就两张表，sqlite3 标准库足够，少一个依赖少一个坑。
- **写入用整条替换**（日记按天、作品按整表）。本项目是单人单机演示，没有并发写，
  整条替换比做增量 diff 简单且不会出现「某次部分更新丢了」。作品总量在几十条量级，
  整表替换的 JSON 也就几十 KB。
- **blocks 存 JSON 字符串**，不拆成行。拆开就得管顺序、管级联删除，收益为零。
- **老库自动迁移**（_migrate）：`day` 是整数主键的表会被重建成 `date` 主键，
  按迁移当天的年月还原成真实日期；作品表补一列 `date`。
"""
import json
import sqlite3
import threading
from datetime import datetime
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent
APP_DIR = BACKEND_DIR.parent
DATA_DIR = APP_DIR / "data"
DB_PATH = DATA_DIR / "shiguangji.db"

# sqlite3 的连接对象默认不能跨线程使用；uvicorn 是多线程处理请求的，
# 所以用「每个线程一个连接」而不是全局共享一个连接。
_local = threading.local()

SCHEMA = """
CREATE TABLE IF NOT EXISTS diary (
    date       TEXT    PRIMARY KEY,
    blocks     TEXT    NOT NULL DEFAULT '[]',
    mood       TEXT,
    updated_at TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS work (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    cid         TEXT,
    date        TEXT,
    day         INTEGER NOT NULL,
    mode        TEXT    NOT NULL DEFAULT 'slide',
    style       TEXT,
    dur         INTEGER,
    mood        TEXT,
    at          TEXT,
    videos      TEXT    NOT NULL DEFAULT '[]',
    snap_diary  TEXT,
    snap_photos TEXT,
    created_at  TEXT    NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_work_day ON work(day);
"""


def _migrate(conn: sqlite3.Connection) -> None:
    """把 v0.8 之前「按几号存」的老库升级成「按真实日期存」。

    老库的 diary 主键是 `day INTEGER`，SQLite 的 INTEGER PRIMARY KEY 是 rowid 别名，
    塞不进 '2026-11-05' 这种字符串，只能重建表再搬数据。
    老数据没有年月，只能按迁移当天的年月还原 —— 这是唯一合理的猜测，
    这些数据本来也都在当月。`ym` 里存下来，作品表补 date 列时用同一套年月。
    """
    cols = {r["name"] for r in conn.execute("PRAGMA table_info(diary)")}
    if "date" not in cols and "day" in cols:
        ym = datetime.now().strftime("%Y-%m")
        conn.executescript(
            """
            ALTER TABLE diary RENAME TO diary_old;
            CREATE TABLE diary (
                date       TEXT    PRIMARY KEY,
                blocks     TEXT    NOT NULL DEFAULT '[]',
                mood       TEXT,
                updated_at TEXT    NOT NULL
            );
            """
        )
        conn.execute(
            f"""
            INSERT INTO diary (date, blocks, mood, updated_at)
            SELECT '{ym}-' || printf('%02d', day), blocks, mood, updated_at
            FROM diary_old
            """
        )
        conn.execute("DROP TABLE diary_old")
        conn.commit()

    wcols = {r["name"] for r in conn.execute("PRAGMA table_info(work)")}
    if "date" not in wcols:
        conn.execute("ALTER TABLE work ADD COLUMN date TEXT")
        # 作品行有 created_at（真实生成时间），年月从那里拿最准
        conn.execute(
            """
            UPDATE work
               SET date = substr(created_at, 1, 7) || '-' || printf('%02d', day)
             WHERE date IS NULL
            """
        )
        conn.commit()

    # E-4：作品的稳定身份。老作品没有 cid 就按行补一个，格式和前端一致（w-xxx），
    # 这样播放页拿到的 id 不会因为「整表替换」而变。
    if "cid" not in wcols:
        conn.execute("ALTER TABLE work ADD COLUMN cid TEXT")
        rows = conn.execute("SELECT id FROM work WHERE cid IS NULL").fetchall()
        for r in rows:
            conn.execute("UPDATE work SET cid = ? WHERE id = ?", (f"w-legacy-{r['id']}", r["id"]))
        conn.commit()

    # 索引放在迁移之后建：老库这时候才保证有 date / cid 列
    conn.execute("CREATE INDEX IF NOT EXISTS idx_work_date ON work(date)")
    conn.commit()


def _conn() -> sqlite3.Connection:
    """取当前线程的连接，没有就建一个并确保表存在。"""
    conn = getattr(_local, "conn", None)
    if conn is None:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.executescript(SCHEMA)
        _migrate(conn)
        conn.commit()
        _local.conn = conn
    return conn


def _now() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def _dumps(v) -> str:
    return json.dumps(v if v is not None else [], ensure_ascii=False)


def _loads(s, default):
    if not s:
        return default
    try:
        return json.loads(s)
    except (TypeError, ValueError):
        return default


# ---------------------------------------------------------------- 日记
def upsert_diary(date: str, blocks, mood: str | None = None) -> dict:
    """写入/覆盖某一天的块序列与心情。date 是 'YYYY-MM-DD'。"""
    date = str(date)
    conn = _conn()
    conn.execute(
        """
        INSERT INTO diary (date, blocks, mood, updated_at) VALUES (?, ?, ?, ?)
        ON CONFLICT(date) DO UPDATE SET
            blocks     = excluded.blocks,
            mood       = excluded.mood,
            updated_at = excluded.updated_at
        """,
        (date, _dumps(blocks), mood, _now()),
    )
    conn.commit()
    return {"date": date, "blocks": blocks, "mood": mood}


def get_diary(date: str) -> dict | None:
    row = _conn().execute("SELECT * FROM diary WHERE date = ?", (str(date),)).fetchone()
    return _row_to_diary(row) if row else None


def delete_diary(date: str) -> bool:
    conn = _conn()
    cur = conn.execute("DELETE FROM diary WHERE date = ?", (str(date),))
    conn.commit()
    return cur.rowcount > 0


def all_diaries() -> dict:
    """返回 {'YYYY-MM-DD': {blocks, mood, updated_at}}，日期串直接当键给前端。"""
    rows = _conn().execute("SELECT * FROM diary ORDER BY date").fetchall()
    return {r["date"]: _row_to_diary(r) for r in rows}


def _row_to_diary(r) -> dict:
    return {
        "date": r["date"],
        "blocks": _loads(r["blocks"], []),
        "mood": r["mood"],
        "updated_at": r["updated_at"],
    }


# ---------------------------------------------------------------- 作品
def replace_works(works: list) -> int:
    """整表替换。前端发什么就是什么——本项目是单人单机，不存在并发写。"""
    conn = _conn()
    conn.execute("DELETE FROM work")
    now = _now()
    for w in works or []:
        date = str(w.get("date") or "")
        if len(date) != 10:
            # 老前端只发 day（几号）：按今天所在的年月补一个，别让它变成空作品
            date = datetime.now().strftime("%Y-%m-") + f"{int(w.get('day') or 0):02d}"
        day = int(w.get("day") or date[8:10])
        conn.execute(
            """
            INSERT INTO work (cid, date, day, mode, style, dur, mood, at, videos, snap_diary, snap_photos, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                w.get("id") or w.get("cid") or None,
                date,
                day,
                w.get("mode") or "slide",
                w.get("style"),
                w.get("dur"),
                w.get("mood"),
                w.get("at"),
                _dumps(w.get("videos") or []),
                _dumps(w.get("snapDiary")) if w.get("snapDiary") is not None else None,
                _dumps(w.get("snapPhotos")) if w.get("snapPhotos") is not None else None,
                now,
            ),
        )
    conn.commit()
    return len(works or [])


def all_works() -> list:
    rows = _conn().execute("SELECT * FROM work ORDER BY date DESC, id DESC").fetchall()
    out = []
    for r in rows:
        out.append({
            "id": r["cid"] or f"w-legacy-{r['id']}",
            "date": r["date"] or "",
            "day": r["day"],
            "mode": r["mode"],
            "style": r["style"],
            "dur": r["dur"],
            "mood": r["mood"],
            "at": r["at"],
            "videos": _loads(r["videos"], []),
            "snapDiary": _loads(r["snap_diary"], None),
            "snapPhotos": _loads(r["snap_photos"], None),
        })
    return out


# ---------------------------------------------------------------- 概览 / 迁移
def stats() -> dict:
    conn = _conn()
    d = conn.execute("SELECT COUNT(*) AS c FROM diary").fetchone()["c"]
    w = conn.execute("SELECT COUNT(*) AS c FROM work").fetchone()["c"]
    return {"diaries": d, "works": w, "db": str(DB_PATH)}


def is_empty() -> bool:
    s = stats()
    return s["diaries"] == 0 and s["works"] == 0
