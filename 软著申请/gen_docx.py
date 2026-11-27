# -*- coding: utf-8 -*-
"""拾光机 软著申请材料生成脚本（对齐「大白穿搭日记」申报口径）"""
import os, sys
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING, WD_BREAK
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

BASE = r"E:/agent_培训代码库/简历项目/拾光机_项目交接包"
APP = os.path.join(BASE, "shiguangji-app")
ASSETS = os.path.join(BASE, "软著申请", "assets")
OUTDIR = os.path.join(BASE, "软著申请", "docx")
os.makedirs(OUTDIR, exist_ok=True)

NAME = "拾光机日记短视频创作软件"
VER = "V1.0"
FULL = f"{NAME}{VER}"
AUTHOR = "高鹏程"
FINISH = "2026年11月26日"

MONO = "Consolas"
EA = "宋体"

# ---------------------------------------------------------------- 基础工具
def set_font(run, name=MONO, size=9, bold=False, color=None, ea=EA):
    run.font.name = name
    run.font.size = Pt(size)
    run.font.bold = bold
    if color: run.font.color.rgb = RGBColor(*color)
    rPr = run._element.get_or_add_rPr()
    rFonts = rPr.find(qn('w:rFonts'))
    if rFonts is None:
        rFonts = OxmlElement('w:rFonts'); rPr.append(rFonts)
    rFonts.set(qn('w:ascii'), name); rFonts.set(qn('w:hAnsi'), name)
    rFonts.set(qn('w:eastAsia'), ea)

def add_field(par, instr, text='1'):
    fld = OxmlElement('w:fldSimple'); fld.set(qn('w:instr'), instr)
    r = OxmlElement('w:r'); t = OxmlElement('w:t'); t.text = text
    r.append(t); fld.append(r); par._p.append(fld)

def setup_header(doc, total=None):
    """页眉：左 软件名称+版本号，右 第 X 页（共 N 页）"""
    sec = doc.sections[0]
    hdr = sec.header
    hdr.is_linked_to_previous = False
    p = hdr.paragraphs[0]
    p.text = ''
    set_font(p.add_run(f"{FULL}"), size=9)
    p.add_run().add_tab()
    set_font(p.add_run("第 "), size=9)
    add_field(p, 'PAGE')
    set_font(p.add_run(" 页" + (f"  共 {total} 页" if total else "")), size=9)
    # 页眉右对齐制表位
    width = sec.page_width - sec.left_margin - sec.right_margin
    from docx.enum.text import WD_TAB_ALIGNMENT
    p.paragraph_format.tab_stops.add_tab_stop(width, WD_TAB_ALIGNMENT.RIGHT)

def new_doc(margins=(2.5, 2.5, 2.2, 2.2)):
    doc = Document()
    sec = doc.sections[0]
    sec.top_margin = Cm(margins[0]); sec.bottom_margin = Cm(margins[1])
    sec.left_margin = Cm(margins[2]); sec.right_margin = Cm(margins[3])
    sec.header_distance = Cm(1.2); sec.footer_distance = Cm(1.2)
    st = doc.styles['Normal']
    st.font.name = MONO; st.font.size = Pt(9)
    st.element.rPr.rFonts.set(qn('w:eastAsia'), EA)
    return doc

# ---------------------------------------------------------------- 1. 源程序（60 页 × 50 行）
SRC_FILES = [   # 后端在前、前端 app.js 收尾：后 30 页正好落在前端主逻辑上
    "backend/make_bgm.py", "backend/db.py", "backend/render.py",
    "backend/server.py", "app.js",
]
LINE_UNITS = 88          # 每行半角字符预算（Consolas 9pt，A4 边距 2.2cm）

def read_lines(path):
    with open(path, encoding="utf-8") as f:
        raw = f.read().replace("\t", "    ").replace("\r\n", "\n").split("\n")
    out = []
    for ln in raw:
        units = sum(2 if ord(c) > 127 else 1 for c in ln)
        if units <= LINE_UNITS:
            out.append(ln); continue
        cur, u = "", 0
        for c in ln:
            w = 2 if ord(c) > 127 else 1
            if u + w > LINE_UNITS - 1:
                out.append(cur); cur, u = "  " + c, 1 + w
            else:
                cur += c; u += w
        out.append(cur)
    return out

