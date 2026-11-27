# 拾光机（Shiguangji）项目交接说明

「拾光机」= 写一篇日记 → 变成一支**动画短片**（两种方式：本地幻灯片合成 / AI 让照片动起来）。
前端为粘土风静态页（三个文件，无构建工具），后端为 FastAPI + SQLite，调用阿里云百炼的编剧模型、视觉模型与视频生成。

> 插画组图 / 朋友圈文案两条「吃」已在 v2.1 砍掉（UI、结构、假数据一并清干净）。
> 当前流程：**写日记 → 选成片方式 → 进入创作 → 改分镜/分屏 → 点「创 作」**。

## 文件结构

```
shiguangji-app/
├── index.html          # 只放标记（约 11KB）
├── style.css           # 全部样式（约 36KB）
├── app.js              # 全部前端逻辑（约 90KB，经典脚本，顺序敏感）
├── styles/             # 动画风格示例图（吉卜力/皮克斯/水墨/新海诚）
├── media/              # 照片上传（media/uploads/）与生成的 mp4（可清空）
├── data/               # SQLite 库 shiguangji.db（日记块序列、心情、作品）
└── backend/
    ├── server.py       # FastAPI 后端（接口）
    ├── db.py           # SQLite 数据层
    ├── render.py       # 幻灯片渲染（PIL 画字 + ffmpeg 动效）
    ├── requirements.txt
    └── .env            # API Key / 模型名配置（内含密钥，注意保密！）
```

## 快速启动

```bash
cd shiguangji-app/backend
pip install -r requirements.txt
python server.py
# 然后浏览器打开 http://127.0.0.1:8000
```

- 局域网访问口令：`8888`（见 server.py 中 `ACCESS_CODE`）
- `.env` 留空时会自动读取 `~/.claude/settings.json` 里的 Key

## 后端要点（backend/server.py）

- `/api/storyboard`：编剧 Agent，LLM = `deepseek-v4-flash-0731`（百炼 anthropic 端点 + compatible-mode 双通道）。返回只有 `analysis / shots / why`（插画与朋友圈文案已从 prompt 里删掉）
- `/api/photo/plan`：看图写运镜，VLM = `qwen3-vl-plus`。只描述照片里看得见的东西，返回 `visible / absent / prompt`；`absent` 同时用作 `negative_prompt` 与界面提示
- `/api/render/slide`：幻灯片成片（纯本地，不调生成模型，0 元）；`dry_run:true` 只算时长
- `GET /api/data`、`PUT /api/diary/{date}`、`PUT /api/works`、`POST /api/import`：SQLite 数据接口（`backend/db.py`）。**`date` 是 `YYYY-MM-DD`**，不是「几号」——老库（`diary.day INTEGER`）在第一次连接时自动重建表迁移，见 `db.py::_migrate()`
- `/api/photo`：照片上传（multipart），存到 `media/uploads/`，返回 `/media/uploads/xxx.jpg`
- `/api/video/t2v`：文生视频，模型 `wan2.5-t2v-preview`
- `/api/video/i2v`：图生视频，模型 `wan2.6-i2v-flash`；`image` 可传 `/media/uploads/xxx.jpg`、公网 URL 或 `data:image/...;base64,...`，后端会把本地文件读成 base64（万相不需要图床）
- `/api/video/i2v` 支持 `"dry_run": true`：只回请求体、不下单，用来免费自检
- `/api/video/task/{id}`：轮询任务状态，完成后自动下载 mp4 到 `../media/`
- `/auth`：口令登录，cookie `sgj_auth` 30 天
- ⚠️ 坑：deepseek-v4-flash 是推理模型，`max_tokens` 必须给够（当前 4000），否则只输出思考过程没有正文
- ⚠️ 坑：万相 `img_url` 三种输入（公网 URL / `file://` / `data:image/...;base64,`），20MB 上限，PNG **不能带透明通道**；后端用 Pillow 统一转 JPEG（长边 2000、质量 88）
- ⚠️ 坑：图生视频的输出比例跟着首帧图走，想要竖屏 9:16 得先裁成竖图
- ⚠️ 坑：`wan2.6-i2v-flash` **只支持 720P / 1080P**，传 480P 任务能创建但会 FAILED（"resolution 480P is not supported"）；后端已在本地拦截，直接返回 400
- ⚠️ 坑：`/api/health` 只代表 Key 非空，**不代表 Key 有效**；判断真实可用要调 `/api/check`（分别探对话与视频两路鉴权）
- ⚠️ 坑：视觉模型名要按这把 Key 的权限选。`qwen-vl-max-latest` 403、`qwen-vl-plus` 404，只有 `qwen3-vl-plus` 可用（见 `03-踩坑与约束.md` V2-25）