def gen_src():
    stream = []
    for rel in SRC_FILES:
        stream.append(f"/* ==================== 文件：{rel} ==================== */")
        stream.extend(read_lines(os.path.join(APP, rel)))
    total_lines = len(stream)
    front = stream[:1500]
    back = stream[-1500:]
    pages = [front[i*50:(i+1)*50] for i in range(30)] + \
            [back[i*50:(i+1)*50] for i in range(30)]
    assert all(len(p) == 50 for p in pages), "每页必须 50 行"

    doc = new_doc()
    setup_header(doc, total=60)
    for pi, page in enumerate(pages):
        for ln in page:
            p = doc.add_paragraph()
            pf = p.paragraph_format
            pf.space_before = Pt(0); pf.space_after = Pt(0)
            pf.line_spacing_rule = WD_LINE_SPACING.EXACTLY
            pf.line_spacing = Pt(12)
            set_font(p.add_run(ln if ln else " "), size=9)
        if pi != 59:
            doc.paragraphs[-1].add_run().add_break(WD_BREAK.PAGE)
    path = os.path.join(OUTDIR, f"{FULL}_源程序.docx")
    doc.save(path)
    print(f"源程序: {path}  (60 页 × 50 行 = 3000 行；源码总行数 {total_lines})")

# ---------------------------------------------------------------- 2. 用户操作手册
def h1(doc, t):
    p = doc.add_paragraph(); set_font(p.add_run(t), name="黑体", size=16, bold=True)
    p.paragraph_format.space_before = Pt(14); p.paragraph_format.space_after = Pt(8)
    return p

def h2(doc, t):
    p = doc.add_paragraph(); set_font(p.add_run(t), name="黑体", size=12, bold=True)
    p.paragraph_format.space_before = Pt(10); p.paragraph_format.space_after = Pt(6)
    return p

def body(doc, t, size=10.5):
    p = doc.add_paragraph(); set_font(p.add_run(t), name="宋体", size=size, ea="宋体")
    p.paragraph_format.line_spacing = 1.4
    p.paragraph_format.space_after = Pt(4)
    return p

def li(doc, t):
    p = body(doc, t)
    p.paragraph_format.left_indent = Cm(0.6)
    return p

def pic(doc, fname, width_cm=9.5):
    path = os.path.join(ASSETS, fname)
    if not os.path.exists(path):
        print("  缺截图:", fname); return
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.add_run().add_picture(path, width=Cm(width_cm))
    p.paragraph_format.space_before = Pt(4); p.paragraph_format.space_after = Pt(8)

def gen_manual():
    doc = new_doc(margins=(2.5, 2.5, 2.5, 2.5))
    doc.sections[0].header.is_linked_to_previous = False
    # 封面
    for _ in range(5): doc.add_paragraph()
    for t, sz in [(NAME, 26), (f"版本号：{VER}", 14), (f"著作权人：{AUTHOR}", 14), (f"开发完成日期：{FINISH}", 14)]:
        p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        set_font(p.add_run(t), name="黑体", size=sz, bold=(sz == 26))
        p.paragraph_format.space_after = Pt(14)
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    set_font(p.add_run("用 户 操 作 手 册"), name="黑体", size=20, bold=True)
    doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)

    h1(doc, "目录")
    for t in ["一、软件概述", "二、启动与登录", "三、写日记与标记心情", "四、日记本管理与日记详情",
              "五、创作（方式一）：幻灯片成片", "六、创作（方式二）：AI 让日记动起来",
              "七、我的作品与分享", "八、常见问题"]:
        body(doc, t)

    h1(doc, "一、软件概述")
    body(doc, f"{NAME}（简称“拾光机”）是一个把日常日记变成动画短视频的创作工具。用户按日期写下文字、插入照片、标记心情，软件提供两种成片方式：①“幻灯片”——本地渲染带推拉动效、字幕与背景音乐的竖屏视频，完全免费；②“AI 动起来”——编剧智能体按日记内容生成分镜脚本，用户挑选动画风格后逐段生成漫画画面，插入的照片按原位置生成“实拍插页”，全部段落成功后自动拼接成一条完整视频。")
    body(doc, "运行环境：Windows / macOS / Android / iOS 等具备现代浏览器（Edge、Chrome、Safari）并联网的设备；服务端需 Python 3.13 运行时。")
    pic(doc, "02_home.png", 8.5)

    h1(doc, "二、启动与登录")
    li(doc, "1. 在服务器上进入 backend 目录，执行 python server.py 启动服务；")
    li(doc, "2. 浏览器打开 http://127.0.0.1:8000，首次访问输入访问口令登录（口令在 server.py 中配置）；")
    li(doc, "3. 页面右上角状态灯显示绿色“已连接百炼·真实生成”时，AI 功能可用。")
    pic(doc, "01_login.png", 8.5)

    h1(doc, "三、写日记与标记心情")
    li(doc, "1. 首页点击日期直接写字，点“＋ 加照片”或把照片拖进日记区即可插图（也可 Ctrl+V 粘贴）；")
    li(doc, "2. 选中文字后可用顶部排版菜单设置加粗、字号、字体、颜色和表情；")
    li(doc, "3. 点“保存日记”后这篇日记才正式计入日记本；已保存的日记再修改会自动同步；")
    li(doc, "4. 双击日历上的小脸给当天标记心情，心情会以徽章显示在日记页头。")
    pic(doc, "02_home.png", 8.5)
    pic(doc, "05_mood.png", 8.5)

    h1(doc, "四、日记本管理与日记详情")
    li(doc, "1. “日记本”页按日期倒序展示所有日记，点“选择”可批量删除；")
    li(doc, "2. 点“看全文”进入日记详情：正文可就地修改，每段右侧可删除（6 秒内可撤销），照片可按住拖动换位置，Enter 只在段内换行；")
    li(doc, "3. 页头“心情”徽章可点开重新选择；底部可“改日期”或“删除这篇”。")
    pic(doc, "03_diary_list.png", 8.5)
    pic(doc, "04_entry.png", 8.5)

    h1(doc, "五、创作（方式一）：幻灯片成片")
    li(doc, "1. 首页点“去创作”进入创作页，默认为“幻灯片”方式；")
    li(doc, "2. 系统把日记切成多屏预览，可拖动六点手柄换序、↑↓微调、✕删除，也可再加段落或照片；")
    li(doc, "3. 点“创 作”后本地渲染约 30 秒，输出带字幕、动效、转场与背景音乐的竖屏视频，全程免费。")
    pic(doc, "06_create_slide.png", 8.5)

    h1(doc, "六、创作（方式二）：AI 让日记动起来")
    li(doc, "1. 切到“AI 动起来”，先选一种动画风格（系统会按日记关键词推荐，标“荐”的只是建议）和目标时长；")
    li(doc, "2. 点“生成分镜脚本”，编剧按日记顺序排出漫画格与照片插页；漫画格的描述与字幕可直接修改，也能“换一句”；")
    li(doc, "3. 点“创 作”逐段生成：漫画格以上一格末帧串接保持画风一致，照片格按原位置生成实拍插页；")
    li(doc, "4. 全部段落成功后自动拼接成一条完整竖屏视频（含分格边框、对白框字幕、转场与背景音乐）；任一段失败会标红，单独重试补齐后自动重拼。")
    pic(doc, "07_create_ai.png", 8.5)
    pic(doc, "08_storyboard.png", 8.5)

    h1(doc, "七、我的作品与分享")
    li(doc, "1. “我的作品”展示每次创作的成片卡片，点开进入播放页；")
    li(doc, "2. 播放页可播放、拖动进度条、全屏；右上角可“分享”，支持保存到本地或用微信发给朋友；")
    li(doc, "3. 底部“重新编辑”可回到创作页按当前日记重新出片；删除作品不影响日记。")
    pic(doc, "09_works.png", 8.5)
    pic(doc, "10_work.png", 8.5)

    h1(doc, "八、常见问题")
    li(doc, "· AI 生成一段约 1–4 分钟，一条 15 秒短片（含照片）通常需要几分钟到十几分钟，请耐心等待；")
    li(doc, "· AI 方式按段计费（约 0.3–0.5 元/段，以模型服务实际价格为准），幻灯片方式免费；")
    li(doc, "· 数据保存在本机 SQLite 数据库中，照片与成片保存在 media 目录；")
    li(doc, "· 若页面提示未连接，检查服务端是否启动、口令是否正确。")

    path = os.path.join(OUTDIR, f"{FULL}_用户操作手册.docx")
    doc.save(path)
    print("手册:", path)