## 前端要点（index.html + style.css + app.js）

- 设计系统：奶油底 `#FAF3E7`、3px 深棕黑描边、28px 大圆角、6px 错位实心阴影（粘土动画风）
- 页面切换：`switchView(v)`，home / **create（创作页）** / diary（日记本）/ **entry（日记详情）** / works（我的作品）/ **work（作品播放页）**
- 核心数据：`BLOCKS`（当天有序块序列：文字与照片混排，`localStorage sgj_blocks` + 服务端 SQLite）、`DIARIES`（纯文本视图，由 blocks 推导）、`SAVED`（**已保存名单**，`sgj_saved`）、`SHOTS`（分镜）、`WORKS`（一次创作 = 一条作品，带 `id` / `mode` / `snapDiary` / `snapPhotos`）
- 日记的产生（D-13）：正文里写的**只是草稿**，点「保存日记」才 `SAVED.add(selKey)` 并推后端。**两个判断别混用**——`dayHasContent(k)` 只回答「有没有字/图」，`hasEntry(k)` 才回答「算不算一篇」（`SAVED` 里有 且有字/图/心情）。日历绿点、本月进度、最近、日记本、去年今天全走 `hasEntry`。已保存的日记再编辑直接同步（改一个字不必再点保存）；标心情是例外，主动点选即落成一篇
- ⚠️ 坑：`blocksOf()` 以前会 `BLOCKS[day] = out`（读取路径偷偷写存储），导致「点开某天 / 看一条作品 → 之后任意一次自动保存」就凭空多一篇空日记。现在它是 `readBlocks` 的别名（**只读**），要改内容用 `editBlocks(day)`（V2-38 / V2-39）
- 日历：只有三个量——`TODAY`（零点 Date）、`calYM`（左栏正在看的月份）、`selKey`（选中的那天 `'YYYY-MM-DD'`）。**所有日期相关的显示都从它们算**：`renderCalHead/renderDays/renderMonthProgress/renderTopDate/renderRecents/renderLastYear`。换天只有一个入口 `selectKey(k)`；翻月 `shiftMonth(±1)` 只改 `calYM`，不动选中（不进未来月）。红色只留给「今天」，选中是深色外框
- ⚠️ 「这天有没有内容」要用 `dayHasContent(k)` / `textOf(k)`，别直接读 `DIARIES[k]`：启动瞬间 `BLOCKS` 已有数据、`DIARIES` 还没推导出来（V2-32）
- ⚠️ 日期就是存储键：`BLOCKS / DIARIES / moodByDay / WORKS.date` 全是 `'YYYY-MM-DD'`。往 `getDate()` 上写数据，翻月就会串（V2-30）。旧 localStorage 的「几号」键由 `migrateDayKeys()` 按当月还原
- 创作页两套渲染：
  - 幻灯片 → `renderScreenList()` 按块列「分屏预览」。每段有六点手柄（pointer 拖拽换序）、`↑ ↓ ✕`；底部「＋ 加一段文字 / ＋ 加一张照片」；删段后状态条浮出「撤销」（单步，`Ctrl/⌘+Z` 同效）。结构改动统一走 `commitSlide()`：滤空段 → 首页正文同步 → 落库 → 重画
  - AI → **选风格 → 选时长 → 点「生成分镜脚本」**（`ensureStoryboard(true)`，重复点=重排）→ `renderShots()` 卡片（**漫画格 / 实拍插页**两种：漫画格描述/字幕可改、只有一个「换一句」；实拍插页带照片缩略图、没有「换一句」）→ 点「创 作」**逐段串行**：漫画格抽上一格末帧当首帧（i2v + `fidelity=continue`）、照片格用原图（strict）→ **全部成功**才 `POST /api/video/stitch` 本地拼成**一条** mp4（分格边框 + 对白框字幕 + 转场 + BGM）。任一段失败标红可单段重试，补齐后自动重拼；没有残片（D-16）