# ---------------------------------------------------------------- 3. 填表信息与提交清单
def gen_form():
    doc = new_doc()
    setup_header(doc)
    t = doc.add_paragraph(); t.alignment = WD_ALIGN_PARAGRAPH.CENTER
    set_font(t.add_run(f"{NAME} — 软著申请表填写信息与提交清单"), name="黑体", size=16, bold=True)
    body(doc, "以下字段与“中国版权保护中心”软件著作权登记申请表一一对应，可直接复制。登记口径：个人申请。", size=10.5)

    rows = [
        ("软件全称", NAME),
        ("软件简称", "拾光机"),
        ("版本号", VER),
        ("软件分类", "应用软件"),
        ("开发完成日期", "2026-11-26"),
        ("软件说明（发表状态）", "原创；未发表（发表日期留空）"),
        ("开发方式", "单独开发"),
        ("权利范围", "全部"),
        ("权利取得方式", "原始取得"),
        ("著作权人", f"{AUTHOR}（自然人，居民身份证号按实名填写；国籍：中国）"),
        ("开发的硬件环境", "普通个人计算机（Windows 11 64位，16GB内存，512GB固态硬盘）"),
        ("运行的硬件环境", "具备网络的个人计算机或移动智能终端（内存4GB以上）"),
        ("开发该软件的操作系统", "Microsoft Windows 11 64位"),
        ("软件开发环境／开发工具", "VS Code、Python 3.13、Node.js、Edge 浏览器开发者工具、FastAPI、SQLite"),
        ("该软件的运行平台／操作系统", "Web 浏览器（Windows / macOS / Android / iOS 的现代浏览器，如 Edge、Chrome、Safari）"),
        ("软件运行支撑环境／支持软件", "Python 3.13 运行时、FastAPI、SQLite、ffmpeg、阿里云百炼（通义万相视频生成、Qwen 文本与视觉模型）"),
        ("编程语言", "勾选 JavaScript 与 Python；若无 Python 选项，在“其他语言”框填写 Python"),
        ("源程序量", "7106 行（前端 JavaScript 4783 行 + 后端 Python 2323 行）"),
        ("开发目的", "让普通人不用学剪辑，把每天写下的日记一键变成一支可分享的动画短视频，降低视频创作门槛，让平凡的日子被记住。"),
        ("面向领域／行业", "生活服务 / 个人日记记录与短视频创作 / Web 应用"),
    ]
    tbl = doc.add_table(rows=0, cols=2); tbl.style = "Table Grid"; tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    for k, v in rows:
        r = tbl.add_row().cells
        set_font(r[0].paragraphs[0].add_run(k), size=9, bold=True)
        set_font(r[1].paragraphs[0].add_run(v), size=9)
    tbl.columns[0].width = Cm(4.6); tbl.columns[1].width = Cm(11.8)

    h2(doc, "软件的主要功能（约 620 字，限 500–1300 字）")
    body(doc, "本软件是面向普通人的日记短视频创作工具，核心功能是把用户写下的一天变成一支可分享的动画短视频。1）日记记录：按日期以“文字+照片”块序列混排记日记，支持富文本排版（加粗、斜体、字号、字体、颜色、表情）、回车段内软换行、段落增删撤销与照片拖动排序；日历按月浏览，双击小脸标记当天心情，日记本按日期倒序查看，支持批量删除、修改日期与去年今天回顾。2）幻灯片成片：把日记自动切成多屏画面，本地渲染带推拉动效、字幕、心情色背景与转场的竖屏视频，并合成自研背景音乐，全程不调用生成模型、免费出片。3）AI 动起来：编剧智能体按日记块序生成漫画分镜，卡片上的画面描述与字幕可直接修改、单句镜头可换一句；提供十种动画风格并按日记关键词推荐；生成时漫画格以上一格末帧串接保持画风一致，用户照片按插入位置生成套相纸边框的实拍插页；全部段落成功后本地拼接为一条完整竖屏成片，叠加漫画分格边框、对白框字幕、转场与背景音乐；任一段失败可单独重试，补齐后自动重拼，不产出残片。4）作品管理：一次创作生成一条作品并快照当时的日记与照片，支持播放、进度条拖动、全屏、保存到本地与微信分享，可回到创作页重新编辑。后端采用 FastAPI 与 SQLite，前端为免构建静态页面；调用阿里云百炼的文本、视觉与视频生成模型，密钥仅存服务端配置文件，前端不含密钥。", size=10)

    h2(doc, "软件的技术特点（勾选：人工智能软件；文本框填写）")
    body(doc, "纯前端免构建 Web 应用+FastAPI 后端；编剧智能体按日记块序生成可编辑分镜；通义万相文生/图生视频并以末帧串接保持画风一致；ffmpeg 本地拼接分格边框、对白框字幕、转场与 BGM 成一条完整竖屏成片；“文字+照片”块序列与作品快照数据模型，删改日记不影响已出作品。", size=10)

    h2(doc, "提交材料清单")
    rows2 = [
        ("申请表", "系统在线填写后打印签字（签章页含手抄声明）", "以系统打印为准"),
        ("身份证明文件", f"著作权人 {AUTHOR} 的居民身份证复印件（正反面）", "1 页"),
        ("程序鉴别材料", f"{FULL}_源程序.pdf（前 30 页 + 后 30 页，每页 50 行）", "60 页"),
        ("文档鉴别材料", f"{FULL}_用户操作手册.pdf（不足 60 页整份上传）", "以实际页数为准"),
    ]
    tbl2 = doc.add_table(rows=1, cols=3); tbl2.style = "Table Grid"
    for i, htxt in enumerate(["材料类型", "名称与要求", "页数"]):
        set_font(tbl2.rows[0].cells[i].paragraphs[0].add_run(htxt), size=9, bold=True)
    for a, b, c in rows2:
        r = tbl2.add_row().cells
        for cell, txt in zip(r, (a, b, c)):
            set_font(cell.paragraphs[0].add_run(txt), size=9)

    h2(doc, "提交流程与提醒")
    li(doc, "1. 登录中国版权保护中心登记系统，按上表逐字段填写申请表；")
    li(doc, "2. 上传程序鉴别材料与文档鉴别材料 PDF；")
    li(doc, "3. 打印签章页 → 手抄页面声明 → 手写签名与身份证号 → 扫描上传 → 点“提交”；")
    li(doc, "4. ⚠️ 提醒：签章页手抄声明含“未使用 AI 开发编写代码、撰写文档或生成登记申请材料”条款（2026-03-15 新版申请表新增），签署前请自行确认与实际情况的相符性，后果见声明原文；")
    li(doc, "5. 证书邮寄地址务必填真实可收件地址；审核周期一般为 30–40 个工作日。")

    path = os.path.join(OUTDIR, f"拾光机-软著申请表填写信息与提交清单.docx")
    doc.save(path)
    print("填表清单:", path)

# ---------------------------------------------------------------- 4. 程序设计说明书（备选）
def make_flow(steps, out, w=760):
    from PIL import Image, ImageDraw, ImageFont
    F = lambda s: ImageFont.truetype(r"C:/Windows/Fonts/msyh.ttc", s)
    bh, gap, m = 84, 34, 40
    H = m*2 + len(steps)*bh + (len(steps)-1)*gap + 60
    img = Image.new("RGB", (w, H), "#FAF3E7")
    d = ImageDraw.Draw(img)
    y = m
    for i, s in enumerate(steps):
        kind = s[0]; txt = s[1]
        if kind == "o":   # 普通步骤
            d.rounded_rectangle([60, y, w-60, y+bh], 16, fill="#FFFFFF", outline="#2B2320", width=3)
            fill = "#2B2320"
        elif kind == "d": # 判断
            d.rounded_rectangle([60, y, w-60, y+bh], 16, fill="#FFF3D6", outline="#B8860B", width=3)
            fill = "#7A5200"
        elif kind == "e": # 结果
            d.rounded_rectangle([60, y, w-60, y+bh], 16, fill="#EAF4EA", outline="#3C7A3C", width=3)
            fill = "#24522A"
        f = F(22)
        tw = d.textlength(txt, font=f)
        d.text(((w-tw)/2, y + (bh-30)/2), txt, font=f, fill=fill)
        if i < len(steps)-1:
            d.line([w/2, y+bh, w/2, y+bh+gap], fill="#2B2320", width=3)
            d.polygon([(w/2-9, y+bh+gap-12), (w/2+9, y+bh+gap-12), (w/2, y+bh+gap)], fill="#2B2320")
        y += bh + gap
    img.save(out)
    return out