- 风格网格：`STYLES` 10 种，一行 6 格，**只在创作页的 AI 模式出现**。`currentStyle` 初值是 `''`（未选）；`recommendStyle()` 按日记关键词打分给出推荐，只挂「荐」角标、**不写进 `currentStyle`**，必须用户自己点
- 时长（10/15/30/60 秒）与风格同块，`#durRow`；`boardKey = 日期|风格|时长`，任一变化 → 主按钮变红「按新风格重新生成 ↺」
- 播放器：`#seekTrack` 真进度条，`timeupdate` 画填充、pointer 拖拽 seek、`#playBtn` 真播停；没出片时 `.novideo` 只显示不响应
- 创作页（AI）顶部「日记与照片」：`renderDiaryEdit()` 把 `BLOCKS` 渲染成紧凑块列表（照片行带「首帧」标签、每行右侧 ✕）。改字/加段/加照片/删段都走 `commitSlide()`，所以首页正文同步；收起状态记在 `diaryOpen`，收起时摘要后带第一句预览
- `boardKey = 日期|风格|时长|contentSig()`：**内容指纹不能省**——分镜是照着某一版日记排的，改了字不重算就发现不了。`staleReason()` 返回 `day/style/dur/text`，按钮文案据此说人话
- 导航：`switchView(v)` 共六页（home / create / diary / entry / works / work）。三条路各有「记忆」：**创作页算「首页」这一路的下一层**（`homeTabSub`）、**播放页算「我的作品」的下一层**（`worksTabSub`）、**详情页算「日记本」的下一层**（`diaryTabSub`）。这三个变量只被「上一层」和「本层」赋值，去别的页不碰，所以点回某个 tab 能落回离开时那一层；已在最外层再点该 tab 才是退回列表。当前页由 `currentView` 记着
- 作品：一条作品 = 一次创作，**自带素材快照**（`snapDiary` 文字段落数组 / `snapPhotos` `[{src,name}]`），出片那一刻拷一份，之后改日记、删照片都不影响它。`id` 由前端生成（`w-…`），因为后端整表替换会重排 rowid。老作品没有快照 → `workMaterial()` 按当天日记现取，并挂「老作品 · 按当天日记现取」标签（不冒充快照）
- 播放页（`renderWorkPage`）：左 9:16 画框用**原生 `controls`**（要能全屏、长按保存，自己画的进度条做不到）；多镜时 `#workSegs` 出「第 N 镜」；右栏三块素材 + 元信息；底部 sticky 操作条。片子地址失效时 `onerror` 写「这段片子打不开了」，不留黑屏
- 作品页页头：`[成片方式] [分享] [删除]` 在 `.wk-head-acts`（右上角），底部 `.wk-bar` 只剩「重新编辑 →」。删除走 `askConfirm` → 从 `WORKS` 滤掉 → `saveWorks()` 整表推后端 → 回列表
- 分享（`openShareMenu`）：菜单**只有两项**——`保存到本地`（fetch → blob → `a[download]`）/ `用微信发给朋友`。后者先探 `navigator.canShare({files})`：支持就 `navigator.share()` 弹系统分享面板（面板里选微信 = 进微信「发送给」）；不支持就先把文件下下来，再弹「最后一步：发到微信」三步图（`showSaveGuide(reason, 'wechat')`，按 `pointer:coarse` 分手动/桌面）。**网页没有「直接打开微信联系人列表」的能力**，菜单底部常驻一句说明，不摆假按钮
- 日记详情页（`renderEntryPage`）：**读改合一**（D-14 / D-15）。正文按块渲染成一行行 `contenteditable`（`.en-p`），点进去就改，停下 0.4 秒自动落库并回显「改动已存」；**Enter 只在当前这一段里换一行**（软换行，不新起一段，见 V2-43）；每段右侧有删除按钮（hover 出现，删完 6 秒内可撤销）；照片行三个动作「看大图 / 换一张 / 删掉」，左上角「⠿」按住能上下拖到别的位置（键盘 ↑ ↓ 同效）；**页头的心情徽章就是按钮**，点开和首页同一个心情面板。下方「＋ 写一段」「＋ 加一张照片」，照片可直接拖进那块区域；顶部一行排版菜单（见下条）。底部三个动作——**去首页出片 →** / 改日期 / 删除这篇。改日期弹 `input[type=date]`（`max` = 今天），三条校验：格式 / 不能未来 / 目标那天不能已有日记；`moveEntry(from,to)` 块序列与心情一起搬，旧行 `DELETE`、新行 `PUT`。离开这一页时 `flushEntryEdit()` 会收尾：清空空段落、（字和图都清空且无心情的）整篇从日记本移除、并把首页正文按新内容重画
- 排版菜单（D-14）：`mountRichBar(容器, 取编辑器)` 挂两处——首页 `#homeTools`、详情页 `#entryTools`。按钮：B / I / U / S｜字号 5 档｜字体 5 种｜颜色 6 色｜表情 48 个｜清格式。实现走 `document.execCommand` + `styleWithCSS=true`（见 V2-40）；按钮必须在 `pointerdown` 里 `preventDefault()`，否则焦点被抢走、选区消失、命令落空
- 富文本的存法（D-14）：文字块多一个**可选** `rich` 字段（清洗过的 HTML），`value` 仍是纯文本，两者由 `setBlockRich()` 一次写入。字数、分镜、AI 提示词、作品快照、视频字幕全部只读 `value` —— `<b>` 不会被当成三个字。**排版不进成片**：服务端渲染按 `value` 出字，没有字体族可挑。渲染入口只有一个 `richHtmlOf(b)`，清洗白名单在 `cleanRichHtml()`（标签 10 个、样式 8 种，块级压 `<br>`，`url()` 一律砍）
- ⚠️ 坑：`serializeDiary()` 必须**递归**找照片胶囊。全选加粗时照片会被 `<span>` 包住，只遍历顶层就会把它当文字、把文件名存成正文（V2-41）
- ⚠️ 坑：`DIARIES[k]` 是 `BLOCKS[k]` 的影子，`readBlocks()` 在块序列缺失时会拿它派生。**每个写块的地方都要重算它**，否则清空的日记会被影子「复活」（V2-42）
- 批量删除（`picking` + `picked` 集合）：日记本「选择」进模式，底部浮条「已选 N 篇 / 全选 / 取消 / 删除这 N 篇」。删除走 `removeEntry()`：`BLOCKS` / `DIARIES` / `moodByDay` 三处一起清 + `SAVED.delete` + `DELETE /api/diary/{date}`
- 日记本的「增」：页头「＋ 写一篇」→ 回今天、光标落进正文；今天已有日记则提示「想记别的日子点日历挑一天」。日记本的键来源是 `entryKeys()`（`BLOCKS` + `moodByDay` + `SAVED` 三处合并再过滤 `hasEntry`），只遍历 `BLOCKS` 会漏掉「只有心情」的那天
- 照片：点「+ 加照片」/ 拖进日记区 / `Ctrl+V` 直接粘；行内胶囊节点（不显示原图），悬停出小预览，拖动时显示插入位置光标
- `API_BASE` 自动判断：`file://` 打开 → `127.0.0.1:8000`；同源 → 相对路径
- `REAL_MODE` + 顶栏 `.api-pill` 状态灯：绿 = 后端在线，可真实生成
- ⚠️ 坑：`.workbench` 栅格列必须用 `minmax(0,1fr)` 而非 `1fr`，否则轮播卡片会把页面撑宽。**同样的坑在日历上又踩了一次**：`.days` 用 `repeat(7,1fr)` 时，每格 31px 小圆的最小宽度把 7 列撑到 295px（容器只有 250px），最右一列被裁、十月 31 号点不到。等分网格一律 `repeat(n,minmax(0,1fr))`，表头和网格用同一套 `gap`（V2-31）
- ⚠️ 坑：照片区代码在 `API_BASE` 声明之前执行，拼图片地址必须用 `photoSrc()`，不能直接用 `API_BASE`（TDZ）
- ⚠️ 坑：**初始化调用链上的工具函数一律用 `function` 声明**。`refreshStaleChip() → updatePreviewCaption() → fmtSec()` 这条路踩过一次 `const` 箭头函数的死区，表现是「全站按钮失效」（V2-23）
- ⚠️ 坑：小字号中文标签别用 `font-weight:700`。主字体幼圆只有一档字重，加粗是浏览器合成的，13px 下会出现「一片深一片浅」（V2-26）
- ⚠️ 坑：分镜是手动生成的，**跨天必须显式清 `SHOTS`**。以前 `openCreate()` 进页自动重排顺手兜了跨天/跨风格/空日记三条底，改成手动后没人兜（V2-27）
- ⚠️ 坑：新加的空段落带 `draft:true`，**只在内存里**。它的 value 本来就是 `''`，所以 blur 时的判空必须排在「值没变就 return」之前，否则空白卡片永远收不起来（V2-28）
- ⚠️ 坑：**两个视图不能同时渲染同一份草稿**。`syncSlideViews()` 以前无条件画分屏、AI 模式再补画日记区，两份草稿各有一个 `setTimeout` 去 `focus()`，后一个顶掉前一个 → `blur` → 命中「空白草稿」→ 刚加的段落被自己删掉。真浏览器没炸只因为另一份在 `display:none` 里（V2-29）
- ⚠️ 坑：创作页加照片**不要**复用首页的 `insertPhotoNode()`。那个函数按 `savedRange` 插进 `#diaryText`，在创作页焦点不在正文里，会插到上次的光标位置。走 `photoTarget='create'` 分支 push 到块末尾
- ⚠️ 坑：主操作按钮不要放 `position:sticky; bottom:0` 的浮条，会压住最后一屏的按钮（V2-24）
- ⚠️ 坑：**新增 DOM id 前先 `grep` 一遍**。批量操作条的 id 一开始写成 `pickBar`，跟日历「本月已拾起」的进度条 `<i id="pickBar">` 撞了，`getElementById` 永远只返回先出现的那个 → 浮条永远不出现。jsdom 里同样的骗局：断言「底部条出现」量到的是进度条，照样通过（V2-34）
- ⚠️ 坑：`contenteditable` 没有 `setSelectionRange`（真浏览器也没有），放光标要用 `Range + Selection`（V2-35）
- ⚠️ 坑：全局 `window.addEventListener('error', ..., true)` 会收到 `<img>/<video>` 的资源错误（有 `target`、没 `message`），不排除的话红条会写「页面脚本出错: undefined」（V2-36）
- ⚠️ 坑：`blocksOf()` 只要被看一眼就会写下 `BLOCKS[day] = []`。存盘前用 `pruneEmptyDays()` 扫掉「没字没图没心情」的日子，否则服务端会攒空日记；「删到空」要改走 `DELETE` 而不是 `PUT` 一行空记录（V2-37）

## 待办 / 可继续的方向

- **完整真实链路没整跑过一遍**：拼接引擎（D-16）用假片段 + 历史真实片段端到端验证过，但「写日记 → 分镜 → 逐段生成 → 拼一条」的**全真实**链路还没烧 API 跑完（一次约 5–20 分钟）
- 照片→动画风格（图生图）还没接：照片格刻意保真（相纸边框实拍插页）；要「整条都漫画化」需先接图生图，但人脸会走样
- 逐段串行是首帧串接的代价：15 秒 + 2 张照片约 5–20 分钟；并行需要放弃段间首帧依赖（画风一致性会掉）
- 改日记日期不联动作品的日期：作品记的是「出片那一刻」，挪了日记它仍写原日期（快照语义，要不要改还没定）
- media 文件夹的视频没有清理机制
- **草稿没有清理入口**：写了半篇没保存就再也不回来的那种，内容会一直留在 `sgj_blocks` 里（日记本看不到、日历没标记、只有点回那天才出现）；暂时没有「丢弃草稿」的操作
- **排版只活在界面上**：日记里的粗体/字号/字体不会进视频和幻灯片（服务端用 PIL 画字，没有字体族）。如果答辩要展示「排版进成片」，得先给 `render.py` 装字体并支持行内样式
- **详情页的拖拽只在「行之间」**：照片能拖到任意两段之间，不能拖进某一段的文字流里（块序列模型下，照片本来就是独立一行）
- 表情只有 48 个固定项，没有「最近用过」，面板超过 198px 高要滚动
- 微信分享依赖 `navigator.share`：桌面 Chrome 只能「下载 + 拖进聊天框」，真机微信面板没条件实测
- 打包成桌面应用 / 小程序的可能性

## 相关文档（同批交付）

- `拾光机_方案文档.md`：架构 / 算法 / prompt / 两周排期
- `拾光机_JTBD需求分析.md`：JTBD 需求分析
- `发圈配乐官_方案文档.md`：早期方案（已合并进拾光机）