def gen_design():
    doc = new_doc()
    setup_header(doc)
    t = doc.add_paragraph(); t.alignment = WD_ALIGN_PARAGRAPH.CENTER
    set_font(t.add_run(f"{NAME}{VER} 程序设计说明书"), name="黑体", size=18, bold=True)
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    set_font(p.add_run(f"著作权人：{AUTHOR}    开发完成日期：{FINISH}"), size=11)

    h1(doc, "1  概述")
    body(doc, f"{NAME}采用“免构建前端 + FastAPI 服务端”的轻量架构。前端由 index.html / style.css / app.js 三个静态文件构成，无打包步骤；服务端负责数据存储、外部模型调用与本地视频合成。用户在浏览器中完成写日记、挑风格、改分镜、出片与分享的全部操作。")

    h1(doc, "2  运行环境")
    body(doc, "服务端：Windows / Linux，Python 3.13，依赖 FastAPI、uvicorn、SQLite、Pillow、imageio-ffmpeg（自带 ffmpeg 可执行文件）。客户端：支持 ES2020 的现代浏览器。外部服务：阿里云百炼（文本模型 deepseek 系列、视觉模型 qwen3-vl、视频生成 wan 系列），密钥仅存于服务端 .env 配置文件。")

    h1(doc, "3  总体架构")
    make_flow([
        ("o", "浏览器前端（三文件静态页：日记 / 创作 / 作品）"),
        ("o", "FastAPI 服务端（server.py：鉴权 · 接口 · 编排）"),
        ("o", "数据层 db.py（SQLite：日记块序列 / 作品 / 心情）"),
        ("o", "媒体层 render.py（PIL 画字 + ffmpeg 动效与拼接）"),
        ("o", "外部模型（百炼：编剧 LLM / 看图 VLM / 万相视频）"),
    ], os.path.join(ASSETS, "d_arch.png"))
    pic(doc, "d_arch.png", 11)

    h1(doc, "4  数据结构设计")
    body(doc, "日记以“块序列”存储：一行日记 = 文字块或照片块的有序数组，文字块含纯文本 value 与可选富文本 rich 字段；日期（YYYY-MM-DD）是主键与存储键，心情按天存储。作品（Work）记录一次创作的成片：模式（幻灯片/AI）、风格、时长、成片文件列表，并快照出片那一刻的文字段落与照片，保证后续修改日记不影响已出作品。", size=10)
    body(doc, "主要数据表：diary（date 主键、mood、blocks JSON）、work（作品整表）。前端镜像同一结构存于 localStorage，服务端可达时双向同步。", size=10)

    h1(doc, "5  后端接口设计")
    tbl = doc.add_table(rows=1, cols=3); tbl.style = "Table Grid"
    for i, htxt in enumerate(["接口", "方法", "说明"]):
        set_font(tbl.rows[0].cells[i].paragraphs[0].add_run(htxt), size=9, bold=True)
    apis = [
        ("/auth", "GET/POST", "访问口令登录，签发 30 天 Cookie"),
        ("/api/data", "GET", "拉取全部日记、作品与统计"),
        ("/api/diary/{date}", "PUT/DELETE", "保存或删除某天日记（块序列）"),
        ("/api/works", "PUT", "整表替换作品列表"),
        ("/api/photo", "POST", "照片上传，存 media/uploads"),
        ("/api/storyboard", "POST", "编剧智能体：日记块序列 → 分镜脚本"),
        ("/api/photo/plan", "POST", "视觉模型看图写运镜与排除词"),
        ("/api/video/t2v", "POST", "文生视频（万相），返回任务号"),
        ("/api/video/i2v", "POST", "图生视频（照片当首帧），支持保真/串接预设"),
        ("/api/video/task/{id}", "GET", "轮询任务状态，完成后自动下载"),
        ("/api/video/frame", "POST", "抽取片段末帧，供下一段首帧串接"),
        ("/api/video/stitch", "POST", "拼接引擎：分格边框/相纸/字幕/转场/BGM → 一条成片"),
        ("/api/render/slide", "POST", "幻灯片成片（本地渲染，免费）"),
    ]
    for a, b, c in apis:
        r = tbl.add_row().cells
        for cell, txt in zip(r, (a, b, c)):
            set_font(cell.paragraphs[0].add_run(txt), size=9)

    h1(doc, "6  关键流程")
    make_flow([
        ("o", "进入创作页 · 选择“AI 动起来”与风格"),
        ("o", "编剧智能体按日记块序生成分镜（可编辑）"),
        ("o", "逐段串行生成：漫画格接上一格末帧 / 照片格原图"),
        ("d", "全部段落成功？"),
        ("e", "拼接引擎合成一条竖屏成片（边框+字幕+转场+BGM）"),
        ("e", "存入“我的作品”，可播放 / 分享 / 重编辑"),
    ], os.path.join(ASSETS, "d_ai.png"))
    h2(doc, "6.1  AI 出片流程")
    pic(doc, "d_ai.png", 10)
    make_flow([
        ("o", "用户写日记 / 加照片 / 标心情"),
        ("o", "400ms 防抖落库（localStorage + SQLite 双写）"),
        ("o", "点“保存日记”计入日记本与日历标记"),
        ("d", "服务端可达？"),
        ("e", "是：双向同步，本地为服务端镜像"),
        ("e", "否：本地暂存，恢复连接后自动补推"),
    ], os.path.join(ASSETS, "d_save.png"))
    h2(doc, "6.2  日记保存与同步流程")
    pic(doc, "d_save.png", 10)
    make_flow([
        ("o", "幻灯片模式：日记块 → 分屏预览（可拖动增删）"),
        ("o", "PIL 逐屏画字（按屏幕宽度断行、心情色背景）"),
        ("o", "ffmpeg 生成推拉动效与转场"),
        ("o", "混入自研 BGM（正弦合成，免版权）"),
        ("e", "输出一条竖屏 mp4（H.264+AAC）"),
    ], os.path.join(ASSETS, "d_slide.png"))
    h2(doc, "6.3  幻灯片渲染流程")
    pic(doc, "d_slide.png", 10)

    h1(doc, "7  安全与权限设计")
    body(doc, "访问口令鉴权（Cookie 30 天）；所有生成接口仅在服务端持有密钥，前端不含任何密钥；媒体文件访问限定在 media 目录内并做路径越权防护；视频任务号与用户会话绑定。", size=10)

    h1(doc, "8  测试情况")
    body(doc, "自动化回归共 469 项断言（8 套 jsdom 测试：核心流程 / 日历 / 作品 / 日记 / 保存 / 详情编辑 / 分镜链路），全部通过；真机 Edge 走查核心界面；拼接引擎以真实生成片段端到端验证（60 秒成片，抽帧核对边框、字幕与相纸效果）。", size=10)

    path = os.path.join(OUTDIR, f"{FULL}_程序设计说明书.docx")
    doc.save(path)
    print("设计说明书:", path)

# ----------------------------------------------------------------
if __name__ == "__main__":
    gen_src()
    gen_manual()
    gen_form()
    gen_design()
    print("全部完成 ->", OUTDIR)
