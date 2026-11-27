/* 拾光机 · 前端主脚本
   从 index.html 内联脚本抽出，2026-11-25
   注意：本文件是经典脚本（非 module），顶层声明与内联时同一作用域，
   只能整体按顺序加载，不要调换 <script> 顺序。 */

  /* 兜底：初始化若抛错，顶部显示红条，避免「按钮全都点不动」但无任何提示。
     注意排除「资源加载失败」：<img>/<video> 的 src 打不开也会冒到这里（捕获阶段），
     但这类事件有 target、没有 message。作品页一屏七八张图，缺一张就弹「页面脚本出错」
     会把人吓走 —— 那不是脚本的错。 */
  window.addEventListener('error', ev => {
    try{
      if(ev.target && ev.target !== window && !ev.message) return;
      let bar = document.getElementById('errBar');
      if(!bar){
        bar = document.createElement('div');
        bar.id = 'errBar';
        bar.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:9999;padding:10px 44px 10px 14px;'
          + 'background:#C0392B;color:#fff;font:12px/1.5 system-ui,sans-serif;word-break:break-all;';
        const x = document.createElement('button');
        x.textContent = '×';
        x.style.cssText = 'position:absolute;right:8px;top:6px;border:0;background:none;color:#fff;font-size:18px;cursor:pointer;';
        x.onclick = () => bar.remove();
        bar.appendChild(document.createElement('span'));
        bar.appendChild(x);
        document.documentElement.appendChild(bar);
      }
      bar.firstChild.textContent = '页面脚本出错（功能会失效）：' + (ev.message || ev.error) + ' @' + (ev.lineno || '') + ':' + (ev.colno || '');
      console.error('[拾光机] 未捕获错误', ev.error || ev.message);
    }catch(e){}
  }, true);

  /* ===== 心情数据（手绘表情） ===== */
  const MOODS = {
    '心累':{color:'#B8A894',face:'<circle cx="15" cy="16" r="3.4" fill="#2D2A26"/><circle cx="37" cy="16" r="3.4" fill="#2D2A26"/><path d="M9 8 q6 -4 12 0" stroke="#2D2A26" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M31 8 q6 -4 12 0" stroke="#2D2A26" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M16 32 q10 4 20 -2" stroke="#2D2A26" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M43 10 q5 7 0 11 q-4 -5 0 -11" fill="#7FC4E0" stroke="#2D2A26" stroke-width="1.6"/>'},
    '生气':{color:'#E85D4A',face:'<path d="M9 11 l10 5" stroke="#2D2A26" stroke-width="2.6" stroke-linecap="round"/><path d="M43 11 l-10 5" stroke="#2D2A26" stroke-width="2.6" stroke-linecap="round"/><circle cx="16" cy="21" r="3.2" fill="#2D2A26"/><circle cx="36" cy="21" r="3.2" fill="#2D2A26"/><path d="M16 34 q8 -6 20 0" stroke="#2D2A26" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M45 4 l4 4 m0 -4 l-4 4" stroke="#2D2A26" stroke-width="2.2" stroke-linecap="round"/>'},
    '兴奋':{color:'#F5C842',face:'<path d="M10 18 q5 -7 11 0" stroke="#2D2A26" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M31 18 q5 -7 11 0" stroke="#2D2A26" stroke-width="2.6" fill="none" stroke-linecap="round"/><ellipse cx="26" cy="30" rx="8" ry="7" fill="#2D2A26"/><path d="M46 6 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 z" fill="#F4B942" stroke="#2D2A26" stroke-width="1.5"/>'},
    '烦躁':{color:'#8B8FC7',face:'<path d="M11 16 h9 M32 16 h9" stroke="#2D2A26" stroke-width="2.6" stroke-linecap="round"/><path d="M11 20 h6 M34 20 h6" stroke="#2D2A26" stroke-width="2" stroke-linecap="round"/><path d="M15 32 q5 4 10 0 q5 -4 10 0" stroke="#2D2A26" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M6 4 q4 5 1 9 M10 2 q4 5 1 9" stroke="#2D2A26" stroke-width="2" fill="none" stroke-linecap="round"/>'},
    '心动':{color:'#F58FB1',face:'<path d="M16 12 c-3 -5 -11 -2 -8 4 c2 4 8 6 8 6 c0 0 6 -2 8 -6 c3 -6 -5 -9 -8 -4z" fill="#E85D4A" stroke="#2D2A26" stroke-width="1.6"/><path d="M36 12 c-3 -5 -11 -2 -8 4 c2 4 8 6 8 6 c0 0 6 -2 8 -6 c3 -6 -5 -9 -8 -4z" fill="#E85D4A" stroke="#2D2A26" stroke-width="1.6"/><path d="M16 30 q9 8 20 0" stroke="#2D2A26" stroke-width="2.6" fill="none" stroke-linecap="round"/>'},
    '平静':{color:'#93C57C',face:'<path d="M11 17 h9 M32 17 h9" stroke="#2D2A26" stroke-width="2.6" stroke-linecap="round"/><path d="M18 31 h16" stroke="#2D2A26" stroke-width="2.6" stroke-linecap="round"/>'},
    '开心':{color:'#F2A65E',face:'<path d="M10 17 q5 -7 11 0" stroke="#2D2A26" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M31 17 q5 -7 11 0" stroke="#2D2A26" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M14 28 q11 10 24 0 q-11 4 -24 0" fill="#2D2A26"/><circle cx="9" cy="26" r="3" fill="#F7A8B8" opacity=".9"/><circle cx="43" cy="26" r="3" fill="#F7A8B8" opacity=".9"/>'},
    '伤心':{color:'#8FC3E8',face:'<path d="M10 15 q5 5 11 0" stroke="#2D2A26" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M31 15 q5 5 11 0" stroke="#2D2A26" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M17 33 q9 -5 18 1" stroke="#2D2A26" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M14 20 q4 8 0 12 q-4 -5 0 -12" fill="#7FC4E0" stroke="#2D2A26" stroke-width="1.5"/><path d="M38 20 q4 8 0 12 q-4 -5 0 -12" fill="#7FC4E0" stroke="#2D2A26" stroke-width="1.5"/>'}
  };
  const MOOD_LIST = ['心累','生气','兴奋','烦躁','自定义','心动','平静','开心','伤心'];

  /* ===== 日历 + 心情标记 =====
     这里以前写死了「十一月 2026」「今天 = 5 号」和 11.3 / 11.4 两条示例，
     换台机器、换个月就全对不上。现在只认真实日期，三个量推一切：

       TODAY     今天（Date，取零点，便于比较）
       calYM     左栏正在看哪个月 {y, m}（m 从 0 开始，和 Date 一致）
       selKey    当前选中哪天，存储键统一 'YYYY-MM-DD'

     用「年月日」当键还有一个好处：跨月不会串。以前只存「几号」，
     10 月的 5 号和 11 月的 5 号在库里是同一条记录。 */
  const daysEl = document.getElementById('days');
  const WEEK_CN = ['周日','周一','周二','周三','周四','周五','周六'];
  const MONTH_CN = ['一月','二月','三月','四月','五月','六月','七月','八月','九月','十月','十一月','十二月'];
  const MOOD_COLORS = {'治愈':'#9ECB8B','开心':'#F2A65E','兴奋':'#F5C842','平静':'#7FC4E0','疲惫':'#D9D2C4','难过':'#B4A7D6','燃':'#FF7A59','心累':'#B8A894','生气':'#E85D4A','烦躁':'#8B8FC7','心动':'#F58FB1','伤心':'#8FC3E8'};

  /* 必须是函数声明：下面加载存档、渲染日历时就要用，写成 const 会踩暂时性死区（V2-01） */
  function dateKey(d){ return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
  function isDateKey(k){ return /^\d{4}-\d{2}-\d{2}$/.test(String(k || '')); }
  function keyToDate(k){
    const p = String(k || '').split('-').map(Number);
    if(p.length !== 3 || p.some(n => !Number.isFinite(n))) return null;
    return new Date(p[0], p[1] - 1, p[2]);
  }
  function dayStart(d){ return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function monthDays(y, m){ return new Date(y, m + 1, 0).getDate(); }   /* m 从 0 开始 */
  function mdLabel(k){ const d = keyToDate(k); return d ? `${d.getMonth() + 1}月${d.getDate()}日` : ''; }
  /* 跨年的日期带上年份：不加的话「11月5日」分不清是今年还是去年 */
  function mdLabelY(k){
    const d = keyToDate(k);
    if(!d) return '';
    return (d.getFullYear() !== TODAY.getFullYear() ? d.getFullYear() + '年' : '')
      + `${d.getMonth() + 1}月${d.getDate()}日`;
  }

  const TODAY = dayStart(new Date());
  const TODAY_KEY = dateKey(TODAY);
  let calYM = {y: TODAY.getFullYear(), m: TODAY.getMonth()};
  let selKey = TODAY_KEY;
  const moodByDay = {};             /* 'YYYY-MM-DD' → 心情标签 */

  /* ===== 「这篇算不算日记」的唯一开关 =====
     SAVED 里有的日期才是日记本里的一篇；只写了几句没点「保存日记」的，
     只是这一天的草稿，日历不长绿点、日记本里也没有它。

     以前没有这一层，「blocks 里有内容」就等于「有日记」，于是：
     点开某天、看一条作品（会顺手读那天的素材），只要任何一个保存动作路过，
     那天就凭空多出一篇空日记 —— 用户原话是「点一个视频预览都会创建日记」。
     把「有没有内容」和「算不算一篇」拆开，这类副作用就没了。 */
  let SAVED = new Set();

  function faceSvg(mood){
    const alias = {'治愈':'开心','疲惫':'心累','燃':'兴奋','难过':'伤心'};
    const key = MOODS[mood] ? mood : (alias[mood] || '平静');
    return MOODS[key].face;
  }

  /* ---------- 左栏：日历头 / 月历 / 本月进度 / 最近 / 去年今天 ---------- */
  function renderCalHead(){
    const t = document.getElementById('calTitle');
    if(t) t.textContent = `${MONTH_CN[calYM.m]} ${calYM.y}`;
    /* 未来没有日记可写，就不给看下个月 —— 按钮直接变灰，比点了没反应清楚 */
    const atNow = calYM.y === TODAY.getFullYear() && calYM.m === TODAY.getMonth();
    const next = document.getElementById('calNext');
    if(next){
      next.disabled = atNow;
      next.title = atNow ? '已经是最新的一个月' : '看下一个月';
    }
    const prev = document.getElementById('calPrev');
    if(prev) prev.title = '看上一个月';
  }

  /* 本月写完几天：按当前显示的月份算，不是按今天所在月 */
  function monthPicked(y, m){
    let n = 0;
    for(let i = 1; i <= monthDays(y, m); i++){
      if(hasEntry(`${y}-${pad2(m + 1)}-${pad2(i)}`)) n++;
    }
    return n;
  }

  function renderMonthProgress(){
    const total = monthDays(calYM.y, calYM.m);
    const n = monthPicked(calYM.y, calYM.m);
    const pc = document.getElementById('pickCount'), pb = document.getElementById('pickBar');
    if(pc) pc.textContent = `${n} / ${total} 天`;
    if(pb) pb.style.width = Math.max(4, Math.min(100, n / total * 100)) + '%';
  }

  function renderDays(){
    daysEl.innerHTML = '';
    const total = monthDays(calYM.y, calYM.m);
    /* 1 号不一定是周日：前面补空格子，否则整月的星期都错位 */
    const lead = new Date(calYM.y, calYM.m, 1).getDay();
    for(let i = 0; i < lead; i++){
      const pad = document.createElement('div');
      pad.className = 'day blank';
      daysEl.appendChild(pad);
    }
    for(let i = 1; i <= total; i++){
      const date = new Date(calYM.y, calYM.m, i);
      const key = dateKey(date);
      const mood = moodByDay[key];
      const locked = date > TODAY;
      const wrote = hasEntry(key);
      const d = document.createElement('div');
      d.className = 'day'
        + (key === selKey ? ' selected' : '')
        + (mood ? ' has-mood' : '')
        + (locked ? ' locked' : '')
        + (key === TODAY_KEY ? ' today' : '')
        + (wrote ? ' wrote' : '');
      d.dataset.key = key;
      d.innerHTML = mood
        ? `<span class="bub"><span class="face"><svg viewBox="0 0 52 44">${faceSvg(mood)}</svg></span></span><span class="num">${i}</span>`
        : `<span class="bub"><span class="num inbub">${i}</span></span>`;
      if(mood){
        const bub = d.querySelector('.bub');
        if(bub) bub.style.background = MOOD_COLORS[mood] || '#FF7A59';
      }
      d.title = locked ? `${mdLabel(key)} · 还没到，先过好今天`
        : mood ? `${mdLabel(key)} · ${mood}（双击改心情）` : `${mdLabel(key)} · 双击标记心情`;
      if(locked){
        d.onclick = () => warnFuture(date);
      }else{
        d.onclick = () => selectKey(key);
        /* 双击标心情：先把这天选中，面板里改的就是它 —— 免得标完一刷新，脸上的表情挂到了别的日子 */
        d.ondblclick = () => { selectKey(key); openMood(key); };
      }
      daysEl.appendChild(d);
    }
    renderCalHead();
    renderMonthProgress();
  }

  function warnFuture(date){
    const warn = document.getElementById('pickWarn');
    if(!warn) return;
    warn.textContent = `${date.getMonth() + 1} 月 ${date.getDate()} 日还没到 —— 日子要一天一天过，先写今天的吧`;
    warn.classList.add('show');
    setTimeout(() => warn.classList.remove('show'), 2600);
  }

  /* 选中某一天。日期一变，日历月份、顶部日期、正文、进度、最近、去年今天全跟着走。
     只有一个入口，就不会出现「顶部写着 11 月 5 日、正文却是 12 月」这种错位。 */
  function selectKey(k){
    const d = keyToDate(k);
    if(!d) return;
    if(d > TODAY){ warnFuture(d); return; }
    const prev = selKey;
    selKey = k;
    calYM = {y: d.getFullYear(), m: d.getMonth()};
    renderTopDate();
    renderDays();
    renderRecents();
    renderDiary();
    renderLastYear();
    /* 离开刚写的那天时提醒一句：内容没丢（点回去还在），但还没进日记本 */
    if(prev && prev !== k && !SAVED.has(prev) && (dayHasContent(prev) || moodByDay[prev])){
      noteGlobal(`${mdLabel(prev)} 那篇还没保存 · 点回去还能接着写`);
    }
  }
  /* 顶部那一条：日期 + 星期。只有真·今天才挂红标签 */
  function renderTopDate(){
    const d = keyToDate(selKey) || TODAY;
    const main = document.getElementById('dateMain');
    /* 跨年时必须带上年份：翻「去年今天」的时候只写 11月5日 会看不出去的是哪一年 */
    if(main){
      main.textContent = (d.getFullYear() !== TODAY.getFullYear() ? `${d.getFullYear()}年` : '')
        + `${d.getMonth() + 1}月${d.getDate()}日`;
    }
    const isToday = selKey === TODAY_KEY;
    const tag = document.getElementById('todayTag');
    if(tag){
      tag.textContent = isToday ? `${WEEK_CN[d.getDay()]} · 今天` : WEEK_CN[d.getDay()];
      tag.classList.toggle('off', !isToday);
    }
    const back = document.getElementById('todayBack');
    if(back) back.classList.toggle('hidden', isToday);
  }

  function renderLastYear(){
    const d = keyToDate(selKey) || TODAY;
    const last = new Date(d.getFullYear() - 1, d.getMonth(), d.getDate());
    const k = dateKey(last);
    const has = hasEntry(k);
    const lab = document.getElementById('lastYearDate');
    if(lab) lab.textContent = `${last.getFullYear()}.${pad2(last.getMonth() + 1)}.${pad2(last.getDate())}`;
    const box = document.getElementById('lastYear');
    if(box){
      box.classList.toggle('empty', !has);
      box.onclick = has ? () => selectKey(k) : null;
    }
    const go = document.getElementById('lastYearGo');
    if(go) go.textContent = has ? '›' : '那天没写';
  }

  /* 有日记的日子。键要三处合并：正文在 BLOCKS、只有心情的那天在 moodByDay、
     还有「保存名单」本身（万一内容被清空，名单里那篇也不该凭空冒出来，
     所以仍然要过 hasEntry）。只遍历 BLOCKS 会漏掉「只标了心情」的日子。 */
  function entryKeys(){
    const set = new Set([...Object.keys(BLOCKS), ...Object.keys(moodByDay), ...SAVED]);
    return [...set]
      .filter(isDateKey)
      .filter(hasEntry)
      .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));    /* ISO 日期串直接比大小就是倒序 */
  }

  /* 「最近」＝ 真的写过的日子，不再有示例条目 */
  function recentKeys(limit){
    return entryKeys().slice(0, limit);
  }

  function renderRecents(){
    const list = document.getElementById('recentList');
    if(!list) return;
    list.innerHTML = '';
    const keys = recentKeys(4);
    if(!keys.length){
      list.innerHTML = '<div class="recent-empty">还没有记录。<br>在今天那格里写两句，这里就会多一条。</div>';
      return;
    }
    keys.forEach(k => {
      const mood = moodByDay[k];
      const txt = textOf(k).replace(/\s+/g, ' ').trim();
      const imgs = (BLOCKS[k] || []).filter(b => b.type === 'img').length;
      const head = txt.split(/[。！？!?…；;]/)[0].trim();
      const title = head ? (head.length > 12 ? head.slice(0, 12) + '…' : head) : `照片 ${imgs} 张`;
      const el = document.createElement('div');
      el.className = 'recent-item' + (k === selKey ? ' current' : '');
      el.innerHTML = `<div class="recent-icon" style="background:${mood ? (MOOD_COLORS[mood] || '#D9D2C4') : '#EFE7D6'}"></div>
        <div><b>${escHtml(title)}</b><small>${mdLabelY(k)} · ${mood ? escHtml(mood) : '未标心情'}${txt && imgs ? ` · ${imgs} 张照片` : ''}</small></div>
        <span class="mood-dot" style="background:${mood ? (MOOD_COLORS[mood] || '#FF7A59') : '#EFE7D6'}"></span>`;
      el.onclick = () => selectKey(k);
      list.appendChild(el);
    });
  }
  /* ===== 日记本：按日期存档，可编辑 ===== */
  /* 不再预置示例日记。以前这里写死 3 号 / 4 号 / 5 号三段文案，
     首次打开会被当成「你写过的记录」，还会跟着上迁进数据库——
     日历上凭空多出几天，正是要清掉的那种假数据。现在没有就是空的。 */
  let DIARIES = {};
  let PHOTOS = {};               /* 兼容旧数据：日期 → 照片地址数组 */
  /* 日记正文 = 有序块序列（文字与照片混排，照片插在哪句话后面，成片里就在哪一屏出现） */
  let BLOCKS = {};

  /* 旧存档的键是「几号」（3、5），没有年月。现在统一成 2026-11-05：
     数字键只能属于它当时的那个月，就地按当月还原；认不出的键直接丢，别污染数据。 */
  function migrateDayKeys(src){
    const out = {};
    Object.keys(src || {}).forEach(k => {
      if(isDateKey(k)){ out[k] = src[k]; return; }
      const n = Number(k);
      if(!Number.isFinite(n) || n < 1) return;
      if(n > monthDays(TODAY.getFullYear(), TODAY.getMonth())) return;
      out[dateKey(new Date(TODAY.getFullYear(), TODAY.getMonth(), n))] = src[k];
    });
    return out;
  }

  try{
    DIARIES = migrateDayKeys(JSON.parse(localStorage.getItem('sgj_diaries') || '{}'));
    PHOTOS = migrateDayKeys(JSON.parse(localStorage.getItem('sgj_photos') || '{}'));
    BLOCKS = migrateDayKeys(JSON.parse(localStorage.getItem('sgj_blocks') || '{}'));
    Object.assign(moodByDay, migrateDayKeys(JSON.parse(localStorage.getItem('sgj_moods') || '{}')));
  }catch(e){}
  /* 未来的存档丢掉：那是改过系统时间留下的，留着会跟「还没到」打架 */
  [DIARIES, PHOTOS, BLOCKS, moodByDay].forEach(o => {
    Object.keys(o).forEach(k => { if(!isDateKey(k) || k > TODAY_KEY) delete o[k]; });
  });

  /* 老存档没有「保存过哪些天」这份名单，把它们一律当成已保存 ——
     否则升级一刷新，用户的日记本会突然空掉。
     新格式（sgj_saved 存在）就只认名单，草稿不会被误封成日记。 */
  (function initSaved(){
    let raw = null;
    try{ raw = localStorage.getItem('sgj_saved'); }catch(e){}
    if(raw !== null){
      try{
        (JSON.parse(raw) || []).forEach(k => { if(isDateKey(k)) SAVED.add(k); });
      }catch(e){}
      return;
    }
    Object.keys(BLOCKS).forEach(k => {
      const bs = BLOCKS[k] || [];
      if(bs.some(b => (b.type === 'text' && String(b.value || '').trim()) || (b.type === 'img' && b.src))) SAVED.add(k);
    });
    /* 只有心情没有正文的日子以前也算一篇（日记本里能点开），一并保留 */
    Object.keys(moodByDay).forEach(k => { if(isDateKey(k)) SAVED.add(k); });
    Object.keys(DIARIES).forEach(k => { if(String(DIARIES[k] || '').trim()) SAVED.add(k); });
    try{ localStorage.setItem('sgj_saved', JSON.stringify([...SAVED])); }catch(e){}
  })();

  /* 取当天块序列（只读）：新结构优先，没有就由「旧纯文本 + 独立照片数组」临时派生。
     这里**绝不往 BLOCKS 里写**——以前会 `BLOCKS[day] = out`，于是任何一次
     「看一眼」（点作品播放页、算素材、渲染日历）都会在存储里给那天留下一笔，
     等某个保存动作路过，就凭空多出一篇空日记（V2-38）。 */
  function readBlocks(day){
    if(Array.isArray(BLOCKS[day])) return BLOCKS[day];
    const out = [];
    const t = (DIARIES[day] || '').trim();
    if(t) out.push({type:'text', value:t});
    (PHOTOS[day] || []).forEach((src, i) => out.push({type:'img', id:'p' + i + '_' + day, src}));
    return out;
  }
  /* 要改内容时才拿这份：保证拿到的是能 push / 能赋值的真数组 */
  function editBlocks(day){
    if(!Array.isArray(BLOCKS[day])) BLOCKS[day] = readBlocks(day).slice();
    return BLOCKS[day];
  }
  function blocksOf(day){ return readBlocks(day); }
  function plainTextOf(day){
    return readBlocks(day).filter(b => b.type === 'text').map(b => b.value).join('\n');
  }
  /* 这一天的文字：优先块序列，没块就退回纯文本视图。
     启动瞬间 BLOCKS 已就绪但 DIARIES 还没推导出来（那是 renderDiary 干的活），
     只读其中一个就会把「有记录」的日子当成空的 —— 日历绿点、最近列表都会漏。 */
  function textOf(day){
    const t = plainTextOf(day).trim();
    return t || (DIARIES[day] || '');
  }
  /* 这一天有没有内容（字 / 图）。注意：有内容 ≠ 有日记，还要保存过 */
  function dayHasContent(day){
    return !!textOf(day).trim() || readBlocks(day).some(b => b.type === 'img');
  }
  /* 这天算不算「一篇日记」：保存过，且字 / 图 / 心情至少有一个。
     日历绿点、最近、本月进度、日记本、去年今天、作品卡的「原日记已删除」
     统统走这一个判断 —— 只有一处定义，就不会出现「日记本里有、日历上没绿点」。 */
  function hasEntry(day){
    return SAVED.has(day) && (dayHasContent(day) || !!moodByDay[day]);
  }
  /* 没文字、没照片、也没心情的日子不该占一行 —— 否则服务端会攒出一堆空记录。
     （以前 blocksOf() 会给「看过的日子」写一个空数组，现在它只读了，这里仍然要扫。） */
  function pruneEmptyDays(){
    Object.keys(BLOCKS).forEach(k => {
      const bs = BLOCKS[k] || [];
      const keep = bs.some(b =>
        (b.type === 'text' && String(b.value || '').trim()) || (b.type === 'img' && b.src));
      if(!keep && !moodByDay[k]) delete BLOCKS[k];
    });
  }

  /* 写本地缓存：内容（可能只是草稿）+ 已保存名单 + 心情。
     注意这里**不推后端**，也不改 SAVED —— 它只负责「刷新不丢」。 */
  function persistLocal(){
    pruneEmptyDays();
    try{
      localStorage.setItem('sgj_blocks', JSON.stringify(BLOCKS));
      localStorage.setItem('sgj_diaries', JSON.stringify(DIARIES));
      localStorage.setItem('sgj_moods', JSON.stringify(moodByDay));
      localStorage.setItem('sgj_saved', JSON.stringify([...SAVED]));
    }catch(e){}
  }

  /* 内容变了（打字、粘图、拖照片、创作页改分屏）都走这里。
     已保存的日记：改动直接跟着同步（改一个字不用再点一次保存）。
     还没保存的：只是草稿，按钮亮起来等用户点「保存日记」。 */
  function saveBlocks(){
    persistLocal();
    if(SAVED.has(selKey)){
      if(dayHasContent(selKey) || moodByDay[selKey]) scheduleDiaryPush(selKey);
      else deleteDiaryRemote(selKey);        /* 清空 = 不留空行 */
    }
    paintSaveState();
  }
  function saveMoods(){
    try{ localStorage.setItem('sgj_moods', JSON.stringify(moodByDay)); }catch(e){}
  }

  /* 「保存日记」按钮的状态机。用户该看到的只有三句话之一：
       空着    → 先写点什么
       有草稿  → 还没保存，存下来才会进日记本
       已保存  → 已经在日记本里，之后改动自动跟着存 */
  function paintSaveState(){
    const btn = document.getElementById('btnSaveDiary');
    const st = document.getElementById('saveState');
    if(!btn || !st) return;
    const has = dayHasContent(selKey) || !!moodByDay[selKey];
    const saved = SAVED.has(selKey);
    btn.classList.toggle('on', has && !saved);
    btn.disabled = !has || saved;
    if(!has){
      btn.textContent = '保存日记';
      st.textContent = '写点字、加张照片，或标个心情';
      st.className = 'save-state';
    }else if(!saved){
      btn.textContent = '保存日记';
      st.textContent = '还没保存 · 存下来才会进日记本';
      st.className = 'save-state warn';
    }else{
      btn.textContent = '已保存';
      st.textContent = '这篇已经在日记本里 · 改动会自动跟着存';
      st.className = 'save-state ok';
    }
  }

  /* 显式保存 —— 这一刻才是「日记产生」。
     文字、照片、心情三样都算内容，任一样有就能存；全空就不让存（存了也是一条空记录）。 */
  function saveDiaryNow(){
    const k = selKey;
    const blocks = serializeDiary()
      .filter(b => b.type === 'img' || String(b.value || '').trim());
    BLOCKS[k] = blocks;
    DIARIES[k] = blocks.filter(b => b.type === 'text').map(b => b.value).join('\n');
    if(!blocks.length && !moodByDay[k]){
      noteGlobal('这一天还是空的 —— 写两句、加张照片，或标个心情再存');
      paintSaveState();
      return;
    }
    SAVED.add(k);
    persistLocal();
    scheduleDiaryPush(k);
    paintSaveState();
    renderDays(); renderRecents(); renderLastYear(); updateDiaryMeta();
    noteGlobal(`已保存 ${mdLabel(k)} 的日记`);
  }

  /* ============================================================
     与服务端同步（SQLite）
     ------------------------------------------------------------
     数据源已从 localStorage 搬到后端（backend/db.py）。但本文件里的内存对象
     （DIARIES / BLOCKS / WORKS / moodByDay）仍是运行时唯一状态——所有渲染函数
     都读它们，改它们就等于改界面。所以要同步的只是「内存 → 后端」这一个方向。

     策略三句话：
       ① 启动时 GET /api/data 覆盖内存态（服务端有数据时）
       ② 服务端是空库时，把页面当前内容（含旧 localStorage）一次性上迁
       ③ 后端不可用时静默退回纯本地，演示模式照常能用

     注意：API_BASE 是 const，声明在本文件靠后位置。这些函数只能在初始化完成后
     被调用，不能在顶层直接执行，否则踩 TDZ（见 V2-01）。
     ============================================================ */
  let dataServerOK = false;        /* 启动探测结果：false 时不再往后端写，避免刷失败请求 */
  let bootSyncSettled = false;     /* 启动同步跑过一次之后才允许 checkAPI 里补同步，避免双重拉取 */
  let diaryPushTimer = null;
  let worksPushTimer = null;

  /* 把某一天的块序列与心情推给后端（防抖 700ms，打字时不至于每键一请求）。
     日期就是键本身（2026-11-05），不用再拼「几号」。 */
  function scheduleDiaryPush(day){
    if(!dataServerOK) return;
    clearTimeout(diaryPushTimer);
    diaryPushTimer = setTimeout(() => {
      if(!isDateKey(day)) return;
      fetch(API_BASE + '/api/diary/' + encodeURIComponent(day), {
        method: 'PUT',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          blocks: BLOCKS[day] || [],
          mood: moodByDay[day] || null
        })
      }).then(r => { if(!r.ok) throw new Error('HTTP ' + r.status); })
        .catch(e => {
          dataServerOK = false;
          console.warn('日记保存到服务端失败，转回本地模式：', e.message);
        });
    }, 700);
  }

  /* 作品整表推送（数据量小，整表替换比增量 diff 简单也不容易丢） */
  function scheduleWorksPush(){
    if(!dataServerOK) return;
    clearTimeout(worksPushTimer);
    worksPushTimer = setTimeout(() => {
      fetch(API_BASE + '/api/works', {
        method: 'PUT',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({works: WORKS})
      }).then(r => { if(!r.ok) throw new Error('HTTP ' + r.status); })
        .catch(e => {
          dataServerOK = false;
          console.warn('作品保存到服务端失败，转回本地模式：', e.message);
        });
    }, 400);
  }

  /* 内存态写回本地缓存：服务端才是真身，本地只是它的副本。
     以前服务端数据覆盖内存后不回写 localStorage，缓存里会残留一份旧内容
     （比如早期写死的示例日记），断网时就又冒出来了。 */
  function cacheToLocal(){ persistLocal(); }

  /* 用服务端数据覆盖内存态，然后整体重绘。
     覆盖前要把「还没保存的草稿」捞出来再合回去 —— 服务端不知道它们的存过，
     直接清空就等于用户在首页写了一半的字被后端一刷新吃掉了。 */
  function applyServerData(d){
    const drafts = {};
    Object.keys(BLOCKS).forEach(k => {
      if(!SAVED.has(k) && (BLOCKS[k] || []).length) drafts[k] = BLOCKS[k];
    });
    const draftMoods = {};
    Object.keys(moodByDay).forEach(k => { if(!SAVED.has(k)) draftMoods[k] = moodByDay[k]; });

    BLOCKS = {};
    Object.keys(moodByDay).forEach(k => { delete moodByDay[k]; });
    const days = d.diaries || {};
    Object.keys(days).forEach(k => {
      if(!isDateKey(k)) return;                       /* 认不出的键不认账 */
      const it = days[k] || {};
      const bs = Array.isArray(it.blocks) ? it.blocks : [];
      const has = bs.some(b =>
        (b.type === 'text' && String(b.value || '').trim()) || (b.type === 'img' && b.src));
      if(has) BLOCKS[k] = bs;
      if(it.mood) moodByDay[k] = it.mood;
      /* 服务端有内容（字/图/心情）才算一篇。历史遗留的空行不算，
         否则「点一下某天就多一篇空日记」的旧账会被原样搬回来。 */
      if(has || it.mood) SAVED.add(k);
      else SAVED.delete(k);
    });
    Object.assign(BLOCKS, drafts);
    Object.assign(moodByDay, draftMoods);
    /* DIARIES 是「纯文本视图」，由 blocks 重新推导，保证两者永不打架 */
    DIARIES = {};
    Object.keys(BLOCKS).forEach(k => {
      DIARIES[k] = BLOCKS[k].filter(b => b.type === 'text').map(b => b.value).join('\n');
    });
    if(Array.isArray(d.works)){
      /* 服务端作品不能盲目覆盖本地缓存：页面若曾落入「本地模式」（后端比页面晚启动，
         或启动同步那一下正好失败），期间生成的作品只存在于 localStorage ——
         恢复同步时把它们并回来，否则一次刷新就永远丢掉（V2-50）。
         按 id 去重：服务端有的以服务端为准；本地独有的（多半是没推上去的新作品）放最前面。 */
      const serverIds = new Set(d.works.map(w => w && (w.id || w.cid)).filter(Boolean));
      let localOnly = [];
      try{
        const cached = JSON.parse(localStorage.getItem('sgj_works') || '[]');
        if(Array.isArray(cached)) localOnly = cached.filter(w =>
          w && Array.isArray(w.videos) && w.videos.length && !serverIds.has(w.id || w.cid));
      }catch(e){}
      WORKS = localOnly.concat(d.works);
      if(localOnly.length) saveWorks();     /* 补推：把没送上服务端的作品送上去 */
    }
    cacheToLocal();
    renderTopDate(); renderDays(); renderRecents(); renderDiary(); renderLastYear(); renderWorks();
  }

  /* 首次启动、服务端还是空库：把页面上的内容（含旧 localStorage）搬上去 */
  async function importLocalToServer(){
    const diaries = {};
    const dayKeys = new Set([
      ...Object.keys(BLOCKS), ...Object.keys(DIARIES), ...Object.keys(moodByDay)
    ]);
    dayKeys.forEach(k => {
      if(!isDateKey(k)) return;
      const blocks = blocksOf(k);                     /* 触发懒迁移：旧纯文本 → 块序列 */
      const mood = moodByDay[k] || null;
      if(!blocks.length && !mood) return;
      diaries[k] = {blocks, mood};
    });
    const r = await fetch(API_BASE + '/api/import', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({diaries, works: WORKS})
    });
    const d = await r.json();
    console.log('%c数据上迁 ' + (d.ok ? '完成' : '跳过') + '：' + JSON.stringify(d),
                'color:#4A8FE8');
  }

  /* 启动同步入口：整条链路只在这里发第一个数据请求 */
  async function syncFromServer(){
    try{
      const r = await fetch(API_BASE + '/api/data', {credentials: 'same-origin'});
      if(!r.ok) throw new Error('HTTP ' + r.status);
      const d = await r.json();
      if(!d.ok) throw new Error('返回异常');
      dataServerOK = true;
      const st = d.stats || {};
      if((st.diaries || 0) === 0 && (st.works || 0) === 0){
        await importLocalToServer();                 /* 空库 → 上迁 */
      }else{
        applyServerData(d);                          /* 有数据 → 覆盖内存态 */
      }
    }catch(e){
      dataServerOK = false;
      console.warn('数据同步失败，使用本地存储：', e.message);
    }finally{
      bootSyncSettled = true;      /* 无论成败，启动同步已经跑过一轮 */
    }
  }


  /* 不走 API_BASE：这段代码在 API_BASE 定义之前执行，避免 TDZ */
  function photoSrc(url){
    if(/^https?:/.test(url)) return url;
    if(location.protocol === 'file:' || location.port !== '8000') return 'http://127.0.0.1:8000' + url;
    return url;
  }

  function diaryWordCount(text){ return text.replace(/\s/g, '').length; }

  /* HTML 转义：必须用函数声明（会提升），因为初始化渲染照片节点时它就要可用，
     若写成 const 会落在后面形成暂时性死区，直接抛错中断整个初始化 */
  function escHtml(t){
    return String(t || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  /* ============================================================
     富文本：粗体 / 斜体 / 下划线 / 字号 / 字体 / 颜色 / 表情
     ------------------------------------------------------------
     数据约定 —— 文字块仍然只有两个必要字段：

       {type:'text', value:'纯文本', rich:'<b>已经洗过的 HTML</b>'}

     · value 永远是 rich 去掉标签后的样子，写入时一次算好，不靠渲染时反推。
       于是字数统计、分镜脚本、AI 提示词、作品快照这些「只读 value」的老代码
       一行都不用改，也不会把 <b> 当成三个字。
     · rich 只在真的带格式时才存。纯文字块不带 rich，老数据天然兼容。
     · 只允许一小撮标签和样式（白名单），粘贴进来的字体、颜色、外链一律洗掉，
       否则从 Word/网页粘一段进来就能把整页样式带歪。
     · 这个字段是纯展示信息：视频字幕、幻灯片仍然按 value 出，屏幕上的粗体
       不会跟着进成片（渲染端没有字体资源，硬塞只会字体错乱）。
     ============================================================ */
  const RICH_TAGS = {B:1, STRONG:1, I:1, EM:1, U:1, S:1, STRIKE:1, DEL:1, BR:1, SPAN:1};
  const RICH_BLOCKISH = {DIV:1, P:1, LI:1, UL:1, OL:1, H1:1, H2:1, H3:1, H4:1, H5:1, H6:1,
    BLOCKQUOTE:1, PRE:1, SECTION:1, ARTICLE:1, TABLE:1, TR:1, TD:1};
  const RICH_STYLE = ['font-family', 'font-size', 'color', 'background-color',
    'font-weight', 'font-style', 'text-decoration', 'text-decoration-line'];

  /* 只留白名单里的样式声明；url() / expression() 这种能带外链的一律砍掉 */
  function richStyleOnly(str){
    return String(str || '').split(';').map(s => s.trim()).filter(Boolean).filter(decl => {
      const at = decl.indexOf(':');
      if(at < 0) return false;
      const k = decl.slice(0, at).trim().toLowerCase();
      if(RICH_STYLE.indexOf(k) < 0) return false;
      return !/url\s*\(|expression|javascript:/i.test(decl);
    }).join('; ');
  }

  function copyRichChildren(src, dst){
    Array.from(src.childNodes).forEach(n => {
      if(n.nodeType === 3){ dst.appendChild(document.createTextNode(n.nodeValue)); return; }
      if(n.nodeType !== 1) return;                       /* 注释、脚本、文本碎片以外的全丢 */
      const tag = n.nodeName.toUpperCase();
      if(tag === 'BR'){ dst.appendChild(document.createElement('br')); return; }
      /* 块级标签（回车、粘进来的段落）压成 <br>：块序列里一段就是一段，
         换行一律用 <br>，value 与 rich 的对应关系才唯一 */
      if(RICH_BLOCKISH[tag]){
        dst.appendChild(document.createElement('br'));
        copyRichChildren(n, dst);
        dst.appendChild(document.createElement('br'));
        return;
      }
      if(!RICH_TAGS[tag]){ copyRichChildren(n, dst); return; }   /* 不认识的标签拆壳留内容 */
      const el = document.createElement(tag.toLowerCase());
      const keep = richStyleOnly(n.getAttribute('style'));
      if(keep) el.setAttribute('style', keep);
      copyRichChildren(n, el);
      if(!el.textContent && !el.querySelector('br')) return;     /* 空壳不留 */
      dst.appendChild(el);
    });
  }

  function cleanRichHtml(html){
    const box = document.createElement('div');
    box.innerHTML = String(html == null ? '' : html);
    const out = document.createElement('div');
    copyRichChildren(box, out);
    return out.innerHTML;
  }

  /* HTML → 纯文本：<br> 与块级标签的边界算换行，其余标签直接剥掉 */
  function htmlToText(html){
    const box = document.createElement('div');
    box.innerHTML = String(html == null ? '' : html)
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(div|p|li|h[1-6]|blockquote|pre|tr)\s*>/gi, '\n');
    return String(box.textContent || '').replace(/\u00a0/g, ' ');
  }

  /* 统一的纯文本口径：去行尾空格、去空行尾，避免同一句话两种写法 */
  function normalizeText(html){
    return htmlToText(html).replace(/[ \t]+\n/g, '\n').replace(/\s+$/, '');
  }

  function hasRichMarkup(html){
    return /<(b|strong|i|em|u|s|strike|del|span)\b/i.test(String(html || ''));
  }

  /* 一个文字块该怎么渲染：有 rich 用 rich（再洗一遍，防手改存储），否则按纯文本转义 */
  function richHtmlOf(b){
    const rich = b && b.rich ? cleanRichHtml(b.rich) : '';
    if(rich && hasRichMarkup(rich)) return rich;
    return escHtml(String((b && b.value) || '')).replace(/\n/g, '<br>');
  }

  /* 软换行：Enter 只在**这一段里**换一行，光标落到下一行，不新起一段。
     为什么不用 insertHTML('<br>')：它把光标留在 <br> 前面，接着打的字又回到上一行，
     看起来就像「回车没反应」（V2-45）。insertLineBreak 是浏览器自带的软回车，
     光标位置由排版引擎放好，末尾回车也稳。 */
  function insertSoftBreak(host){
    const sel = window.getSelection();
    if(!sel || !sel.rangeCount) return false;
    const range = sel.getRangeAt(0);
    if(host && !host.contains(range.startContainer)) return false;
    if(typeof document.execCommand === 'function'){
      try{ if(document.execCommand('insertLineBreak')) return true; }catch(e){}
    }
    /* 退路（测试环境 / 没有 execCommand 的老内核）：手动插 <br>，结构仍然是一段一行 */
    range.deleteContents();
    const br = document.createElement('br');
    range.insertNode(br);
    const after = document.createRange();
    after.setStartAfter(br);
    after.collapse(true);
    sel.removeAllRanges();
    sel.addRange(after);
    return true;
  }

  /* 写回一个文字块：value 与 rich 一起算，保证两者永远对得上 */
  function setBlockRich(b, html){
    const clean = cleanRichHtml(html);
    b.value = normalizeText(clean);
    if(hasRichMarkup(clean)) b.rich = clean;
    else delete b.rich;
    return b;
  }

  /* ------------------------------------------------------------
     排版菜单：首页和日记详情页共用同一套按钮
     ------------------------------------------------------------
     为什么用 execCommand：它自带「选区跨节点拆分」的处理——选中半句话加粗，
     浏览器会自己把 <span> 拆在选区两端。自己写 Range.surroundContents 在跨节点
     选区上直接抛错，要补齐得写一百多行且很难对。
     它虽然标了 deprecated，但 Chrome / Edge / Safari / Firefox 至今都实现完整，
     这个项目只跑浏览器，不跑 node，可以放心用（见 V2-40）。 */
  const RICH_SIZES = [
    {v:'2', label:'小', px:12},
    {v:'3', label:'正常', px:14},
    {v:'4', label:'中', px:17},
    {v:'5', label:'大', px:20},
    {v:'6', label:'特大', px:24}
  ];
  const RICH_FONTS = [
    {v:'', label:'默认', css:'inherit'},
    {v:'KaiTi, STKaiti, serif', label:'楷体', css:'KaiTi, serif'},
    {v:'SimSun, Songti SC, serif', label:'宋体', css:'SimSun, serif'},
    {v:'SimHei, "Microsoft YaHei", sans-serif', label:'黑体', css:'SimHei, sans-serif'},
    {v:'Georgia, "Times New Roman", serif', label:'衬线', css:'Georgia, serif'},
    {v:'ui-monospace, Menlo, Consolas, monospace', label:'等宽', css:'monospace'}
  ];
  const RICH_COLORS = [
    {v:'#2D2A26', label:'墨黑'},
    {v:'#B4693A', label:'暖棕'},
    {v:'#C0392B', label:'朱红'},
    {v:'#3C7A2E', label:'松绿'},
    {v:'#3B6EA5', label:'靛蓝'},
    {v:'#8C6BB1', label:'藕紫'}
  ];
  /* 表情按「写日记最常用的」挑，不堆一屏没用的 */
  const RICH_EMOJIS = ['😀','😊','🥰','😍','😌','😉','😴','🥲','😂','🤣','😭','😮','🤔','😤','😡','🥺',
    '😅','🙃','😇','🤗','👍','👏','🙏','💪','✨','🌟','🔥','💛','❤️','🌈','☀️','🌙',
    '🌧️','❄️','🌸','🍀','🍂','🎂','☕','🍜','🚲','📚','🎧','🎬','📷','🏔️','🌊','🛏️'];

  /* 一次挂载：bar 是空容器，getEditor 返回「当前该被排版的那个 contenteditable」 */
  function mountRichBar(bar, getEditor, onChange){
    if(!bar || bar.dataset.richMounted) return;
    bar.dataset.richMounted = '1';
    bar.classList.add('rich-bar');

    const sizes = RICH_SIZES.map(s =>
      `<button type="button" class="rb-item" data-size="${s.v}" style="font-size:${s.px}px">${s.label}</button>`).join('');
    const fonts = RICH_FONTS.map(f =>
      `<button type="button" class="rb-item" data-font="${escHtml(f.v)}" style="font-family:${escHtml(f.css)}">${f.label}</button>`).join('');
    const colors = RICH_COLORS.map(c =>
      `<button type="button" class="rb-dot" data-color="${c.v}" title="${c.label}" style="background:${c.v}"></button>`).join('');
    const emojis = RICH_EMOJIS.map(e => `<button type="button" class="rb-emo" data-emoji="${e}">${e}</button>`).join('');

    bar.innerHTML = `
      <button type="button" class="rb" data-cmd="bold" title="加粗 · Ctrl+B" aria-label="加粗"><b>B</b></button>
      <button type="button" class="rb" data-cmd="italic" title="斜体 · Ctrl+I" aria-label="斜体"><i>I</i></button>
      <button type="button" class="rb" data-cmd="underline" title="下划线 · Ctrl+U" aria-label="下划线"><u>U</u></button>
      <button type="button" class="rb" data-cmd="strikeThrough" title="删除线" aria-label="删除线"><s>S</s></button>
      <span class="rb-sep"></span>
      <span class="rb-wrap">
        <button type="button" class="rb rb-wide" data-pop="size" title="字号">字号 ▾</button>
        <span class="rb-pop rb-pop-size">${sizes}</span>
      </span>
      <span class="rb-wrap">
        <button type="button" class="rb rb-wide" data-pop="font" title="字体">字体 ▾</button>
        <span class="rb-pop rb-pop-font">${fonts}</span>
      </span>
      <span class="rb-wrap">
        <button type="button" class="rb rb-color" data-pop="color" title="文字颜色"><i></i></button>
        <span class="rb-pop rb-pop-color">${colors}</span>
      </span>
      <span class="rb-wrap">
        <button type="button" class="rb" data-pop="emoji" title="表情符号">☺</button>
        <span class="rb-pop rb-pop-emoji">${emojis}</span>
      </span>
      <button type="button" class="rb rb-wide rb-clear" data-cmd="unformat" title="回到纯文字（去掉全部格式）">清格式</button>`;

    const editor = () => {
      const ed = getEditor();
      return ed && ed.isConnected ? ed : null;
    };
    const say = msg => { if(typeof noteGlobal === 'function') noteGlobal(msg); };
    /* 改完主动通知一次：本文件的编辑器都靠 input 事件写回数据 */
    const fire = ed => {
      try{ ed.dispatchEvent(new Event('input', {bubbles: true})); }catch(e){}
      if(typeof onChange === 'function') onChange(ed);
    };
    const run = (cmd, val) => {
      const ed = editor();
      if(!ed){ say('先点一下正文，再排版'); return; }
      ed.focus();
      if(cmd === 'unformat'){
        /* 清格式：先摘掉自己插的 span，再交给浏览器把剩下的粗体/斜体抹平 */
        try{ document.execCommand('styleWithCSS', false, false); }catch(e){}
        try{ document.execCommand('removeFormat', false, null); }catch(e){}
        fire(ed);
        return;
      }
      /* styleWithCSS：让浏览器输出 <span style="…"> 而不是 <font>，
         否则每条样式都要在清洗白名单里多认一个老标签 */
      try{ document.execCommand('styleWithCSS', false, true); }catch(e){}
      try{ document.execCommand(cmd, false, val == null ? null : String(val)); }catch(e){}
      fire(ed);
    };

    const closePops = except => {
      bar.querySelectorAll('.rb-wrap.on').forEach(w => {
        if(w !== except) w.classList.remove('on');
      });
    };

    /* 关键：按下按钮不能把焦点从编辑器抢走，否则选区没了，加粗落不到任何字上 */
    bar.addEventListener('pointerdown', e => {
      if(e.target.closest('.rb-pop')) return;
      e.preventDefault();
    });

    bar.addEventListener('click', e => {
      const btn = e.target.closest('button');
      if(!btn || !bar.contains(btn)) return;

      if(btn.dataset.cmd){ run(btn.dataset.cmd); closePops(null); return; }

      if(btn.dataset.pop){
        const wrap = btn.parentElement;
        const on = wrap.classList.contains('on');
        closePops(wrap);
        wrap.classList.toggle('on', !on);
        return;
      }
      if(btn.dataset.size){
        /* 先清空字号再加：不然「小 → 大」会套成两层，字号越叠越乱 */
        run('fontSize', btn.dataset.size);
        closePops(null);
        return;
      }
      if('font' in btn.dataset){
        const v = btn.dataset.font;
        if(!v){
          /* 「默认」= 去掉字体那一层：选中后统一 normalize 一次 */
          const ed = editor();
          if(ed){ ed.focus(); normalizeFontSpans(ed); fire(ed); }
        }else{
          run('fontName', v);
        }
        closePops(null);
        return;
      }
      if(btn.dataset.color){ run('foreColor', btn.dataset.color); closePops(null); return; }
      if(btn.dataset.emoji){ run('insertText', btn.dataset.emoji); closePops(null); return; }
    });

    /* 点别处收起面板（面板里的小按钮不能算「别处」） */
    document.addEventListener('pointerdown', e => {
      if(!bar.contains(e.target)) closePops(null);
    });
    bar.addEventListener('keydown', e => { if(e.key === 'Escape') closePops(null); });
  }

  /* 去掉「字体」那一层：把只带 font-family 的 span 拆开，别让 <span> 越包越多 */
  function normalizeFontSpans(root){
    const spans = [...root.querySelectorAll('span[style]')];
    spans.forEach(sp => {
      const keep = richStyleOnly(sp.getAttribute('style'));
      if(/font-family/i.test(keep) && !/font-size|color|background|font-weight|font-style/i.test(keep)){
        sp.removeAttribute('style');
      }
    });
  }

  let dragImgId = null;
  let diaryTimer = null;
  let currentMode = 'slide';        /* slide = 本地合成幻灯片；ai = 逐镜生成 */

  /* 这些状态被风格网格、创作页、作品页同时读。必须在这里声明——
     后面分镜/风格相关的初始化会读到它们；若留在更靠下的位置就会形成
     暂时性死区，整个文件在初始化时抛错，表现为「全站按钮失效」（V2-01）。 */
  let currentStyle = '';            /* 空 = 还没选。风格只显示推荐，不替用户选中 */
  let currentDur = 15;
  let SHOTS = [];                   /* 当前这次创作的分镜（AI 模式） */
  let boardKey = '';                /* 分镜对应的「日期|风格|时长」，用来判断要不要重排 */
  let WORKS = [];                   /* 作品列表：一次「创作」= 一个作品 */
  let makeBusy = false;
  /* 「首页」这条导航其实有两层：真正的首页，和从首页走进去的创作页。
     用户去日记本/我的作品转一圈再点「首页」，应该落回离开时的那一层。 */
  let currentView = 'home';
  let homeTabSub = 'home';          /* home 或 create */
  /* 「我的作品」也一样有层：列表，和从列表点进去的播放页（E-3） */
  let worksTabSub = 'list';         /* list 或 work */
  let diaryTabSub = 'list';         /* list 或 entry（日记详情页） */
  let curWorkId = '';               /* 正在看哪条作品 */
  let curSeg = 0;                   /* 多镜作品正在看第几镜 */

  /* 幻灯片时长估算（与后端同一套规则：约 15 字一行、每屏 4 行、文字屏 3-6 秒、照片 3 秒） */
  /* 照片插在句子中间时，渲染端会把断口两侧的文字接回去，保证不出现半句话一屏。
     估算必须用同一套规则，否则预估会偏大。 */
  const SENT_END = '。！？!?…；;';
  const SENT_CLOSE = '”』」）)】》〉"\'';
  function mergeSplitSentences(blocks){
    const out = blocks.map(b => ({...b}));
    const isOpen = t => {
      if(!t) return false;
      if(/\n$/.test(t)) return false;
      const s = t.replace(/\s+$/, '');
      if(!s) return false;
      const last = s.slice(-1);
      return !SENT_END.includes(last) && !SENT_CLOSE.includes(last);
    };
    const cutAt = t => {
      for(let i = 0; i < t.length; i++){
        if(SENT_END.includes(t[i])){
          let j = i + 1;
          while(j < t.length && (SENT_CLOSE.includes(t[j]) || SENT_END.includes(t[j]))) j++;
          return j;
        }
      }
      return t.length;
    };
    for(let i = 0; i < out.length; i++){
      if(out[i].type !== 'img') continue;
      let prev = null;
      for(let k = i - 1; k >= 0; k--) if(out[k].type === 'text'){ prev = out[k]; break; }
      if(!prev || !isOpen(prev.value || '')) continue;
      let nxt = null;
      for(let k = i + 1; k < out.length; k++) if(out[k].type === 'text'){ nxt = out[k]; break; }
      if(!nxt) continue;
      const raw = nxt.value || '';
      const c = cutAt(raw);
      if(c <= 0) continue;
      prev.value = (prev.value || '').replace(/\s+$/, '') + raw.slice(0, c);
      nxt.value = raw.slice(c);
      /* 两块文字被拼接后，各自的 rich 只描述原来那半句，留着会显示错位；
         这一段只为「估时长 / 排版」服务，丢掉格式不影响成片 */
      delete prev.rich;
      delete nxt.rich;
    }
    return out.filter(b => !(b.type === 'text' && !(b.value || '').trim()));
  }

  function estimateSlideSec(blocks){
    if(!blocks || !blocks.length) return 0;
    let sec = 0, screens = 0;
    mergeSplitSentences(blocks).forEach(b => {
      if(b.type === 'img'){
        sec += 3; screens++;
        return;
      }
      /* 每个文字块独立排版：图片会把它切成两段，行数要分开算 */
      let left = Math.ceil(b.value.replace(/\s/g, '').length / 15);
      while(left > 0){
        const n = Math.min(4, left);
        sec += Math.max(3, n * 1.2);
        left -= n;
        screens++;
      }
    });
    if(!screens) return 0;
    return Math.max(3, Math.round(sec - 0.35 * Math.max(0, screens - 1)));
  }

  /* 说明条：幻灯片模式给真实的排版预览，AI 模式给「接下来会发生什么」。
     注意别写死文案——这里曾经写着「已选吉卜力 BGM 池」，而 BGM 早就砍了。 */
  function updateAiNote(){
    const note = document.getElementById('aiNoteBody');
    if(!note) return;

    if(currentMode !== 'slide'){
      /* 编剧 agent 已经给出真实分析时不再覆盖（applyStoryboard 标了 src=analysis） */
      if(note.dataset.src === 'analysis') return;
      const key = 'ai:' + currentDur;
      if(note.dataset.mode !== key){
        note.dataset.mode = key;
        const n = Math.max(2, Math.min(6, Math.round(currentDur / 5)));
        const mood = moodByDay[selKey] || '未标记';
        note.innerHTML = `<b>接下来：</b>进创作页先挑一个风格和时长，点「生成分镜脚本」，`
          + `编剧 agent 会把「${escHtml(mood)}」这一天排成约 <b>${n}</b> 个镜头；`
          + `每镜出片前先让视觉模型看照片，只让照片里有的东西动。`;
      }
      return;
    }

    const blocks = serializeDiary();
    const chars = blocks.filter(b => b.type === 'text')
      .reduce((n, b) => n + b.value.replace(/\s/g, '').length, 0);
    const photos = blocks.filter(b => b.type === 'img').length;
    note.dataset.mode = 'slide';

    if(!chars){
      note.innerHTML = '<b>成片预览：</b>写两句日记，这里会显示它会拆成几屏、大概多长。';
      return;
    }
    const sec = estimateSlideSec(blocks);
    const screens = Math.ceil(Math.ceil(chars / 15) / 4);
    note.innerHTML = `<b>成片预览：</b>${chars} 字拆成 <b>${screens}</b> 屏文字`
      + (photos ? ` + <b>${photos}</b> 张照片` : '')
      + `，全片约 <b>${sec}</b> 秒，本地渲染不花钱。`;
  }

  function refreshEstimate(){
    const warn = document.getElementById('pickWarn');
    const estEl = document.getElementById('estSec');
    if(!warn || !estEl || typeof serializeDiary !== 'function') return;

    updateAiNote();
    const blocks = serializeDiary();
    const hasText = blocks.some(b => b.type === 'text' && b.value.trim());
    const photos = blocks.filter(b => b.type === 'img').length;
    const chars = blocks.filter(b => b.type === 'text')
      .reduce((n, b) => n + b.value.replace(/\s/g, '').length, 0);

    if(currentMode === 'slide'){
      if(!hasText){
        estEl.textContent = '—';
        warn.textContent = photos
          ? '只有照片不行哦 —— 写两句吧，短片里总得有你的文字'
          : '先写一句日记吧';
        warn.classList.add('show');
        return;
      }
      const sec = estimateSlideSec(blocks);
      estEl.textContent = sec + ' 秒';
      if(sec > 120){
        warn.textContent = `内容太长（约 ${sec} 秒），最长支持 2 分钟，精简一点吧`;
        warn.classList.add('show');
      }else if(sec > 60){
        warn.textContent = `约 ${sec} 秒，超过 1 分钟，生成会久一些`;
        warn.classList.add('show');
      }else{
        warn.textContent = '';
        warn.classList.remove('show');
      }
    }else{
      estEl.textContent = '—';
      warn.textContent = photos ? '' : '「让照片动起来」至少要 1 张照片';
      warn.classList.toggle('show', !photos);
    }
  }

  /* ===== 正文照片：小缩略图 + 文件名胶囊 + 悬停大图 ===== */
  function photoName(b){
    if(b.name) return b.name;
    const last = String(b.src || '').split('?')[0].split('/').pop();
    return last || '图片';
  }

  /* 悬停预览浮层：单例，跟着鼠标所在的那张图定位 */
  const phPreview = (() => {
    const box = document.createElement('div');
    box.id = 'phPreview';
    box.innerHTML = '<img alt="">';
    document.body.appendChild(box);
    return box;
  })();

  function hidePhotoPreview(){ phPreview.classList.remove('on'); }

  function positionPreview(wrap){
    const r = wrap.getBoundingClientRect();
    const gap = 8, pad = 10, decor = 14;             /* decor = 浮层 padding + border 的高度 */
    const img = phPreview.querySelector('img');
    const ceil = Math.round(window.innerHeight * 0.36);
    const avail = Math.round(r.top - gap - pad);     /* 胶囊上方还剩多少空间 */

    /* 上方有空间就按空间压一下预览高度，保证整个浮层露在胶囊上方，不压住正文 */
    img.style.maxHeight = (avail >= 100 ? Math.min(avail - decor, ceil) : ceil) + 'px';

    let pw = phPreview.offsetWidth, ph = phPreview.offsetHeight;
    let left = r.left + r.width / 2 - pw / 2;        /* 水平居中于胶囊 */
    left = Math.max(pad, Math.min(left, window.innerWidth - pw - pad));

    let top = r.top - ph - gap;                      /* 默认浮在胶囊正上方 */
    if(top < pad){
      /* 胶囊贴着页面顶部、上面真放不下，才翻到下方 */
      img.style.maxHeight = ceil + 'px';
      ph = phPreview.offsetHeight;
      top = r.bottom + gap;
    }
    top = Math.max(pad, Math.min(top, window.innerHeight - ph - pad));
    phPreview.style.left = left + 'px';
    phPreview.style.top = top + 'px';
  }

  function showPhotoPreview(wrap){
    const src = wrap.dataset.src;
    if(!src) return;
    const img = phPreview.querySelector('img');
    img.onload = () => { if(phPreview.classList.contains('on')) positionPreview(wrap); };
    img.src = photoSrc(src);
    phPreview.classList.add('on');
    positionPreview(wrap);          /* 缓存命中时立即定位，未加载完再由 onload 校正 */
  }
  window.addEventListener('scroll', hidePhotoPreview, true);

  /* ===== 拖动照片时的插入位置光标：告诉用户这张图会落在哪两个字符之间 ===== */
  const dropCaret = (() => {
    const d = document.createElement('div');
    d.id = 'dropCaret';
    document.body.appendChild(d);
    return d;
  })();
  let caretRaf = 0, caretPoint = null;

  function caretRangeAt(x, y){
    const el = document.getElementById('diaryText');
    let range = null;
    if(document.caretRangeFromPoint){
      range = document.caretRangeFromPoint(x, y);
    }else if(document.caretPositionFromPoint){
      const p = document.caretPositionFromPoint(x, y);
      if(p){ range = document.createRange(); range.setStart(p.offsetNode, p.offset); range.collapse(true); }
    }
    if(!range || !el.contains(range.startContainer)) return null;
    return range;
  }

  function paintDropCaret(){
    caretRaf = 0;
    if(!caretPoint){ dropCaret.classList.remove('on'); return; }
    const range = caretRangeAt(caretPoint.x, caretPoint.y);
    if(!range){ dropCaret.classList.remove('on'); return; }
    const rects = range.getClientRects();
    let r = rects && rects.length ? rects[0] : null;
    if(!r || (!r.height && !r.width)) r = range.getBoundingClientRect();
    const h = Math.max((r && r.height) || 0,
      Math.round((parseFloat(getComputedStyle(document.getElementById('diaryText')).lineHeight) || 22) * 0.86));
    const left = (r && (r.left || r.x)) || caretPoint.x;
    const top = (r && (r.top || r.y)) || (caretPoint.y - h / 2);
    dropCaret.style.left = Math.round(left) + 'px';
    dropCaret.style.top = Math.round(top) + 'px';
    dropCaret.style.height = Math.round(h) + 'px';
    dropCaret.classList.add('on');
  }

  function trackDropCaret(x, y){
    caretPoint = {x, y};
    if(!caretRaf) caretRaf = requestAnimationFrame(paintDropCaret);   /* 高频 dragover 节流 */
  }

  function hideDropCaret(){
    caretPoint = null;
    if(caretRaf){ cancelAnimationFrame(caretRaf); caretRaf = 0; }
    if(dropCaret) dropCaret.classList.remove('on');
  }

  /* 正文里的照片节点：不显示原图，只用行内文件胶囊（悬停看预览），可拖动换位置 */
  const PH_ICON = '<svg class="ph-ico" viewBox="0 0 24 24" aria-hidden="true">'
    + '<rect width="24" height="24" rx="5" fill="#4B9BFF"/>'
    + '<circle cx="8" cy="8.6" r="1.7" fill="#fff"/>'
    + '<path d="M4 17.6l4.4-5 3.1 3.4 3.3-4.2L20 17.6z" fill="#fff"/></svg>';

  function makePhotoNode(b){
    const wrap = document.createElement('span');
    wrap.className = 'ph-wrap';
    wrap.contentEditable = 'false';
    wrap.draggable = true;
    wrap.dataset.imgId = b.id;
    wrap.dataset.src = b.src;
    wrap.dataset.name = photoName(b);
    wrap.setAttribute('aria-label', '照片 ' + photoName(b));
    wrap.innerHTML = `<span class="ph-chip">${PH_ICON}<span class="ph-fn" title="${escHtml(photoName(b))}">${escHtml(photoName(b))}</span>`
      + `<button class="ph-x" title="移除这张">×</button></span>`;
    wrap.querySelector('.ph-x').onclick = ev => {
      ev.preventDefault();
      ev.stopPropagation();
      hidePhotoPreview();
      wrap.remove();
      onDiaryChanged();
    };
    wrap.addEventListener('dragstart', ev => {
      hidePhotoPreview();
      hideDropCaret();
      dragImgId = b.id;
      wrap.classList.add('dragging');
      ev.dataTransfer.effectAllowed = 'move';
      try{ ev.dataTransfer.setData('text/plain', b.id); }catch(e){}
    });
    wrap.addEventListener('dragend', () => {
      wrap.classList.remove('dragging');
      dragImgId = null;
      hideDropCaret();
    });
    wrap.addEventListener('pointerenter', ev => {
      if(ev.pointerType === 'touch') return;
      showPhotoPreview(wrap);
    });
    wrap.addEventListener('pointerleave', hidePhotoPreview);
    return wrap;
  }

  /* 从 DOM 读回块序列：图片落在哪两个字符之间，就在那里切出一个文字块。
     文字段按 HTML 读（粗细/字号/字体要留住），再用 cleanRichHtml 洗一遍，
     value 由同一份 HTML 推出来 —— 所以「有格式」不会影响字数和分镜。

     注意：这里必须 cloneNode。若把真节点搬进临时容器，编辑器里的内容就被摘走了。 */
  function serializeDiary(){
    const el = document.getElementById('diaryText');
    const out = [];
    if(!el) return out;
    let seg = [];
    const flush = () => {
      if(!seg.length) return;
      const holder = document.createElement('div');
      seg.forEach(n => holder.appendChild(n));
      seg = [];
      const html = cleanRichHtml(holder.innerHTML);
      const plain = normalizeText(html);
      if(!plain.trim()) return;
      const b = {type:'text', value: plain};
      if(hasRichMarkup(html)) b.rich = html;
      out.push(b);
    };
    const isChip = n => n.nodeType === 1 && n.classList && n.classList.contains('ph-wrap');
    const walk = parent => {
      Array.from(parent.childNodes).forEach(c => {
        if(isChip(c)){
          flush();
          out.push({type:'img', id:c.dataset.imgId, src:c.dataset.src, name:c.dataset.name || ''});
          return;
        }
        /* 照片被格式包住了（全选之后点加粗就会这样）：往里走一步把照片摘出来。
           外层那层格式不要了 —— 一张照片本来就把这一段切成两块，
           留着半截 <b> 会把文件名当文字存进去（V2-41） */
        if(c.nodeType === 1 && c.querySelector && c.querySelector('.ph-wrap')){ walk(c); return; }
        seg.push(c.cloneNode(true));
      });
    };
    walk(el);
    flush();
    return out;
  }

  function updateDiaryMeta(){
    const blocks = BLOCKS[selKey] || [];
    const text = blocks.filter(b => b.type === 'text').map(b => b.value).join('');
    const photos = blocks.filter(b => b.type === 'img').length;
    const el = document.getElementById('diaryMeta');
    if(el) el.textContent = `${mdLabel(selKey)} · 日记 · ${diaryWordCount(text)} 字`
      + (photos ? ` · ${photos} 张照片` : ' · 还没有照片');
  }

  function onDiaryChanged(){
    const blocks = serializeDiary();
    BLOCKS[selKey] = blocks;
    DIARIES[selKey] = blocks.filter(b => b.type === 'text').map(b => b.value).join('\n');
    updateDiaryMeta();
    paintSaveState();                 /* 第一次落笔就把「保存日记」点亮 */
    if(typeof refreshEstimate === 'function') refreshEstimate();
    clearTimeout(diaryTimer);
    diaryTimer = setTimeout(() => {
      /* 这里只保证「刷新不丢」：还没保存的新日记仍是草稿，
         已保存过的那篇改动会顺手同步——改一个字不必再点一次保存 */
      saveBlocks();
    }, 500);
  }

  function renderDiary(){
    Object.keys(BLOCKS).forEach(d => {
      DIARIES[d] = (BLOCKS[d] || []).filter(b => b.type === 'text').map(b => b.value).join('\n');
    });

    const el = document.getElementById('diaryText');
    el.innerHTML = '';
    blocksOf(selKey).forEach(b => {
      if(b.type === 'img') el.appendChild(makePhotoNode(b));
      else if(b.rich) el.insertAdjacentHTML('beforeend', richHtmlOf(b));
      else el.appendChild(document.createTextNode(b.value));
    });

    updateDiaryMeta();
    const mood = moodByDay[selKey];
    document.getElementById('moodBadge').innerHTML = mood
      ? `<i style="background:${MOOD_COLORS[mood]||'#FF7A59'}"></i>心情：${mood} · 点击修改`
      : `<i style="background:#E4DCCB"></i>还没标记心情 · 点我标记`;
    const am = document.getElementById('aiMood');
    if(am) am.textContent = mood || '未标记';
    renderMonthProgress();          /* 进度条跟着「正在看的那个月」走 */
    renderPhotos();
    if(typeof refreshEstimate === 'function') refreshEstimate();
    paintSaveState();
  }

  /* ===== 照片：上传到后端 → 生成时当图生视频的首帧 ===== */
  let photoBusy = false;
  let photoTarget = '';            /* ''=首页正文；'create'=创作页分屏末尾追加 */
  let photoHint = '';              /* 上传完在这行留一句回执，比弹窗轻 */

  function renderPhotos(){
    const row = document.getElementById('photoRow');
    if(!row) return;
    row.innerHTML = '';
    const add = document.createElement('div');
    add.className = 'photo-add' + (photoBusy ? ' busy' : '');
    add.textContent = photoBusy ? '上传中…' : '+ 加照片';
    add.title = '上传后会插在光标所在位置，之后可以拖动它改变在日记里的位置';
    add.onclick = () => {
      if(photoBusy) return;
      photoTarget = '';              /* 首页加的图落在正文光标处 */
      rememberCursor();
      document.getElementById('photoInput').click();
    };
    row.appendChild(add);
    const hint = document.createElement('span');
    hint.style.cssText = 'font-size:11.5px;color:var(--faint);line-height:1.4;';
    hint.textContent = photoHint || '照片插在哪句话后面，成片里就在哪一屏出现';
    row.appendChild(hint);
  }

  /* 记住光标，让上传回来的照片落在用户刚才点击的位置 */
  let savedRange = null;
  function rememberCursor(){
    const el = document.getElementById('diaryText');
    const sel = window.getSelection();
    if(sel && sel.rangeCount && el.contains(sel.anchorNode)){
      savedRange = sel.getRangeAt(0).cloneRange();
    }
  }

  function insertPhotoNode(b){
    const el = document.getElementById('diaryText');
    const node = makePhotoNode(b);
    let range = null;
    const sel = window.getSelection();
    if(sel && sel.rangeCount && el.contains(sel.anchorNode)) range = sel.getRangeAt(0);
    else if(savedRange && el.contains(savedRange.startContainer)) range = savedRange;

    if(range){
      range.deleteContents();
      range.insertNode(node);
      /* 把插入点挪到这张图后面：一次粘多张时顺序不会反 */
      try{
        const after = document.createRange();
        after.setStartAfter(node);
        after.collapse(true);
        savedRange = after.cloneRange();
        const s2 = window.getSelection();
        if(s2 && el.contains(s2.anchorNode)){ s2.removeAllRanges(); s2.addRange(after); }
      }catch(err){ savedRange = null; }
    }else{
      el.appendChild(node);
      savedRange = null;
    }
    onDiaryChanged();
  }

  /* 手机原图动辄 5MB+，且万相不接受带透明通道的 PNG：先在前端压成 JPEG */
  function compressPhoto(file){
    return new Promise((resolve, reject) => {
      const img = new Image();
      const objUrl = URL.createObjectURL(file);
      img.onload = () => {
        const max = 1600;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(objUrl);
        c.toBlob(b => b ? resolve(b) : reject(new Error('图片压缩失败')), 'image/jpeg', 0.88);
      };
      img.onerror = () => { URL.revokeObjectURL(objUrl); reject(new Error('这张图读不出来')); };
      img.src = objUrl;
    });
  }

  /* 上传一张照片 → {src, name}。首页、创作页、日记详情页三处共用这一个口子：
     压缩规则、字段名、失败文案只有一份，改起来不会漏。 */
  async function postPhoto(file, fallbackName){
    const blob = await compressPhoto(file);
    const base = (file.name || 'photo').replace(/\.[^.]+$/, '');
    const fd = new FormData();
    fd.append('file', blob, base + '.jpg');
    const r = await fetch(API_BASE + '/api/photo', {method: 'POST', body: fd}).then(x => x.json());
    if(!r.ok) throw new Error(r.detail || r.error || '上传失败');
    /* 剪贴板来的图没有真文件名（叫 image.png / blob），给个能认的名字 */
    const raw = (file.name || '').trim();
    const generic = !raw || /^blob/i.test(raw) || /^image\.(png|jpe?g|webp|gif)$/i.test(raw);
    return {src: r.url, name: generic ? (fallbackName || '照片.jpg') : raw};
  }

  async function uploadPhotos(files){
    const input = document.getElementById('photoInput');
    if(input) input.value = '';
    if(!files.length) return;
    photoBusy = true;
    renderPhotos();
    const addBtn = document.getElementById('addPhotoBlock');
    const addBtnAI = document.getElementById('dAddPhoto');
    const pending = photoTarget === 'create' ? [addBtn, addBtnAI].filter(Boolean) : [];
    pending.forEach(b => { b.disabled = true; b.textContent = '上传中…'; });
    let ok = 0;
    try{
      const list = files.slice(0, 6);
      for(const f of list){
        const up = await postPhoto(f, `粘贴${ok + 1}.jpg`);
        if(photoTarget === 'create'){
          /* 创作页加的图：直接排在分屏末尾，不去动首页的光标位置 */
          editBlocks(selKey).push({type:'img', id:'img_' + Date.now() + '_' + ok, src: up.src, name: up.name});
        }else{
          insertPhotoNode({type:'img', id:'img_' + Date.now() + '_' + ok, src: up.src, name: up.name});
        }
        ok++;
      }
      if(photoTarget === 'create'){
        commitSlide(currentMode === 'ai'
          ? `已加 ${ok} 张照片 · 分镜要重新生成才用得上`
          : `已加 ${ok} 张照片 · 排在最后 · 按住左边的手柄可以挪到想要的位置`);
        renderDays(); renderRecents();
      }else{
        saveBlocks();
        renderDays(); renderRecents();
        photoHint = `已加 ${ok} 张照片 · 拖动照片可以调整它在日记里的位置`;
      }
    }catch(e){
      alert('照片上传失败：' + String(e.message || e));
    }finally{
      photoBusy = false;
      pending.forEach(b => { b.disabled = false; b.textContent = '＋ 加一张照片'; });
      photoTarget = '';
      renderPhotos();
    }
  }

  document.getElementById('photoInput').addEventListener('change', e => {
    uploadPhotos([...e.target.files]);
  });
  /* 也支持直接把照片拖进日记区 */
  const workbench = document.querySelector('.diary-strip');
  if(workbench){
    workbench.addEventListener('dragover', e => { e.preventDefault(); });
    workbench.addEventListener('drop', e => {
      if(!e.dataTransfer || !e.dataTransfer.files.length) return;
      e.preventDefault();
      uploadPhotos([...e.dataTransfer.files].filter(f => f.type.startsWith('image/')));
    });
  }

  const diaryEl = document.getElementById('diaryText');
  /* 排版菜单：首页和日记详情页同一套按钮（粗体 / 字号 / 字体 / 颜色 / 表情） */
  mountRichBar(document.getElementById('homeTools'), () => document.getElementById('diaryText'));
  diaryEl.addEventListener('input', onDiaryChanged);
  diaryEl.addEventListener('paste', e => {
    const dt = e.clipboardData || window.clipboardData;
    if(!dt) return;
    /* 剪贴板里带图（截图、复制来的图片）就直接变成正文里的缩略图，落在光标处 */
    const imgs = [...(dt.items || [])]
      .filter(it => it.kind === 'file' && /^image\//.test(it.type || ''))
      .map(it => { try{ return it.getAsFile(); }catch(err){ return null; } })
      .filter(Boolean);
    if(imgs.length){
      e.preventDefault();
      rememberCursor();      /* 先钉住光标，等上传回来再插到原位 */
      uploadPhotos(imgs);
      return;
    }
    e.preventDefault();
    const txt = dt.getData('text/plain');
    if(txt) document.execCommand('insertText', false, txt);
  });
  /* 回车只插 <br>：浏览器自己回车会包一层 <div>，一个段落就变成了两块（V2-45）。
     中文输入法选词时的回车（isComposing）要放过去，否则候选词打不出来 */
  diaryEl.addEventListener('keydown', e => {
    if(e.key === 'Enter' && !e.isComposing){
      e.preventDefault();
      insertSoftBreak(diaryEl);
      onDiaryChanged();
    }
  });
  /* 拖动正文里的照片换位置：实时显示插入光标，落在哪两个字符之间就插到那里 */
  diaryEl.addEventListener('dragover', e => {
    if(!dragImgId) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    trackDropCaret(e.clientX, e.clientY);
  });
  /* 拖出日记区时把光标收掉，别让它停在原地误导 */
  document.addEventListener('dragover', e => {
    if(dragImgId && !diaryEl.contains(e.target)) hideDropCaret();
  });
  diaryEl.addEventListener('drop', e => {
    if(!dragImgId) return;
    e.preventDefault();
    const wrap = diaryEl.querySelector('.ph-wrap[data-img-id="' + dragImgId + '"]');
    if(wrap){
      const range = caretRangeAt(e.clientX, e.clientY);
      if(range && !wrap.contains(range.startContainer)){
        range.deleteContents();
        range.insertNode(wrap);
      }
    }
    dragImgId = null;
    hideDropCaret();
    onDiaryChanged();
  });
  diaryEl.addEventListener('blur', () => {
    saveBlocks();
    try{ localStorage.setItem('sgj_diaries', JSON.stringify(DIARIES)); }catch(e){}
    /* 写完离开输入框：日历上的绿点、本月进度、「最近」都要跟着变。
       打字过程中不重画（每敲一个字都重排日历太浪费），失焦一次就够。 */
    renderDays();
    renderRecents();
  });

  /* 首屏：日期、月历、最近、正文、去年今天 —— 全部由「今天」推出来 */
  renderTopDate(); renderDays(); renderRecents(); renderDiary(); renderLastYear();

  /* ===== 心情弹窗 ===== */
  const overlay = document.getElementById('moodOverlay');
  const grid = document.getElementById('moodGrid');
  function openMood(day){
    grid.innerHTML = '';
    /* 从详情页进来改的可能不是今天：标题照写「今天」会把人绕进去（V2-46） */
    const title = document.getElementById('moodTitle');
    if(title) title.textContent = day === TODAY_KEY ? 'Hi，今天心情怎么样' : 'Hi，这天心情怎么样';
    const sub = document.getElementById('moodSub');
    if(sub){
      sub.textContent = day === TODAY_KEY
        ? '选一个粘土小人代表今天 · 会标记在日历上'
        : `${mdLabel(day)} · 选一个粘土小人 · 会标记在日历上`;
    }
    MOOD_LIST.forEach(name => {
      const b = document.createElement('div');
      b.className = 'mood-blob' + (moodByDay[day]===name?' selected':'');
      const shape = name === '自定义'
        ? '<div class="face-shape face-custom"><b>+</b></div>'
        : `<div class="face-shape" style="background:${MOODS[name].color};border-radius:${44+(name.length*3)%9}% ${53-(name.length*2)%8}% ${46}% ${54}% / ${53}% ${47}% ${56-(name.length*2)%7}% ${44}%">`+
          `<svg viewBox="0 0 52 44">${MOODS[name].face}</svg></div>`;
      b.innerHTML = shape + `<span>${name}</span>`;
      b.onclick = () => {
        let final = name;
        if(name === '自定义'){
          const v = prompt('自定义心情（2-4 个字）：');
          if(!v) return;
          final = v;
        }
        moodByDay[day] = final;
        saveMoods();                   /* 心情以前只存在内存里，刷新就没了 */
        /* 标心情是一次明确的记录动作，不再是「顺手看一眼」——
           所以它直接落成一篇（哪怕这天还没写字）。文字和照片要等「保存日记」，
           因为打字是连续动作，不适合每敲一个字就多一篇。 */
        SAVED.add(day);
        persistLocal();
        scheduleDiaryPush(day);        /* 连着日记一起落库 */
        if(day === selKey){
          const am = document.getElementById('aiMood');
          if(am) am.textContent = final;
          document.getElementById('moodBadge').innerHTML =
            `<i style="background:${MOOD_COLORS[final]||'#FF7A59'}"></i>心情：${final} · 点击修改`;
        }
        closeMood(); renderDays(); renderRecents(); renderDiary(); renderLastYear();
        if(currentView === 'entry' && day === curEntryKey){
          /* 详情页改心情：徽章、字数行、日历一起跟着变；这篇已经在本子里，改完即同步 */
          paintEntryHead();
          entryTouched('心情改好了 · 这篇跟着更新');
          noteGlobal(`心情改成「${final}」了`);
        }
        if(day === selKey && currentView !== 'entry'){
          paintSaveState();
          noteGlobal(dayHasContent(day)
            ? `心情记下了 · ${mdLabel(day)} 这篇也跟着更新了`
            : `心情记下了 · ${mdLabel(day)} 现在是一篇「只有心情」的日记`);
        }
      };
      grid.appendChild(b);
    });
    overlay.classList.remove('hidden');
  }
  function closeMood(){ overlay.classList.add('hidden'); }
  document.getElementById('moodClose').onclick = closeMood;
  overlay.onclick = e => { if(e.target === overlay) closeMood(); };
  document.addEventListener('keydown', e => {
    if(e.key !== 'Escape') return;
    if(!overlay.classList.contains('hidden')){ closeMood(); return; }
    /* 自己弹出的对话框也要能 ESC 掉：改日期、确认删除都是模态，拦住时不该没出口 */
    const masks = document.querySelectorAll('.en-mask');
    if(masks.length){ masks[masks.length - 1].remove(); return; }
    closeShareMenu();
  });
  document.getElementById('moodBadge').onclick = () => openMood(selKey);

  /* ===== 保存日记：日记唯一的产生入口之一（另一个是标心情） ===== */
  const btnSaveDiary = document.getElementById('btnSaveDiary');
  if(btnSaveDiary) btnSaveDiary.onclick = () => saveDiaryNow();
  /* Ctrl/⌘ + S 也能存。浏览器自带的「保存网页」在首页被接管，
     免得用户按了之后下载了一个 html 还以为日记存好了 */
  document.addEventListener('keydown', e => {
    if(!(e.ctrlKey || e.metaKey) || String(e.key).toLowerCase() !== 's') return;
    if(currentView !== 'home') return;
    e.preventDefault();
    if(!SAVED.has(selKey)) saveDiaryNow();
    else noteGlobal('这篇已经在日记本里了 · 改动会自动跟着存');
  });

  /* ===== 日期导航：按真实日历走，跨月、跨年都对 ===== */
  function shiftDay(delta){
    const d = keyToDate(selKey) || TODAY;
    d.setDate(d.getDate() + delta);
    if(d > TODAY){ warnFuture(d); return; }        /* 明天还没来，不往前走 */
    selectKey(dateKey(d));
  }
  document.getElementById('prevDay').onclick = () => shiftDay(-1);
  document.getElementById('nextDay').onclick = () => shiftDay(1);
  document.getElementById('todayBack').onclick = () => selectKey(TODAY_KEY);

  /* 左栏翻月：只换「正在看哪个月」，不动选中那天 ——
     翻到 10 月是想回看，不是想把正文切走 */
  function shiftMonth(delta){
    const m = calYM.m + delta;
    const t = new Date(calYM.y, m, 1);
    if(t > new Date(TODAY.getFullYear(), TODAY.getMonth(), 1)) return;   /* 不进未来月 */
    calYM = {y: t.getFullYear(), m: t.getMonth()};
    renderDays();
  }
  document.getElementById('calPrev').onclick = () => shiftMonth(-1);
  document.getElementById('calNext').onclick = () => shiftMonth(1);

  /* ============================================================
     页面切换：首页 / 创作页 / 日记本 / 我的作品
     ============================================================ */
  function switchView(v){
    /* 离开日记详情页之前先收尾：那一页的改动是「随写随存」，
       落库、清空判定、首页正文重画都在这里做一次（D-14） */
    if(currentView === 'entry' && v !== 'entry') flushEntryEdit();
    currentView = v;
    /* 只在「首页」和「创作」之间来回时改记忆；去日记本/我的作品不碰它，
       这样点回「首页」才知道原来停在哪一层 */
    if(v === 'home') homeTabSub = 'home';
    if(v === 'create') homeTabSub = 'create';
    /* 同理：「我的作品」也有列表和播放页两层（E-3） */
    if(v === 'works') worksTabSub = 'list';
    if(v === 'work') worksTabSub = 'work';
    /* 日记详情页属于「日记本」这一路，离开时记住，点回来还落在这篇上（E-1） */
    if(v === 'diary') diaryTabSub = 'list';
    if(v === 'entry') diaryTabSub = 'entry';
    document.querySelectorAll('.nav a').forEach(a =>
      /* 创作页属于「首页」这一路、播放页属于「我的作品」、详情页属于「日记本」，
         高亮要挂在上一层，别让三个 tab 全灰 */
      a.classList.toggle('active',
        a.dataset.view === (v === 'create' ? 'home'
          : v === 'work' ? 'works'
          : v === 'entry' ? 'diary' : v)));
    ['home','create','diary','works','work','entry'].forEach(k => {
      const el = document.getElementById('view-' + k);
      if(el) el.classList.toggle('hidden', k !== v);
    });
    /* 「首页」会把你带回创作页时，至少让 hover 能看出这句话是什么意思 */
    const homeTab = document.querySelector('.nav a[data-view="home"]');
    if(homeTab){
      homeTab.title = homeTabSub === 'create'
        ? (v === 'create' ? '回首页' : '回到刚才的创作页')
        : '';
    }
    const worksTab = document.querySelector('.nav a[data-view="works"]');
    if(worksTab){
      worksTab.title = worksTabSub === 'work'
        ? (v === 'work' ? '回作品列表' : '回到刚才那条作品')
        : '';
    }
    const diaryTab = document.querySelector('.nav a[data-view="diary"]');
    if(diaryTab){
      diaryTab.title = diaryTabSub === 'entry'
        ? (v === 'entry' ? '回日记本' : '回到刚才那篇日记')
        : '';
    }
    if(v === 'create') openCreate();
    if(v === 'diary') renderDiaryBook();
    if(v === 'works') renderWorks();
    if(v === 'work') renderWorkPage();
    if(v === 'entry') renderEntryPage();
    /* 切走时把手机里的成片停住 —— 它只是被 hidden，不会自己停 */
    if(v !== 'create'){
      const sv = document.getElementById('screenVideo');
      if(sv && !sv.paused) sv.pause();
    }
    if(v !== 'work'){
      const wv = document.getElementById('workVideo');
      if(wv && !wv.paused) wv.pause();
    }
    window.scrollTo({top:0, behavior:'smooth'});
  }
  document.querySelectorAll('.nav a').forEach(a => {
    a.onclick = e => {
      e.preventDefault();
      const want = a.dataset.view;
      if(want === 'diary'){
        /* 已经在详情页了还点「日记本」，那就是想回列表 */
        if(currentView === 'entry'){ switchView('diary'); return; }
        switchView(diaryTabSub === 'entry' && curEntryKey && hasEntry(curEntryKey) ? 'entry' : 'diary');
        return;
      }
      if(want === 'works'){
        /* 已经在播放页了还点「我的作品」，那就是真想退出去看列表 */
        if(currentView === 'work'){ switchView('works'); return; }
        switchView(worksTabSub === 'work' && findWork(curWorkId) ? 'work' : 'works');
        return;
      }
      if(want !== 'home'){ switchView(want); return; }
      /* 已经在创作页了还点「首页」，那就是真想退出去（创作页左边也有「← 回首页」） */
      if(currentView === 'create'){ switchView('home'); return; }
      switchView(homeTabSub === 'create' ? 'create' : 'home');
    };
  });

  /* 跳到某一天：回首页 + 选中 + 光标落到日记里 */
  function openDay(key){
    switchView('home');
    selectKey(key || selKey);
    setTimeout(() => {
      const t = document.getElementById('diaryText');
      if(!t) return;
      t.focus();
      /* contenteditable 不是 input：它没有 setSelectionRange（真浏览器也一样），
         要用 Range 把光标放到末尾。以前这行会抛 TypeError，只是没人看控制台。 */
      try{
        const r = document.createRange();
        r.selectNodeContents(t);
        r.collapse(false);
        const s = window.getSelection();
        if(s){ s.removeAllRanges(); s.addRange(r); }
      }catch(e){ /* 放不上光标不影响写字，聚焦已经够用 */ }
    }, 260);
  }

  /* ===== 日记本页 ===== */
  /* 选择模式（E-2）：整页列表变「可勾选」，底部浮出批量操作条。
     状态只有两个：picking 开/关 + picked 这个集合。 */
  let picking = false;
  const picked = new Set();

  /* 日记本里的所有篇目：和「最近」「本月进度」同一份判断，不另开标准 */
  function diaryKeys(){
    return entryKeys();
  }

  function paintPick(){
    const n = picked.size;
    const txt = document.getElementById('pickCountText');
    if(txt) txt.innerHTML = `已选 <b>${n}</b> 篇`;
    const del = document.getElementById('pickDelete');
    if(del){
      del.disabled = n === 0;
      del.textContent = n ? `删除这 ${n} 篇` : '删除选中';
    }
  }

  function renderDiaryBook(){
    const grid = document.getElementById('diaryGrid');
    const keys = diaryKeys();
    document.getElementById('diaryCount').textContent = keys.length;

    /* 勾选集合里可能留着已经被删掉的日子，先清掉再算按钮状态 */
    [...picked].forEach(k => { if(keys.indexOf(k) < 0) picked.delete(k); });

    const toggle = document.getElementById('pickToggle');
    toggle.classList.toggle('on', picking);
    toggle.textContent = picking ? '完成' : '选择';
    /* 注意 id 不能叫 pickBar：日历那块「本月已拾起」的进度条已经用了这个 id，
       getElementById 只会返回先出现的那个，批量条会永远藏着（本次踩过） */
    document.getElementById('pickBarBox').classList.toggle('hidden', !picking);
    paintPick();

    grid.innerHTML = '';
    keys.forEach(k => {
      const d = keyToDate(k);
      const txt = textOf(k).trim();
      const mood = moodByDay[k];
      const imgs = (BLOCKS[k] || []).filter(b => b.type === 'img').length;
      const on = picked.has(k);
      const card = document.createElement('div');
      card.className = 'd-card' + (on ? ' selected' : '');
      card.innerHTML = `
        <div class="d-head">
          ${picking ? `<span class="d-pick">✓</span>` : ''}
          <span class="d-day">${pad2(d.getMonth() + 1)}.${pad2(d.getDate())}</span>
          ${mood
            ? `<span class="d-mood"><span class="mf"><svg viewBox="0 0 52 44">${faceSvg(mood)}</svg></span>${mood}</span>`
            : `<span class="d-mood" style="border-style:dashed;color:#7E7668">未标心情</span>`}
        </div>
        <p class="d-excerpt">${escHtml(txt || `（${imgs} 张照片，没有配字）`)}</p>
        <div class="d-foot">
          <span>${d.getFullYear()} 年 · ${diaryWordCount(txt)} 字</span>
          ${imgs ? `<span>${imgs} 张照片</span>` : ''}
          <span class="d-go">${picking ? '勾上' : '看全文 ›'}</span>
        </div>`;
      card.onclick = () => {
        if(picking){
          if(picked.has(k)) picked.delete(k); else picked.add(k);
          renderDiaryBook();
          return;
        }
        openEntry(k);
      };
      grid.appendChild(card);
    });

    /* 选择模式下不摆「去挑一天」那张卡：正在挑要删的，别塞一个会跳走的按钮 */
    if(!picking){
      const add = document.createElement('div');
      add.className = 'd-card empty';
      add.innerHTML = '<b>+</b>还有没记的日子？<br>点我回日历挑一天';
      add.onclick = () => { switchView('home'); };
      grid.appendChild(add);
    }
  }

  /* 「写一篇」：日记本里唯一的新增入口。
     直接把用户送到今天、光标落进正文 —— 写不写、写哪天，都由用户自己定。 */
  document.getElementById('newEntry').onclick = () => {
    picking = false;
    picked.clear();
    if(hasEntry(TODAY_KEY)){
      switchView('home');
      selectKey(TODAY_KEY);
      noteGlobal('今天已经有一篇了 · 想记别的日子，点左边日历挑一天');
      return;
    }
    openDay(TODAY_KEY);
  };

  document.getElementById('pickToggle').onclick = () => {
    picking = !picking;
    if(!picking) picked.clear();
    renderDiaryBook();
  };
  document.getElementById('pickCancel').onclick = () => {
    picking = false;
    picked.clear();
    renderDiaryBook();
  };
  document.getElementById('pickAll').onclick = () => {
    const keys = diaryKeys();
    /* 已经全选了再点就是「全不选」——一个按钮两种用处，不用记两个按钮 */
    if(picked.size === keys.length) picked.clear();
    else keys.forEach(k => picked.add(k));
    renderDiaryBook();
  };
  document.getElementById('pickDelete').onclick = () => {
    const list = [...picked].sort();
    if(!list.length) return;
    askConfirm({
      title: `删掉这 ${list.length} 篇？`,
      text: `${list.map(k => mdLabelY(k)).join('、')}。删掉之后日记和心情一起没，没有撤销；`
        + `用这几天做过的作品不受影响（作品里的素材是出片那一刻的快照）。`,
      ok: '删除',
      danger: true,
      onOk: () => {
        list.forEach(k => removeEntry(k));
        picked.clear();
        picking = false;
        renderDiaryBook();
        refreshHomeAfterChange();
        noteGlobal(`已删除 ${list.length} 篇`);
      }
    });
  };

  /* 删一篇（E-1 的单篇删除也走这里）：块序列、纯文本视图、心情三处一起清，
     再告诉后端删掉那行 —— 少清一处就会留下「看不见但还在」的残影。
     DIARIES 尤其容易漏：它是启动时由 BLOCKS 推导出来的纯文本视图，
     textOf() 在块序列为空时会退回去读它，不清掉那天的绿点会一直亮着。 */
  function removeEntry(key){
    delete BLOCKS[key];
    delete DIARIES[key];
    delete moodByDay[key];
    SAVED.delete(key);              /* 从「已保存名单」里划掉，才算真的没有这篇 */
    persistLocal();
    deleteDiaryRemote(key);
    if(selKey === key) selKey = TODAY_KEY;      /* 删的正好是选中的那天：回到今天 */
  }

  function deleteDiaryRemote(key){
    if(!dataServerOK) return;
    fetch(API_BASE + '/api/diary/' + encodeURIComponent(key), {method: 'DELETE'})
      .then(r => { if(!r.ok && r.status !== 404) throw new Error('HTTP ' + r.status); })
      .catch(e => {
        dataServerOK = false;
        console.warn('删除同步到服务端失败，转回本地模式：', e.message);
      });
  }

  /* 改完之后首页那几块（日历绿点、最近、去年今天、正文）一起重画 */
  function refreshHomeAfterChange(){
    renderDays(); renderRecents(); renderDiary(); renderTopDate(); renderLastYear();
  }

  /* 通用确认框：只给「删了就没有了」的操作用；
     能撤销的一律给撤销按钮而不是确认框（分屏删段落就是这么做的）。 */
  function askConfirm(o){
    const mask = document.createElement('div');
    mask.className = 'en-mask';
    mask.id = 'enAskMask';
    mask.innerHTML = `<div class="en-dialog">
        <h4>${escHtml(o.title || '确定吗？')}</h4>
        <p>${escHtml(o.text || '')}</p>
        <div class="en-acts">
          <button class="ghost" type="button" data-act="cancel">再想想</button>
          <button class="${o.danger ? 'danger' : 'ok'}" type="button" data-act="ok">${escHtml(o.ok || '确定')}</button>
        </div>
      </div>`;
    mask.addEventListener('click', e => {
      const act = e.target.dataset ? e.target.dataset.act : '';
      if(e.target === mask || act === 'cancel'){ mask.remove(); return; }
      if(act === 'ok'){ mask.remove(); if(o.onOk) o.onOk(); }
    });
    document.body.appendChild(mask);
  }

  /* 一句轻提示：删了、搬了总得有个回音，否则不知道自己到底点成没点成 */
  function noteGlobal(msg){
    let el = document.getElementById('toastNote');
    if(!el){
      el = document.createElement('div');
      el.id = 'toastNote';
      el.style.cssText = 'position:fixed;left:50%;bottom:26px;transform:translateX(-50%);'
        + 'z-index:90;background:#2D2A26;color:#FFFDF8;font-size:13px;line-height:1.5;'
        + 'font-family:inherit;padding:10px 20px;border-radius:14px;'
        + 'box-shadow:3px 3px 0 rgba(45,42,38,.22);opacity:0;pointer-events:none;'
        + 'transition:opacity .18s,transform .18s;';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.opacity = '1';
    el.style.transform = 'translateX(-50%) translateY(-6px)';
    clearTimeout(noteGlobal._t);
    noteGlobal._t = setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(-50%)';
    }, 2200);
  }

  /* 带「撤销」的提示条：删掉一段 / 一张照片之后，6 秒内点一下就放回去。
     删除只要一次点击，撤销就不能是一条只能看不能点的黑条（V2-46）。 */
  function noteUndo(msg, onUndo){
    const oldNote = document.getElementById('toastNote');
    if(oldNote) oldNote.style.opacity = '0';
    const prev = document.getElementById('toastUndo');
    if(prev) prev.remove();
    const el = document.createElement('div');
    el.id = 'toastUndo';
    el.style.cssText = 'position:fixed;left:50%;bottom:26px;transform:translateX(-50%);'
      + 'z-index:91;display:flex;align-items:center;gap:14px;'
      + 'background:#2D2A26;color:#FFFDF8;font-size:13px;line-height:1.5;font-family:inherit;'
      + 'padding:9px 10px 9px 18px;border-radius:14px;box-shadow:3px 3px 0 rgba(45,38,30,.22);';
    const text = document.createElement('span');
    text.textContent = msg;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = '撤销';
    btn.style.cssText = 'font-family:inherit;font-size:12.5px;font-weight:700;color:#2D2A26;'
      + 'background:#FFD86B;border:2px solid #2D2A26;border-radius:9px;padding:4px 12px;cursor:pointer;';
    btn.onclick = () => { clearTimeout(el._t); el.remove(); onUndo(); };
    el.appendChild(text);
    el.appendChild(btn);
    document.body.appendChild(el);
    el._t = setTimeout(() => el.remove(), 6000);
  }

  /* ===== 日记详情页（E-1 / D-14） =====
     这一页从「只读全文」改成了「读 + 改合一」：
       · 正文一段段都是 contenteditable，点进去就能改，改完 400ms 自动落库
       · 照片就地换一张 / 删掉 / 点开看大图
       · 顶部一排排版按钮（和首页同一套）：粗体、字号、字体、颜色、表情
       · 底部第一个按钮「去首页出片」转回首页那一篇 —— 那边才有分镜和成片

     和首页并存的担心（V2-29：两处同时开着抢光标）在这里不成立：
     两个编辑器不同时可见，切页时整页重画；共用的是 BLOCKS 这一份数据。 */
  let curEntryKey = '';
  let entryFocusEd = null;        /* 最后点过的正文段：排版按钮作用在它身上 */
  let entrySaveTimer = null;
  let entryPhotoMode = 'add';     /* add = 追加到末尾；swap = 替换某一张 */
  let entrySwapAt = -1;

  function openEntry(key){
    if(!key) return;
    curEntryKey = key;
    switchView('entry');
  }

  function entryBlocks(){ return editBlocks(curEntryKey); }

  /* 页头那行字随改随变：字数、照片数、心情 */
  function paintEntryHead(){
    const k = curEntryKey;
    const d = keyToDate(k);
    if(!d) return;
    const blocks = blocksOf(k);
    const txt = blocks.filter(b => b.type === 'text').map(b => b.value || '').join('\n');
    const imgs = blocks.filter(b => b.type === 'img').length;
    const sub = document.getElementById('entrySub');
    if(sub) sub.textContent = `${d.getFullYear()} 年 · ${WEEK_CN[d.getDay()]} · ${diaryWordCount(txt)} 字`
      + (imgs ? ` · ${imgs} 张照片` : '');
    const moodEl = document.getElementById('entryMood');
    if(moodEl){
      const mood = moodByDay[k];
      /* 心情在这一页也能改（D-15）：徽章本身就是按钮，点开同一个心情面板 */
      moodEl.textContent = mood ? `心情 · ${mood} ✎` : '＋ 标个心情';
      moodEl.className = 'page-sub entry-mood' + (mood ? '' : ' none');
      moodEl.title = mood ? `点一下改掉「${mood}」` : '点一下给这天标个心情';
      moodEl.setAttribute('aria-label', moodEl.title);
    }
  }

  /* 这一页看到的一定是「已经进日记本」的那篇，所以改动不用再点保存：
     写完直接同步（和首页对已保存日记的处理一致） */
  function entryTouched(msg){
    const k = curEntryKey;
    if(!k) return;
    /* DIARIES 是块序列的影子。不同步它，pruneEmptyDays 把 BLOCKS 清掉之后，
       readBlocks 会拿这份旧纯文本把内容「复活」——这篇就永远删不掉了 */
    DIARIES[k] = blocksOf(k).filter(b => b.type === 'text').map(b => b.value).join('\n');
    persistLocal();
    if(dayHasContent(k) || moodByDay[k]) scheduleDiaryPush(k);
    paintEntryHead();
    renderDays();               /* 日历绿点、本月进度跟着变（首页藏着，不费什么） */
    renderRecents();
    const tip = document.getElementById('entrySaved');
    if(tip){
      tip.textContent = msg || '改动已存';
      tip.classList.add('ok');
      clearTimeout(entryTouched._t);
      entryTouched._t = setTimeout(() => {
        tip.textContent = '改动会自动保存';
        tip.classList.remove('ok');
      }, 1800);
    }
  }

  /* 离开这一页之前收尾：清空了的篇不再占着日记本，首页正文也要按新内容重画 */
  function flushEntryEdit(){
    const k = curEntryKey;
    clearTimeout(entrySaveTimer);
    if(k && currentView === 'entry'){
      /* 空段落只在这一刻清：编辑途中就删，用户刚点出来的那一行会当场消失 */
      const blocks = BLOCKS[k];
      if(Array.isArray(blocks)){
        BLOCKS[k] = blocks.filter(b => b.type !== 'text' || String(b.value || '').trim() || b.rich);
      }
      if(!dayHasContent(k) && !moodByDay[k]){
        removeEntry(k);
        curEntryKey = '';
        refreshHomeAfterChange();
        noteGlobal('这篇已经清空，就不留在日记本里了');
        return;
      }
      persistLocal();
    }
    refreshHomeAfterChange();
  }

  function renderEntryPage(){
    const k = curEntryKey;
    if(!k || !hasEntry(k)){ switchView('diary'); return; }
    document.getElementById('entryDate').textContent = mdLabelY(k);
    paintEntryHead();

    /* 正文按块序列排：照片留在它当初被插进去的位置，而不是全堆到文末。
       空文字块也照画（带占位提示），否则用户清空一段之后就没地方再写。 */
    const body = document.getElementById('entryBody');
    body.innerHTML = '';
    entryFocusEd = null;
    const blocks = blocksOf(k);
    if(!blocks.length){
      body.innerHTML = '<div class="en-none">这天只有心情，还没有写字也没有照片。下面随便补一句就行。</div>';
    }else{
      blocks.forEach((b, i) => body.appendChild(entryRow(b, i)));
    }
    const firstEd = body.querySelector('.en-p');
    if(firstEd) entryFocusEd = firstEd;
  }

  /* 一行的渲染：文字段可编辑，照片段带换/删/看三个动作。
     两种行都套一层 .en-row —— 段落右上角的删除、照片的拖动手柄都要一个
     「不是 contenteditable 也不随图点击」的容器落脚（详见 V2-44）。 */
  function entryRow(b, i){
    const row = document.createElement('div');
    row.className = 'en-row';
    row.dataset.bi = String(i);

    if(b.type === 'img'){
      const box = document.createElement('div');
      box.className = 'en-photo';
      box.dataset.bi = String(i);
      box.innerHTML = `
        <span class="en-drag" role="button" tabindex="0"
          title="按住拖动，换到别的位置" aria-label="拖动照片换位置">⠿</span>
        <img src="${mediaUrl(b.src)}" alt="${escHtml(photoName(b))}" loading="lazy" draggable="false">
        <div class="en-ph-meta">
          <span class="en-ph-name" title="${escHtml(photoName(b))}">${escHtml(photoName(b))}</span>
          <small>点图看大图 · 按住图上「⠿」能拖到别的位置（键盘 ↑ ↓ 也行）</small>
        </div>
        <div class="en-ph-acts">
          <button class="en-ph-btn" type="button" data-act="view">看大图</button>
          <button class="en-ph-btn" type="button" data-act="swap">换一张</button>
          <button class="en-ph-btn del" type="button" data-act="del">删掉</button>
        </div>`;
      box.querySelector('img').onclick = () => window.open(mediaUrl(b.src), '_blank');
      box.querySelectorAll('.en-ph-btn').forEach(btn => {
        btn.onclick = () => {
          const act = btn.dataset.act;
          if(act === 'view') window.open(mediaUrl(b.src), '_blank');
          else if(act === 'swap') askSwapPhoto(i);
          else dropEntryBlock(i);
        };
      });
      const handle = box.querySelector('.en-drag');
      handle.addEventListener('pointerdown', ev => startRowDrag(ev, row, i));
      /* 键盘也能挪：手柄聚焦后按 ↑ / ↓ 换一行，触屏和纯键盘用户都有路走 */
      handle.addEventListener('keydown', ev => {
        const step = ev.key === 'ArrowUp' ? -1 : ev.key === 'ArrowDown' ? 1 : 0;
        if(!step) return;
        ev.preventDefault();
        nudgeBlock(i, step);
      });
      row.classList.add('row-photo');
      row.appendChild(box);
      return row;
    }

    const ed = document.createElement('div');
    ed.className = 'en-p';
    /* 用属性而不是 .contentEditable：属性写在 DOM 上，测试和「可编辑」检查都读得到 */
    ed.setAttribute('contenteditable', 'true');
    ed.spellcheck = false;
    ed.dataset.bi = String(i);
    ed.innerHTML = richHtmlOf(b);
    if(!normalizeText(ed.innerHTML).trim()) ed.classList.add('empty');

    const commit = () => {
      const cur = entryBlocks()[i];
      if(!cur) return;
      const html = cleanRichHtml(ed.innerHTML);
      const v = normalizeText(html);
      const richChanged = hasRichMarkup(html)
        ? html !== (cur.rich || '')
        : !!cur.rich;
      if(!richChanged && v === (cur.value || '')) return;
      setBlockRich(cur, html);
      entryTouched();
    };

    ed.addEventListener('focus', () => { entryFocusEd = ed; });
    ed.addEventListener('input', () => {
      ed.classList.toggle('empty', !normalizeText(cleanRichHtml(ed.innerHTML)).trim());
      clearTimeout(entrySaveTimer);
      entrySaveTimer = setTimeout(commit, 400);
    });
    ed.addEventListener('blur', () => { clearTimeout(entrySaveTimer); commit(); });
    /* Enter 只在这一段里换一行：光标落到下一行，还是同一个文字块（D-15） */
    ed.addEventListener('keydown', ev => {
      if(ev.key !== 'Enter' || ev.isComposing) return;
      ev.preventDefault();
      insertSoftBreak(ed);
      /* 换行本身也要落库：不然按完回车就离开，这一行白按了 */
      clearTimeout(entrySaveTimer);
      entrySaveTimer = setTimeout(commit, 400);
    });
    /* 粘贴一律按纯文本落：从网页粘一段带样式的进来最容易把整页带歪 */
    ed.addEventListener('paste', ev => {
      const dt = ev.clipboardData || window.clipboardData;
      if(!dt) return;
      ev.preventDefault();
      const txt = dt.getData('text/plain');
      if(txt) document.execCommand('insertText', false, txt);
    });

    /* 段落右边的删除：加完一段可以再撤掉。不弹确认，靠 6 秒的「撤销」兜底 */
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'en-row-del';
    del.textContent = '✕';
    del.title = '删掉这一段';
    del.setAttribute('aria-label', '删掉这一段');
    del.onclick = ev => { ev.preventDefault(); dropEntryBlock(i); };

    row.classList.add('row-text');
    row.appendChild(ed);
    row.appendChild(del);
    return row;
  }

  /* 删掉一行（文字或照片）：删完重画，索引不会错位。
     删掉最后一次内容就成了空篇 → 和「手动清空」同一套规则：不留在日记本里。 */
  function dropEntryBlock(i){
    const blocks = entryBlocks();
    const gone = blocks[i];
    if(!gone) return;
    const k = curEntryKey;
    /* 先存一份快照：撤销时原样放回去，连 rich 都不丢 */
    const snapshot = JSON.parse(JSON.stringify(gone));
    blocks.splice(i, 1);
    /* 先把影子副本同步掉，再判「还有没有内容」：
       DIARIES 是纯文本旧稿，不同步的话 textOf 会拿它把刚删的内容「复活」（V2-42） */
    DIARIES[k] = blocksOf(k).filter(b => b.type === 'text').map(b => b.value).join('\n');
    if(!dayHasContent(k) && !moodByDay[k]){
      removeEntry(k);
      curEntryKey = '';
      switchView('diary');
      refreshHomeAfterChange();
      noteGlobal('最后一行删掉了 · 这天没内容了，就不留在日记本里');
      return;
    }
    const label = gone.type === 'img' ? '照片删掉了' : '这一段删掉了';
    renderEntryPage();
    entryTouched(label);
    noteUndo(label, () => {
      if(curEntryKey !== k) return;
      const arr = entryBlocks();
      arr.splice(Math.min(i, arr.length), 0, snapshot);
      renderEntryPage();
      entryTouched('已经放回去了');
    });
  }

  /* ===== 照片拖动换位置（D-15） =====
     不用 HTML5 原生 drag：它不认触屏，而且 HTML5 拖拽在页面里会顺手把图拖成
     「链接 / 文件」，落到别处浏览器还会自己打开。改成指针事件 + 一条插入线：
     按住手柄 → 这一行半透明 → 线跟着指针在行间移动 → 松手落位。 */
  let rowDrag = null;

  function unbindRowDrag(){
    document.removeEventListener('pointermove', onRowDragMove);
    document.removeEventListener('pointerup', onRowDragEnd);
    document.removeEventListener('pointercancel', onRowDragCancel);
    if(!rowDrag) return;
    rowDrag.line.remove();
    rowDrag.row.classList.remove('dragging');
    const body = document.getElementById('entryBody');
    if(body) body.classList.remove('reordering');
    rowDrag = null;
  }

  function startRowDrag(ev, row, i){
    if(ev.pointerType === 'mouse' && ev.button !== 0) return;
    const body = document.getElementById('entryBody');
    if(!body) return;
    const rows = [...body.querySelectorAll('.en-row')];
    if(rows.length < 2){
      noteGlobal('只此一行，不用挪 · 再写一段或加张照片就能换位置了');
      return;
    }
    ev.preventDefault();
    const line = document.createElement('div');
    line.className = 'en-drop';
    rowDrag = { from: i, to: i, row, rows, line };
    row.classList.add('dragging');
    body.classList.add('reordering');
    const next = rows[i + 1];
    if(next) body.insertBefore(line, next); else body.appendChild(line);
    document.addEventListener('pointermove', onRowDragMove);
    document.addEventListener('pointerup', onRowDragEnd);
    document.addEventListener('pointercancel', onRowDragCancel);
  }

  function onRowDragMove(ev){
    if(!rowDrag) return;
    ev.preventDefault();
    const body = document.getElementById('entryBody');
    if(!body) return;
    /* 落点 = 有几行（不含自己）的中线在指针上方，和「拖走自己之后插在第几位」是同一个数 */
    const others = rowDrag.rows.filter(r => r !== rowDrag.row);
    let to = 0;
    others.forEach(r => {
      const rc = r.getBoundingClientRect();
      if(ev.clientY > rc.top + rc.height / 2) to++;
    });
    rowDrag.to = to;
    const ref = others[to];
    if(ref) body.insertBefore(rowDrag.line, ref);
    else body.appendChild(rowDrag.line);
  }

  function onRowDragEnd(){
    if(!rowDrag) return;
    const { from, to, row } = rowDrag;
    unbindRowDrag();
    if(to === from) return;
    const arr = entryBlocks();
    const [mv] = arr.splice(from, 1);
    arr.splice(to, 0, mv);
    renderEntryPage();
    entryTouched('照片换到新位置了');
    const moved = document.querySelector(`#entryBody .en-row[data-bi="${to}"]`);
    if(moved){
      moved.classList.add('flash');
      setTimeout(() => moved.classList.remove('flash'), 900);
    }
  }

  function onRowDragCancel(){ unbindRowDrag(); }

  /* 手柄聚焦后按 ↑ / ↓ 换一行：拖不动（触屏、纯键盘）也有路走 */
  function nudgeBlock(i, step){
    const arr = entryBlocks();
    const j = i + step;
    if(j < 0 || j >= arr.length){
      noteGlobal(step < 0 ? '已经在最上面了' : '已经在最下面了');
      return;
    }
    const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    renderEntryPage();
    entryTouched('照片换到新位置了');
    const h = document.querySelector(`#entryBody .en-row[data-bi="${j}"] .en-drag`);
    if(h) h.focus();
  }

  /* 「写一段」：插在末尾并直接把光标放进去，不用再点一次 */
  function addEntryText(){
    const blocks = entryBlocks();
    blocks.push({type:'text', value:'', draft:true});
    renderEntryPage();
    const ed = document.querySelector(`#entryBody .en-p[data-bi="${blocks.length - 1}"]`);
    if(ed){
      ed.focus();
      try{
        const r = document.createRange();
        r.selectNodeContents(ed); r.collapse(false);
        const s = window.getSelection();
        if(s){ s.removeAllRanges(); s.addRange(r); }
      }catch(e){}
    }
    noteGlobal('新加了一段 · 直接写');
  }

  function askAddPhoto(){
    entryPhotoMode = 'add';
    entrySwapAt = -1;
    document.getElementById('entryPhotoInput').click();
  }

  function askSwapPhoto(i){
    entryPhotoMode = 'swap';
    entrySwapAt = i;
    document.getElementById('entryPhotoInput').click();
  }

  /* 上传完追加：文件选择与拖拽共用这一个入口 */
  async function addEntryPhotos(files){
    const list = (files || []).filter(f => f && /^image\//.test(f.type || '')).slice(0, 6);
    if(!list.length) return;
    const k = curEntryKey;
    const tip = document.getElementById('entryAddTip');
    if(tip) tip.textContent = '上传中…';
    try{
      for(let n = 0; n < list.length; n++){
        const up = await postPhoto(list[n], `照片${n + 1}.jpg`);
        if(curEntryKey !== k) return;             /* 上传途中切走了，别往别的篇里塞 */
        entryBlocks().push({type:'img', id:'img_' + Date.now() + '_' + n, src: up.src, name: up.name});
      }
      renderEntryPage();
      entryTouched('照片加好了');
    }catch(e){
      alert('照片上传失败：' + String(e.message || e));
    }finally{
      if(tip) tip.textContent = '照片可以直接拖到这块区域里';
      entryPhotoMode = 'add';
      entrySwapAt = -1;
    }
  }

  async function swapEntryPhoto(file, i){
    const k = curEntryKey;
    const cur = entryBlocks()[i];
    if(!cur || cur.type !== 'img' || !file) return;
    const tip = document.getElementById('entryAddTip');
    if(tip) tip.textContent = '替换中…';
    try{
      const up = await postPhoto(file, '照片.jpg');
      if(curEntryKey !== k) return;
      const again = entryBlocks()[i];
      if(!again) return;
      again.src = up.src;
      again.name = up.name;
      renderEntryPage();
      entryTouched('照片换好了');
    }catch(e){
      alert('照片替换失败：' + String(e.message || e));
    }finally{
      if(tip) tip.textContent = '照片可以直接拖到这块区域里';
    }
  }

  document.getElementById('entryBack').onclick = () => switchView('diary');
  /* 心情徽章就是按钮：点和首页同一个面板，改完这一页立刻回显 */
  document.getElementById('entryMood').onclick = () => { if(curEntryKey) openMood(curEntryKey); };
  document.getElementById('entryEdit').onclick = () => openDay(curEntryKey);
  document.getElementById('entryAddText').onclick = () => addEntryText();
  document.getElementById('entryAddPhoto').onclick = () => askAddPhoto();
  document.getElementById('entryPhotoInput').addEventListener('change', async e => {
    const files = [...e.target.files];
    e.target.value = '';
    if(!files.length) return;
    if(entryPhotoMode === 'swap' && entrySwapAt >= 0) await swapEntryPhoto(files[0], entrySwapAt);
    else await addEntryPhotos(files);
  });
  /* 照片也能直接拖到「加一张」那块区域里 */
  (function bindEntryDrop(){
    const zone = document.getElementById('entryAdd');
    if(!zone) return;
    zone.addEventListener('dragover', e => {
      if(!e.dataTransfer || ![...e.dataTransfer.types].includes('Files')) return;
      e.preventDefault();
      zone.classList.add('drag');
    });
    zone.addEventListener('dragleave', () => zone.classList.remove('drag'));
    zone.addEventListener('drop', e => {
      zone.classList.remove('drag');
      if(!e.dataTransfer || !e.dataTransfer.files.length) return;
      e.preventDefault();
      addEntryPhotos([...e.dataTransfer.files]);
    });
  })();

  /* 排版菜单挂到这一页：作用对象 = 最后点过的那段正文 */
  mountRichBar(document.getElementById('entryTools'), () => entryFocusEd);

  document.getElementById('entryDel').onclick = () => {
    const k = curEntryKey;
    if(!k) return;
    askConfirm({
      title: `删掉 ${mdLabelY(k)} 这篇？`,
      text: '日记和心情一起删，没有撤销；用这天做过的作品不受影响（作品里的素材是出片那一刻的快照）。',
      ok: '删除',
      danger: true,
      onOk: () => {
        removeEntry(k);
        curEntryKey = '';
        switchView('diary');
        refreshHomeAfterChange();
        noteGlobal(`已删除 ${mdLabelY(k)}`);
      }
    });
  };
  document.getElementById('entryMove').onclick = () => openMoveDialog();

  /* 改日期：把整篇（文字+照片+心情）搬到另一天。
     唯一的硬约束是「一天只有一篇」——目标那天已经有内容就不让搬，说清楚为什么。 */
  function openMoveDialog(){
    const from = curEntryKey;
    if(!from || document.getElementById('enMoveMask')) return;
    const mask = document.createElement('div');
    mask.className = 'en-mask';
    mask.id = 'enMoveMask';
    mask.innerHTML = `<div class="en-dialog">
        <h4>把 ${escHtml(mdLabelY(from))} 的这篇挪到哪天？</h4>
        <p>文字、照片、心情一起搬过去。目标那天不能已经有日记 —— 一天只留一篇。</p>
        <input type="date" id="enMoveDate" max="${TODAY_KEY}" value="${from}">
        <div class="en-msg" id="enMoveMsg"></div>
        <div class="en-acts">
          <button class="ghost" type="button" data-act="cancel">算了</button>
          <button class="ok" type="button" data-act="ok">挪过去</button>
        </div>
      </div>`;
    document.body.appendChild(mask);

    const input = mask.querySelector('#enMoveDate');
    const msg = mask.querySelector('#enMoveMsg');
    const say = (t, cls) => { msg.textContent = t || ''; msg.className = 'en-msg' + (cls ? ' ' + cls : ''); };
    input.onchange = () => {
      const v = input.value;
      if(!v) return say('');
      if(!isDateKey(v)) return say('这个日期看不懂，换一个', 'bad');
      if(v === from) return say('还是原来那天', '');
      if(v > TODAY_KEY) return say('还没到的日子不能放日记', 'bad');
      if(hasEntry(v)) return say(`${mdLabelY(v)} 已经有日记了，先换一天或把那天删掉`, 'bad');
      return say(`会挪到 ${mdLabelY(v)}（${WEEK_CN[keyToDate(v).getDay()]}）`, 'ok');
    };
    input.onchange();

    mask.addEventListener('click', e => {
      const act = e.target.dataset ? e.target.dataset.act : '';
      if(e.target === mask || act === 'cancel'){ mask.remove(); return; }
      if(act !== 'ok') return;
      const to = input.value;
      if(!isDateKey(to)) return say('先选一个日期', 'bad');
      if(to === from){ mask.remove(); return; }
      if(to > TODAY_KEY) return say('还没到的日子不能放日记', 'bad');
      if(hasEntry(to)) return say(`${mdLabelY(to)} 已经有日记了，换一天试试`, 'bad');
      moveEntry(from, to);
      mask.remove();
      noteGlobal(`已挪到 ${mdLabelY(to)}`);
    });
  }

  function moveEntry(from, to){
    /* readBlocks() 会把「旧纯文本 + 独立照片数组」派生成块序列，搬家前一定拿得到真内容 */
    BLOCKS[to] = readBlocks(from).slice();
    delete BLOCKS[from];
    /* 纯文本视图只清不搬：它只是块序列的影子，留着旧的会在块序列为空时把内容读回来 */
    delete DIARIES[from];
    if(moodByDay[from]){
      moodByDay[to] = moodByDay[from];
      delete moodByDay[from];
    }
    /* 保存名单跟着一起搬，否则挪完新那天不在名单里，日记本里就消失了 */
    SAVED.delete(from);
    SAVED.add(to);
    persistLocal();
    /* 后端是「按日期整行替换」，搬家用旧行删掉 + 新行写入两步 */
    deleteDiaryRemote(from);
    scheduleDiaryPush(to);
    curEntryKey = to;
    refreshHomeAfterChange();
    renderEntryPage();
  }

  /* ===== 我的作品页 ===== */
  /* 一条作品 = 一次「创作」。从 v2.1 起不再有插画组图 / 朋友圈文案，
     作品只记「成片」——没出过片的不进列表，避免列表里躺着一条没有视频的假卡片。 */
  try{
    const w = JSON.parse(localStorage.getItem('sgj_works') || 'null');
    /* 后端连不上时的兜底（见 syncFromServer）。只认有视频的作品——
       老版本塞进来的「方案」占了位却没有片子，正是 D-5 要清掉的假数据 */
    if(Array.isArray(w)) WORKS = w.filter(x => x && Array.isArray(x.videos) && x.videos.length);
  }catch(e){}
  const saveWorks = () => {
    try{ localStorage.setItem('sgj_works', JSON.stringify(WORKS)); }catch(e){}
    scheduleWorksPush();
  };

  function styleColor(name){
    if(typeof STYLES === 'undefined') return '#9ECB8B';
    const st = STYLES.find(x => x.name === name);
    return st ? st.color : '#9ECB8B';
  }
  function nowLabel(){
    const d = new Date();
    return `${d.getMonth()+1}月${d.getDate()}日 ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
  }
  const modeLabel = m => (m === 'slide' ? '幻灯片' : 'AI 动起来');
  /* 媒体地址可能是 /media/x.mp4，也可能是万相返回的临时公网地址。
     作品封面用 `#t=1.6` 让浏览器直接画第 1.6 秒那一帧当封面（前 1 秒是淡入，会是一片空白），
     否则 preload=metadata 的 video 在没悬停时是一片空白。 */
  const mediaUrl = u => (/^https?:/.test(u || '') ? u : API_BASE + u);

  /* 一条作品存的是哪一天：新数据有 date；老数据只有「几号」，
     就按当前年月补成真日期（这批老作品都是本月的，能对上） */
  function workDate(w){
    if(w && isDateKey(w.date)) return w.date;
    if(w && w.day) return `${TODAY.getFullYear()}-${pad2(TODAY.getMonth() + 1)}-${pad2(w.day)}`;
    return '';
  }

  /* 作品的稳定身份（E-4）。后端 work 表的 rowid 会随「整表替换」重排，
     所以 id 由前端生成、跟着作品一起存。老作品没有就补一个并写回去，
     下回刷新还是同一个 id，播放页才不会「刷一下就换了个人」。 */
  let workSeq = 0;
  function newWorkId(){
    workSeq++;
    return `w-${Date.now().toString(36)}-${workSeq.toString(36)}`;
  }
  function normalizeWorks(){
    if(!Array.isArray(WORKS)) return;
    let dirty = false;
    WORKS.forEach((w, i) => {
      if(!w) return;
      if(!w.id){ w.id = `w-legacy-${workDate(w).replace(/-/g, '') || '0000'}-${i}`; dirty = true; }
      if(!Array.isArray(w.videos)) { w.videos = []; dirty = true; }
    });
    if(dirty) saveWorks();
  }

  /* 生成当时的素材快照（E-4）：把「这一刻用了什么」拷成字符串/地址存进作品。
     不拷的话，日记改完、照片删完，作品页就再也说不出自己是用什么做出来的。 */
  function snapDiaryNow(key){
    return (blocksOf(key) || [])
      .filter(b => b.type === 'text' && String(b.value || '').trim())
      .map(b => String(b.value).trim());
  }
  function snapPhotosNow(key){
    return (blocksOf(key) || [])
      .filter(b => b.type === 'img' && b.src)
      .map(b => ({src: b.src, name: photoName(b)}));
  }

  function renderWorks(){
    normalizeWorks();
    const grid = document.getElementById('worksGrid');
    document.getElementById('workCount').textContent = WORKS.length;
    grid.innerHTML = '';
    if(!WORKS.length){
      grid.innerHTML = '<div class="w-empty">还没有作品<br>回首页写下今天 → 点「进入创作」→ 在创作页点「创 作」</div>';
      return;
    }
    WORKS.forEach(w => {
      const vids = w.videos || [];
      const mode = w.mode === 'slide' ? 'slide' : 'ai';
      const title = mode === 'slide' ? '幻灯片成片' : (w.style || 'AI 动起来');
      const card = document.createElement('div');
      card.className = 'w-card';
      card.dataset.id = w.id;
      card.innerHTML = `
        <div class="w-cover" style="background:linear-gradient(160deg, ${styleColor(w.style)} 0%, #FAF3E7 100%)">
          <span class="w-badge ${vids.length ? 'live' : ''}">${vids.length ? '✓ 已成片' : '未出片'}</span>
          <span class="w-mode ${mode}">${modeLabel(mode)}</span>
          ${vids.length ? `<video src="${mediaUrl(vids[0])}#t=1.6" muted loop playsinline preload="metadata"></video>` : ''}
        </div>
        <div class="w-body">
          <div class="w-title">${mdLabelY(workDate(w)) || '没记日期'} · ${escHtml(title)}</div>
          <div class="w-meta">${escHtml(w.mood || '未标心情')} · ${w.dur ? w.dur + ' 秒' : '—'}${mode === 'ai' ? ` · ${w.shots || 0} 镜` : ''}<br>生成于 ${escHtml(w.at || '—')}</div>
          <div class="w-tags">
            ${vids.length
              ? `<span class="w-tag ok">${vids.length > 1 ? `旧版逐镜 · ${vids.length} 段` : '成片 1 条'}</span>`
              : '<span class="w-tag no">未出片</span>'}
            ${hasEntry(workDate(w)) ? '' : '<span class="w-tag no">原日记已删除</span>'}
          </div>
        </div>`;
      const v = card.querySelector('video');
      if(v){
        card.onmouseenter = () => v.play().catch(()=>{});
        card.onmouseleave = () => { v.pause(); };
      }
      card.onclick = () => openWork(w.id);
      grid.appendChild(card);
    });
  }

  /* 一次「创作」成功 → 记一条作品。重新编辑再创作就是新的一条，不覆盖旧的。
     素材（文字段落 / 照片）在这里拍快照，之后日记怎么改都不影响这条作品。 */
  function saveWork(o){
    const w = {
      id: newWorkId(),
      day: keyToDate(selKey) ? keyToDate(selKey).getDate() : 0,   /* 旧字段留着，兼容老作品 */
      date: selKey,
      mode: o.mode,
      style: o.mode === 'ai' ? (o.style || currentStyle) : '',
      dur: o.dur || 0,
      mood: moodByDay[selKey] || '',
      at: nowLabel(),
      shots: o.shots || 0,
      videos: o.videos || [],
      snapDiary: snapDiaryNow(selKey),
      snapPhotos: snapPhotosNow(selKey)
    };
    WORKS.unshift(w);
    saveWorks();
    renderWorks();
    return w;
  }

  /* ============================================================
     作品播放页（E-3）
     ------------------------------------------------------------
     为什么要单独一页：作品列表只能看个封面，播放页才回答三个问题——
       1. 这条片子长什么样（左，9:16 原尺寸，多镜可切）
       2. 它是用什么做出来的（右，生成那一刻的日记与照片快照）
       3. 想改怎么办（底部「重新编辑」回到那一天，改完存成新的一条）
     ============================================================ */

  function findWork(id){
    return WORKS.find(w => w && w.id === id) || null;
  }

  function openWork(id){
    const w = findWork(id);
    if(!w) return;
    curWorkId = w.id;
    curSeg = 0;
    switchView('work');
  }

  function workSegCount(w){
    return ((w && w.videos) || []).filter(Boolean).length;
  }

  /* 素材：优先用出片时的快照；老作品没快照就按当天日记现取，并在标题旁挂一个诚实的标签 */
  function workMaterial(w){
    const key = workDate(w);
    const hasSnap = !!(w && Array.isArray(w.snapDiary));
    const texts = hasSnap
      ? w.snapDiary.map(s => String(s || '').trim()).filter(Boolean)
      : String(textOf(key) || '').split('\n').map(s => s.trim()).filter(Boolean);
    const photos = (w && Array.isArray(w.snapPhotos))
      ? w.snapPhotos.filter(p => p && p.src)
      : (blocksOf(key) || []).filter(b => b.type === 'img' && b.src)
          .map(b => ({src: b.src, name: photoName(b)}));
    return {key, hasSnap, texts, photos};
  }

  function renderWorkPage(){
    const w = findWork(curWorkId);
    if(!w){ switchView('works'); return; }
    const mode = w.mode === 'slide' ? 'slide' : 'ai';
    const vids = (w.videos || []).filter(Boolean);
    const m = workMaterial(w);

    document.getElementById('workTitle').textContent =
      `${mdLabelY(m.key) || '没记日期'} · ${mode === 'slide' ? '幻灯片成片' : (w.style || 'AI 动起来')}`;
    document.getElementById('workSub').textContent =
      `生成于 ${w.at || '—'}` + (w.dur ? ` · 成片 ${w.dur} 秒` : '');
    const modeEl = document.getElementById('workMode');
    modeEl.textContent = mode === 'slide' ? '幻灯片 · 0 元' : 'AI 动起来';
    modeEl.className = 'page-sub wk-head-mode' + (mode === 'slide' ? ' slide' : '');

    /* 视频：一镜一 src，切镜就换源 */
    const vd = document.getElementById('workVideo');
    const none = document.getElementById('workNoVideo');
    if(vids.length){
      vd.classList.remove('hidden');
      none.classList.add('hidden');
      if(curSeg >= vids.length) curSeg = 0;
      const src = mediaUrl(vids[curSeg]);
      if(vd.getAttribute('src') !== src){
        vd.setAttribute('src', src);
        vd.load();
      }
    }else{
      vd.classList.add('hidden');
      none.classList.remove('hidden');
      none.textContent = '这条作品没留下片子 —— 可能是出片失败后被记了下来';
    }
    /* 地址失效（media 目录被清过）时别留一块黑屏：说清楚是片子打不开，不是还在加载 */
    vd.onerror = () => {
      if(!vd.getAttribute('src')) return;
      none.textContent = '这段片子打不开了 —— 源文件可能已经被清理';
      none.classList.remove('hidden');
    };
    vd.onloadeddata = () => { if(vids.length) none.classList.add('hidden'); };

    const segsEl = document.getElementById('workSegs');
    segsEl.innerHTML = '';
    const many = vids.length > 1;
    segsEl.classList.toggle('hidden', !many);
    if(many){
      vids.forEach((u, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'wk-seg' + (i === curSeg ? ' on' : '');
        b.textContent = `第 ${i + 1} 镜`;
        b.onclick = () => {
          curSeg = i;
          renderWorkPage();
          const v = document.getElementById('workVideo');
          if(v) v.play().catch(() => {});
        };
        segsEl.appendChild(b);
      });
    }
    document.getElementById('workStageTip').textContent = many
      ? `${vids.length} 镜 · 点上面切换 · 手机上点播放器右下角可全屏`
      : '手机上点播放器右下角可以全屏看';

    /* 右栏：日记快照 */
    const dEl = document.getElementById('workDiary');
    dEl.innerHTML = '';
    if(m.texts.length){
      m.texts.forEach(t => {
        const p = document.createElement('p');
        p.textContent = t;
        dEl.appendChild(p);
      });
    }else{
      dEl.innerHTML = '<div class="wk-none">这天只有照片，没有写字</div>';
    }
    document.getElementById('workSnapTag').classList.toggle('hidden', m.hasSnap);

    /* 右栏：照片快照 */
    const pEl = document.getElementById('workPhotos');
    pEl.innerHTML = '';
    if(m.photos.length){
      m.photos.forEach(p => {
        const d = document.createElement('div');
        d.className = 'wk-photo';
        d.title = `${p.name || '照片'} · 点开看原图`;
        d.innerHTML = `<img src="${mediaUrl(p.src)}" alt="${escHtml(p.name || '照片')}" loading="lazy">
          <span>${escHtml(p.name || '照片')}</span>`;
        d.onclick = () => window.open(mediaUrl(p.src), '_blank');
        pEl.appendChild(d);
      });
    }else{
      pEl.innerHTML = '<div class="wk-none">这条作品没有用到照片</div>';
    }

    /* 右栏：元信息 */
    const rows = [
      ['成片方式', mode === 'slide' ? '幻灯片（本地渲染）' : 'AI 逐镜生成'],
      mode === 'ai' ? ['风格', w.style || '—'] : null,
      ['时长', w.dur ? w.dur + ' 秒' : '—'],
      mode === 'ai' ? ['段落', `${w.shots || vids.length} 段 · ${vids.length > 1 ? `旧版逐镜 ${vids.length} 段` : (vids.length ? '已拼成 1 条' : '未出片')}`] : ['屏数', `${w.shots || '—'} 屏`],
      ['心情', w.mood || '未标'],
      ['素材', `${m.texts.length} 段文字 · ${m.photos.length} 张照片`],
      ['生成于', w.at || '—']
    ].filter(Boolean);
    document.getElementById('workMeta').innerHTML = rows
      .map(([k, v]) => `<div class="wk-row"><span class="wk-k">${k}</span><span class="wk-v">${escHtml(String(v))}</span></div>`)
      .join('');

    document.getElementById('workNote').textContent = m.hasSnap
      ? '素材是出片那一刻的快照 —— 之后改日记、删照片，这条作品都不会跟着变'
      : '这条是老作品，没留素材快照 —— 右边是按当天日记现取的，日记改了这里也会跟着变';
    delete document.getElementById('workNote').dataset.keep;

    /* 没有片子就没有可分享的东西 —— 按钮直接不出现，不留一个点了没反应的假按钮 */
    const sb = document.getElementById('workShare');
    if(sb) sb.classList.toggle('hidden', !vids.length);

    closeShareMenu();
  }

  /* 重新编辑：回到那一天，带上当时的模式与风格；改完「创 作」会存成新的一条 */
  function reeditWork(w){
    if(!w) return;
    const key = workDate(w);
    const mode = w.mode === 'slide' ? 'slide' : 'ai';
    closeShareMenu();
    if(key && key !== selKey) selectKey(key);
    setMode(mode);
    curWorkId = '';
    switchView('create');
    if(mode === 'ai' && w.style) selectStyle(w.style);
    setCreateStatus('idle',
      `已回到 ${mdLabelY(key) || '那天'} 的素材 · 这里的改动会存成一条新作品，原来那条不动`);
  }

  document.getElementById('workBack').onclick = () => switchView('works');
  document.getElementById('workReedit').onclick = () => reeditWork(findWork(curWorkId));

  /* 删掉一条作品：只删这条记录，片子文件留在服务器上，日记与照片更不受影响。
     删了就没有了，所以走确认框（不是撤销条）。 */
  document.getElementById('workDel').onclick = () => {
    const w = findWork(curWorkId);
    if(!w) return;
    askConfirm({
      title: '删掉这条作品？',
      text: `${mdLabelY(workDate(w)) || '这一天'} 的这条片子会从作品列表里消失，没有撤销。`
        + `日记和照片不受影响 —— 想再做一条，回那天重新编辑就行。`,
      ok: '删除',
      danger: true,
      onOk: () => {
        WORKS = WORKS.filter(x => x && x.id !== w.id);
        saveWorks();
        curWorkId = '';
        worksTabSub = 'list';
        closeShareMenu();
        switchView('works');
        noteGlobal('已删除这条作品');
      }
    });
  };

  /* ---------- 分享：两个选项 ----------
     1. 保存到本地：同源就 fetch 成 blob 另存；跨域拿不到文件（万相临时地址）就开新窗口 + 给步骤
     2. 用微信发给朋友：浏览器**没有**「打开微信的选人界面」这种能力，
        能做到的最接近一步是 navigator.share —— 系统分享面板里就有微信，
        选微信就进微信的「发送给」对话框（和手动转发一模一样）。
        浏览器不支持文件分享时，先把文件下下来，再给「拖进微信」的分步说明，
        不摆一个点了没反应的按钮。 */
  const shareMenuEl = document.getElementById('workShareMenu');
  const shareBtnEl = document.getElementById('workShare');

  function closeShareMenu(){
    if(shareMenuEl) shareMenuEl.classList.add('hidden');
  }

  /* 探针：用一个空 mp4 File 问浏览器「你能分享文件吗」。
     不碰网络、不碰真片子，桌面 Chrome 会答不能、手机 Safari/Chrome 会答能。 */
  function canShareFiles(){
    try{
      if(!navigator.canShare) return false;
      const probe = new File([new Blob([''], {type: 'video/mp4'})], 'probe.mp4', {type: 'video/mp4'});
      return !!navigator.canShare({files: [probe]});
    }catch(e){ return false; }
  }

  function shareFileName(w, i){
    const key = (workDate(w) || '').replace(/-/g, '.') || '今天';
    return `拾光机-${key}${workSegCount(w) > 1 ? `-第${i + 1}镜` : ''}.mp4`;
  }

  function noteFlash(msg){
    const el = document.getElementById('workNote');
    if(!el) return;
    if(!el.dataset.keep) el.dataset.keep = el.textContent;
    el.textContent = msg;
    clearTimeout(noteFlash._t);
    noteFlash._t = setTimeout(() => {
      el.textContent = el.dataset.keep || el.textContent;
      delete el.dataset.keep;
    }, 4200);
  }

  function openShareMenu(){
    const w = findWork(curWorkId);
    if(!w) return;
    const vids = (w.videos || []).filter(Boolean);
    if(!vids.length) return;
    const i = Math.min(curSeg, vids.length - 1);
    const canNative = canShareFiles();
    const items = [
      `<button type="button" data-act="download">
         <b>保存到本地</b><small>存成 mp4 · ${escHtml(shareFileName(w, i))}</small>
       </button>`,
      `<button type="button" data-act="wechat">
         <b>用微信发给朋友</b><small>${canNative ? '弹系统分享，选微信 → 挑联系人' : '先存到本机，再拖进微信聊天框'}</small>
       </button>`,
      `<div class="wk-sh">${canNative
        ? '网页没法直接打开微信的联系人列表，走的是系统分享 —— 面板里选微信就进「发送给」'
        : '这个浏览器不支持分享文件：点第二项会先下载，再按提示拖进微信'}</div>`
    ];
    shareMenuEl.innerHTML = items.join('');
    shareMenuEl.classList.remove('hidden');
  }

  async function fetchBlob(url){
    const r = await fetch(url);
    if(!r.ok) throw new Error('HTTP ' + r.status);
    const blob = await r.blob();
    if(!blob.size) throw new Error('文件是空的');
    return blob;
  }

  function saveBlob(blob, name){
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 10000);
  }

  /* 取文件并另存。成功 true；失败（跨域 / 地址过期）开新窗口并返回 false，
     调用方据此决定是「已下载，接着这样发」还是「下不来，手动存」—— 不假报成功。 */
  async function fetchAndSave(btn){
    const w = findWork(curWorkId);
    if(!w) return false;
    const vids = (w.videos || []).filter(Boolean);
    const i = Math.min(curSeg, vids.length - 1);
    const url = mediaUrl(vids[i]);
    const name = shareFileName(w, i);
    const old = btn ? btn.innerHTML : '';
    if(btn){ btn.disabled = true; btn.textContent = '正在取文件…'; }
    try{
      const blob = await fetchBlob(url);
      saveBlob(blob, name);
      noteFlash(`已保存 ${name}（${(blob.size / 1048576).toFixed(1)} MB）· 在浏览器的下载里`);
      return true;
    }catch(err){
      window.open(url, '_blank');
      return false;
    }finally{
      if(btn){ btn.disabled = false; btn.innerHTML = old; }
    }
  }

  async function downloadWork(btn){
    await fetchAndSave(btn);
  }

  /* 用微信发：能调系统分享就调（面板里选微信 = 微信的「发送给」界面）；
     调不了就先把文件存下来，再给「拖进微信」的分步说明。 */
  async function wechatShareWork(btn){
    const w = findWork(curWorkId);
    if(!w) return;
    const vids = (w.videos || []).filter(Boolean);
    if(!vids.length) return;
    const i = Math.min(curSeg, vids.length - 1);
    if(canShareFiles()){
      const old = btn ? btn.innerHTML : '';
      if(btn){ btn.disabled = true; btn.textContent = '准备中…'; }
      try{
        const blob = await fetchBlob(mediaUrl(vids[i]));
        const file = new File([blob], shareFileName(w, i), {type: blob.type || 'video/mp4'});
        if(navigator.canShare && navigator.canShare({files: [file]})){
          closeShareMenu();
          await navigator.share({
            files: [file],
            title: `拾光机 · ${mdLabelY(workDate(w)) || '这一天'}`,
            text: '拾光机 · 拾起一天，还给一天'
          });
          return;
        }
      }catch(err){
        if(err && err.name === 'AbortError') return;      /* 自己点了取消，不算失败 */
        /* 其它错误往下走：改成「先存再拖」 */
      }finally{
        if(btn){ btn.disabled = false; btn.innerHTML = old; }
      }
    }
    const ok = await fetchAndSave(btn);
    showSaveGuide(ok
      ? '文件已经存到本机了，接着把它发到微信：'
      : '这条片子的地址不允许网页直接下载（多半是 AI 生成的临时地址），已经在新窗口打开，可以右键另存。', 'wechat');
  }

  function showSaveGuide(reason, mode){
    if(document.getElementById('wkGuideMask')) return;
    let touch = false;
    try{ touch = window.matchMedia('(pointer:coarse)').matches; }catch(e){}
    const isWx = mode === 'wechat';
    const steps = isWx
      ? (touch
          ? ['视频已经存到相册或「文件」里', '打开微信，进入要发的那个人 / 群聊', '点输入框右边的「＋」→ 相册（或文件）→ 选刚存的视频']
          : ['视频已经存到浏览器的「下载」文件夹', '打开微信，进入要发的那个人 / 群聊', '把文件直接拖进聊天输入框（或点「＋」→ 文件）就能发'])
      : (touch
          ? ['让这段片子播起来（点一下画面）', '长按画面，选「存储视频」或「下载视频」', '到相册或「文件」里就能找到它']
          : ['在画面上点鼠标右键', '选「视频另存为…」', '存到本地，就能发给别人了']);
    const mask = document.createElement('div');
    mask.className = 'wk-guide-mask';
    mask.id = 'wkGuideMask';
    mask.innerHTML = `<div class="wk-guide">
        <h4>${isWx ? '最后一步：发到微信' : '怎么把这段片子存下来'}</h4>
        <p class="sub">${escHtml(reason || (isWx ? '按下面三步发出去。' : '这个浏览器没有一键分享，按下面的步骤手动存。'))}</p>
        <ol>${steps.map((s, i) => `<li><b>${i + 1}</b><span>${escHtml(s)}</span></li>`).join('')}</ol>
        <button class="wk-guide-close" type="button">知道了</button>
      </div>`;
    mask.addEventListener('click', e => {
      if(e.target === mask || e.target.classList.contains('wk-guide-close')) mask.remove();
    });
    document.body.appendChild(mask);
  }

  if(shareBtnEl){
    shareBtnEl.onclick = e => {
      e.stopPropagation();
      if(!shareMenuEl.classList.contains('hidden')){ closeShareMenu(); return; }
      openShareMenu();
    };
  }
  if(shareMenuEl){
    shareMenuEl.onclick = e => {
      const b = e.target.closest('button[data-act]');
      if(!b) return;
      const act = b.dataset.act;
      if(act !== 'wechat') closeShareMenu();
      if(act === 'download') downloadWork(b);
      if(act === 'wechat') wechatShareWork(b);
    };
  }
  document.addEventListener('click', e => {
    if(shareMenuEl && !shareMenuEl.contains(e.target)) closeShareMenu();
  });

  /* 左栏「全部」→ 日记本 */
  const allBtn = document.querySelector('.recent .sec-title span');
  if(allBtn) allBtn.onclick = () => switchView('diary');

  /* ===== 风格库（10 种，一行 6 格） =====
     推荐只负责「建议」，不负责「替你选」：进页面时一格都不选中，
     用户点了才算数，选完才解锁「生成分镜脚本」。 */
  const STYLES = [
    {name:'新海诚', color:'#7FC4E0', feat:'高饱和天空·逆光光斑', fit:'恋爱·雨天·思念'},
    {name:'吉卜力', color:'#9ECB8B', feat:'手绘水彩·自然绿意', fit:'治愈·郊游·日常'},
    {name:'少女漫画', color:'#F58FB1', feat:'网点纸·闪光·细线', fit:'暗恋·青春·心跳'},
    {name:'国风水墨', color:'#D9D2C4', feat:'留白·墨韵·淡彩', fit:'古镇·茶·安静'},
    {name:'大鱼海棠', color:'#E85D4A', feat:'浓烈红蓝·古典纹样', fit:'节日·仪式·生日'},
    {name:'蜡笔小新', color:'#F4B942', feat:'粗线简笔·夸张表情', fit:'搞笑·翻车日常'},
    {name:'像素风', color:'#B4A7D6', feat:'8-bit 游戏感', fit:'打游戏·极客日常'},
    {name:'美漫硬朗', color:'#8B8FC7', feat:'强阴影·粗轮廓', fit:'健身·比赛·燃'},
    {name:'治愈淡彩', color:'#F7A8B8', feat:'柔和低饱和·留白', fit:'独处·雨天·平静'},
    {name:'黑白漫画', color:'#B4B2A9', feat:'硬朗分镜·网点纸', fit:'深夜·吐槽·emo'}
  ];

  /* 关键词表只用来算「最配哪个」，不参与出片。
     命中一个词记 1 分（同一个词最多记 3 分），心情对上加 2 分，分最高的是推荐。 */
  const STYLE_HINTS = {
    '新海诚': {words:['雨','下雨','想念','思念','喜欢','青春','毕业','黄昏','天空','云','电车','恋爱','告白','异地','错过','等'], mood:['心动','伤心']},
    '吉卜力': {words:['回家','妈妈','奶奶','外婆','乡下','田野','散步','草地','做饭','午睡','猫','夏天','蝉','院子'], mood:['治愈','平静']},
    '少女漫画': {words:['暗恋','心动','告白','初恋','心跳','害羞','脸红','想你','少年','少女','信','传纸条'], mood:['心动']},
    '国风水墨': {words:['茶','古镇','寺','庙','园林','古琴','书','墨','清晨','打坐','老房子'], mood:['平静']},
    '大鱼海棠': {words:['生日','节日','春节','中秋','婚礼','纪念日','团圆','年夜饭','仪式','烟花'], mood:['兴奋','心动']},
    '蜡笔小新': {words:['搞笑','翻车','尴尬','丢脸','哈哈','笑死','摔倒','沙雕'], mood:[]},
    '像素风': {words:['游戏','代码','电脑','bug','上线','加班','键盘','屏幕','程序','通宵'], mood:[]},
    '美漫硬朗': {words:['健身','跑步','比赛','球','赢','冲刺','训练','汗水','马拉松','举铁'], mood:['兴奋','生气']},
    '治愈淡彩': {words:['失眠','累','疲惫','难过','哭','躺着','放空','发呆','一个人','慢慢'], mood:['疲惫','心累']},
    '黑白漫画': {words:['深夜','emo','焦虑','吐槽','无语','凌晨','黑眼圈','内耗'], mood:['烦躁','心累','伤心']}
  };

  let recStyle = '';                  /* 推荐结果：只显示，永不写进 currentStyle */

  function recommendStyle(text, mood){
    const t = String(text || '');
    let best = '', bestScore = 0, bestHit = [];
    STYLES.forEach(s => {
      const h = STYLE_HINTS[s.name] || {words: [], mood: []};
      let score = 0;
      const hit = [];
      h.words.forEach(w => {
        if(!w) return;
        let from = 0, c = 0;
        while(true){ const p = t.indexOf(w, from); if(p < 0) break; c++; from = p + w.length; }
        if(c){ score += Math.min(3, c); hit.push(w); }
      });
      if(h.mood && h.mood.indexOf(mood) >= 0) score += 2;
      if(score > bestScore){ bestScore = score; best = s.name; bestHit = hit.slice(0, 2); }
    });
    if(!best || bestScore < 1) return {name: '', hits: []};   /* 什么都没提就别硬推 */
    return {name: best, hits: bestHit};
  }

  function renderStyleGrid(){
    const grid = document.getElementById('styleGrid');
    if(!grid) return;
    const r = recommendStyle(plainTextOf(selKey) || '', moodByDay[selKey] || '');
    recStyle = r.name;
    grid.innerHTML = '';
    STYLES.forEach(s => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'style-cell' + (s.name === currentStyle ? ' on' : '');
      b.dataset.name = s.name;
      b.title = `${s.name} · ${s.feat} · 最配 ${s.fit}`;
      b.innerHTML = `<i class="st-dot" style="background:${s.color}"></i>`
        + `<span class="st-name">${s.name}</span>`
        + (s.name === recStyle ? '<em class="st-rec">荐</em>' : '');
      b.onclick = () => selectStyle(s.name);
      grid.appendChild(b);
    });
    renderStyleRec(r);
  }

  function renderStyleRec(r){
    const box = document.getElementById('styleRec');
    if(!box) return;
    r = r || recommendStyle(plainTextOf(selKey) || '', moodByDay[selKey] || '');
    const st = STYLES.find(x => x.name === recStyle);
    const mood = moodByDay[selKey] || '未标记';
    const why = r.hits.length ? `日记里写到「${r.hits.join('」「')}」` : `今天心情是「${mood}」`;
    if(currentStyle){
      box.innerHTML = `已选 <b>${escHtml(currentStyle)}</b>。`
        + (recStyle && recStyle !== currentStyle ? `${why}，本来最配 <b>${recStyle}</b> —— 不合适就换回去。` : '风格只影响画面调子，分镜还是按你的日记排。');
    }else if(recStyle){
      box.innerHTML = `${why}，最配 <b>${recStyle}</b>`
        + (st ? ` · ${st.fit}` : '') + ` —— <span class="rec-new">点它选中</span>，也可以自己挑。`;
    }else{
      box.innerHTML = '日记里没提到明显的场景，按感觉挑一个吧 —— 风格只影响画面调子，不改变你写的事。';
    }
    refreshScriptBtn();
  }

  function selectStyle(name){
    currentStyle = name;
    document.querySelectorAll('.style-cell').forEach(el => {
      el.classList.toggle('on', el.dataset.name === name);
    });
    renderStyleRec();
    refreshStaleChip();
    const sub = document.getElementById('createSub');
    if(sub) sub.textContent = createSubText();
    renderCreateMeta();
    setCreateStatus('idle', SHOTS.length
      ? `风格换成「${name}」· 分镜要按新风格重排，点「按新风格重新生成 ↺」`
      : `风格选好了：${name} · 接着选时长，点「生成分镜脚本」`);
  }

  /* 「生成分镜脚本」按钮的文案跟状态走：没选风格 → 可以生成 → 需要重排 → 可再生成 */
  function refreshScriptBtn(){
    const b = document.getElementById('btnScript');
    if(!b) return;
    b.disabled = false;
    b.classList.remove('stale');
    const t = b.querySelector('.bs-t'), s = b.querySelector('.bs-s');
    if(!t || !s) return;
    const n = Math.max(2, Math.min(6, Math.round(currentDur / 5)));
    if(!currentStyle){
      t.textContent = '生成分镜脚本';
      s.textContent = '先在上面选一个风格';
      return;
    }
    if(!SHOTS.length || !boardKey){
      t.textContent = '生成分镜脚本';
      s.textContent = `按「${currentStyle}」排约 ${n} 段 · 一般 10–30 秒`;
      return;
    }
    const why = staleReason();
    if(why === 'text'){
      t.textContent = '日记改了，重新生成 ↺';
      s.textContent = '下面还是改之前那版分镜';
      b.classList.add('stale');
    }else if(why){
      t.textContent = '按新风格重新生成 ↺';
      s.textContent = why === 'dur' ? '时长变了，下面还是旧分镜' : '风格变了，下面还是旧分镜';
      b.classList.add('stale');
    }else{
      t.textContent = '重新生成分镜脚本 ↺';
      s.textContent = '不满意就再点一次，每次都是新排法';
    }
  }

  /* 换了风格、时长，或者改了日记，分镜就跟不上了 —— 提示一下，别让用户以为已经重排了 */
  function refreshStaleChip(){
    const isAI = currentMode === 'ai';
    const stale = isAI && !!staleReason();
    const title = document.getElementById('createListTitle');
    if(title) title.textContent = isAI ? (stale ? '分镜脚本 · 待重排' : '分镜脚本') : '分屏预览';
    refreshScriptBtn();
    updatePreviewCaption();
  }

  /* 日记内容的指纹：改了字、加了照片、删了照片都会变。
     分镜是照着某一版日记排的，内容一变就该提示重排 —— 只比日期/风格/时长会漏掉这一种。 */
  function contentSig(){
    const s = blocksOf(selKey)
      .map(b => b.type === 'img' ? 'i' + (b.src || '') + (b.name || '') : 't' + (b.value || '').trim())
      .join('¦');
    let h = 2166136261;                       /* FNV-1a，够用且不用引库 */
    for(let i = 0; i < s.length; i++){
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  }

  function boardKeyNow(){ return `${selKey}|${currentStyle}|${currentDur}|${contentSig()}`; }

  /* 分镜为什么过期了？返回 day / style / dur / text，没过期返回空 */
  function staleReason(){
    if(!boardKey) return '';
    const p = boardKey.split('|');
    if(p[0] !== selKey) return 'day';
    if(p[1] !== currentStyle) return 'style';
    if(p[2] !== String(currentDur)) return 'dur';
    if(p[3] !== contentSig()) return 'text';
    return '';
  }

  /* ===== 时长（只影响 AI 模式：一镜约 5 秒，10–60 秒对应 2–6 镜） ===== */
  document.querySelectorAll('#durRow button').forEach(b => {
    b.onclick = () => {
      document.querySelectorAll('#durRow button').forEach(x => x.classList.remove('on'));
      b.classList.add('on');
      currentDur = parseInt(b.dataset.sec, 10);
      refreshStaleChip();
      renderCreateMeta();
      const sub = document.getElementById('createSub');
      if(sub) sub.textContent = createSubText();
      setCreateStatus('idle', SHOTS.length
        ? `时长改成 ${currentDur} 秒 · 分镜还是旧的，点「按新风格重新生成 ↺」`
        : `时长 ${currentDur} 秒 · 接着点「生成分镜脚本」`);
    };
  });

  /* ===== 生成（真实 API 优先，失败自动降级演示模式） ===== */
  /* ===== 成片方式切换 ===== */
  const modeRowEl = document.getElementById('modeRow');
  function setMode(m){
    currentMode = m;
    modeRowEl.querySelectorAll('.mode').forEach(x => x.classList.toggle('on', x.dataset.mode === m));
    const stylesBlockEl = document.getElementById('stylesBlock');
    if(stylesBlockEl) stylesBlockEl.classList.toggle('hidden', m !== 'ai');   /* 风格只在 AI 模式下有意义 */
    refreshEstimate();
    /* 正站在创作页里切模式：必须整套重画（风格格 / 日记区 / 分镜区都在 openCreate 里），
       只翻可见性会留下一页空格子（V2-50） */
    const cv = document.getElementById('view-create');
    if(cv && !cv.classList.contains('hidden')) openCreate();
  }
  modeRowEl.querySelectorAll('.mode').forEach(x => x.addEventListener('click', () => setMode(x.dataset.mode)));
  setMode('slide');

  /* 代价说明弹层 */
  document.getElementById('costHelp').onclick = () => {
    if(document.getElementById('costMask')) return;
    const mask = document.createElement('div');
    mask.className = 'cost-mask';
    mask.id = 'costMask';
    mask.innerHTML = `
      <div class="cost-card">
        <h4>两种方式差在哪</h4>
        <table>
          <tr><th></th><th>幻灯片</th><th>让照片动起来</th></tr>
          <tr><td>画面</td><td>你的原图 + 缓慢推拉</td><td>AI 以照片为首帧重绘</td></tr>
          <tr><td>出片</td><td>约 30 秒</td><td>每镜约 4 分钟</td></tr>
          <tr><td>费用</td><td>0 元</td><td>约 0.3–0.5 元/镜</td></tr>
          <tr><td>真实度</td><td>100% 原图</td><td>可能变形、可能加戏</td></tr>
          <tr><td>可控性</td><td>所见即所得</td><td>需挑风格，出片较慢</td></tr>
        </table>
        <button class="close">知道了</button>
      </div>`;
    mask.addEventListener('click', e => {
      if(e.target === mask || e.target.classList.contains('close')) mask.remove();
    });
    document.body.appendChild(mask);
  };

  /* ============================================================
     创作页：先看分镜 / 分屏，改完再出片
     ------------------------------------------------------------
     首页只负责「选成片方式 + 进入创作」。真正的编辑和出片都在这一页：
       · AI 模式：编剧 agent 先排分镜 → 点句子原地改 → 点「创 作」逐段生成，最后拼成一条成片
       · 幻灯片模式：没有 AI 分镜，这一页展示「文字/照片会怎么切屏」，
         点文字直接改（写回当天的块序列），点「创 作」才真的渲染
     这样「生成」不再是一键黑盒，用户改的每一句都真的进了片子。
     ============================================================ */

  const shotList = document.getElementById('shotList');
  const screenList = document.getElementById('screenList');
  const btnMake = document.getElementById('btnMake');

  /* 播放器元素：v0.8 起是真进度条，出片后能拖着看 */
  const screenVideo = document.getElementById('screenVideo');
  const playerTime = document.getElementById('playerTime');
  const seekTrack = document.getElementById('seekTrack');
  const seekFill = document.getElementById('seekFill');
  const seekKnob = document.getElementById('seekKnob');
  const playBtn = document.getElementById('playBtn');
  let previewSec = 0;             /* 没出片时的「名义时长」：进度条只显示，拖不动 */
  let seekDragging = false;

  /* 必须是函数声明：初始化时 refreshStaleChip() → updatePreviewCaption()
     会在这一行之前就调用它们，用 const 箭头函数会形成暂时性死区，整个脚本直接抛错（V2-01） */
  function pad2(n){ return String(n).padStart(2, '0'); }
  function fmtSec(sec){ return `${pad2(Math.floor(sec / 60))}:${pad2(Math.round(sec % 60))}`; }
  function createKey(){ return `${selKey}|${currentMode}`; }
  let lastResult = null;          /* 本页最近一次成片：切到别的页面再回来不丢 */

  function setCreateStatus(kind, text){
    const bar = document.querySelector('.create-status');
    const badge = document.getElementById('createBadge');
    if(!bar || !badge) return;
    bar.classList.toggle('bad', kind === 'bad');
    bar.classList.toggle('warn', kind === 'warn');
    badge.textContent = kind === 'ok' ? '✓' : kind === 'bad' ? '！' : kind === 'warn' ? '!' : '·';
    document.getElementById('createStatus').textContent = text;
  }

  /* ---------- 播放器 ---------- */
  function paintProgress(pct){
    const p = Math.max(0, Math.min(100, pct));
    if(seekFill) seekFill.style.width = p + '%';
    if(seekKnob) seekKnob.style.left = p + '%';
    return p;
  }

  function videoReady(){
    return !!screenVideo && !screenVideo.classList.contains('hidden')
      && isFinite(screenVideo.duration) && screenVideo.duration > 0;
  }

  function paintTime(){
    if(!playerTime) return;
    const ready = videoReady();
    const total = ready ? screenVideo.duration : previewSec;
    const cur = ready ? screenVideo.currentTime : 0;
    playerTime.textContent = `${fmtSec(cur)} / ${fmtSec(total || 0)}`;
  }

  function paintAll(){
    const ready = videoReady();
    if(seekTrack) seekTrack.classList.toggle('novideo', !ready);
    paintProgress(ready ? screenVideo.currentTime / screenVideo.duration * 100 : 0);
    paintTime();
  }

  /* 点哪跳到哪；按住还能拖（pointer 事件统一处理鼠标和手指） */
  function seekTo(clientX){
    if(!videoReady() || !seekTrack) return;
    const r = seekTrack.getBoundingClientRect();
    if(!r.width) return;
    const p = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
    screenVideo.currentTime = p * screenVideo.duration;
    paintProgress(p * 100);
    paintTime();
  }

  if(seekTrack){
    seekTrack.addEventListener('pointerdown', e => {
      if(!videoReady()) return;
      seekDragging = true;
      if(seekTrack.setPointerCapture) seekTrack.setPointerCapture(e.pointerId);
      seekTo(e.clientX);
      e.preventDefault();
    });
    seekTrack.addEventListener('pointermove', e => { if(seekDragging) seekTo(e.clientX); });
    const stopSeek = () => { seekDragging = false; };
    seekTrack.addEventListener('pointerup', stopSeek);
    seekTrack.addEventListener('pointercancel', stopSeek);
    seekTrack.addEventListener('lostpointercapture', stopSeek);
  }

  if(playBtn){
    playBtn.onclick = () => {
      if(!videoReady()){
        setCreateStatus('warn', '还没有片子 · 先点「创 作」出片，这里就能拖着看了');
        return;
      }
      if(screenVideo.paused) screenVideo.play().catch(() => {});
      else screenVideo.pause();
    };
  }

  if(screenVideo){
    screenVideo.addEventListener('loadedmetadata', paintAll);
    screenVideo.addEventListener('timeupdate', () => {
      if(!videoReady()) return;
      paintProgress(screenVideo.currentTime / screenVideo.duration * 100);
      paintTime();
    });
    screenVideo.addEventListener('play', () => playBtn && playBtn.classList.add('playing'));
    screenVideo.addEventListener('pause', () => playBtn && playBtn.classList.remove('playing'));
    screenVideo.addEventListener('ended', () => {
      if(playBtn) playBtn.classList.remove('playing');
      paintProgress(100);
      paintTime();
    });
  }

  /* ---------- 左边那台手机 ---------- */
  function resetPreview(){
    if(screenVideo){
      screenVideo.pause();
      screenVideo.removeAttribute('src');
      screenVideo.load();
      screenVideo.classList.add('hidden');
    }
    if(playBtn) playBtn.classList.remove('playing');
    const sun = document.getElementById('screenSun');
    if(sun) sun.style.display = '';
    const cap = document.getElementById('screenCaption');
    if(cap) cap.style.display = '';
    const tagL = document.getElementById('screenTagL');
    if(tagL) tagL.textContent = '预览';
    previewSec = 0;
    paintAll();
  }

  function showResultVideo(url, dur){
    if(!screenVideo) return;
    screenVideo.src = mediaUrl(url);
    screenVideo.classList.remove('hidden');
    screenVideo.loop = false;
    const pr = screenVideo.play();
    if(pr && pr.catch) pr.catch(() => {});   /* jsdom / 受限环境 play() 可能不返回 Promise */
    const sun = document.getElementById('screenSun');
    if(sun) sun.style.display = 'none';
    const cap = document.getElementById('screenCaption');
    if(cap) cap.style.display = 'none';
    document.getElementById('screenTagL').textContent = `完整版 ${dur}s`;
    previewSec = dur;
    paintAll();                 /* 元数据还没到之前先用估算时长顶着 */
  }

  /* 还没出片时，手机里先演一遍「第一句 + 预计时长」，让人知道会成什么样 */
  function updatePreviewCaption(){
    if(!screenVideo || !screenVideo.classList.contains('hidden')) return;   /* 已经有成片，别覆盖 */
    const cap = document.getElementById('screenCaption');
    const tagL = document.getElementById('screenTagL');
    const tagR = document.getElementById('screenTagR');
    if(currentMode === 'slide'){
      const blocks = blocksOf(selKey);
      const first = blocks.find(b => b.type === 'text' && (b.value || '').trim());
      const sec = estimateSlideSec(blocks);
      if(cap) cap.textContent = first ? first.value.replace(/\s+/g, ' ').slice(0, 24) : '写两句日记，这里先演一遍';
      if(tagL) tagL.textContent = `预览 · 约 ${sec} 秒`;
      if(tagR) tagR.textContent = '幻灯片';
      previewSec = sec;
    }else{
      if(cap) cap.textContent = (SHOTS[0] && SHOTS[0].caption) || (currentStyle ? '正在排分镜…' : '选好风格，点「生成分镜脚本」');
      if(tagL) tagL.textContent = `预览 · ${currentDur} 秒`;
      if(tagR) tagR.textContent = currentStyle || '未选风格';
      previewSec = currentDur;
    }
    paintAll();
  }

  /* ---------- 进页面 ---------- */
  function openCreate(){
    resetPreview();
    hideUndo();                    /* 换天/重进页面，上一份撤销快照就过期了 */
    if(lastResult && lastResult.key === createKey()) showResultVideo(lastResult.url, lastResult.dur);

    document.getElementById('createSub').textContent = createSubText();
    const isAI = currentMode === 'ai';
    /* 换了一天：上一日的分镜不能顶上来（以前是自动重排，现在得手动生成，
       所以必须显式清掉，否则会把昨天的镜头当今天的） */
    if(isAI && SHOTS.length && boardKey.split('|')[0] !== selKey){
      SHOTS = [];
      boardKey = '';
    }
    document.getElementById('diaryBox').classList.toggle('hidden', !isAI);
    if(isAI) setDiaryOpen(diaryOpen);      /* 上次收起过就保持收起 */
    document.getElementById('stylesBlock').classList.toggle('hidden', !isAI);
    document.getElementById('shotList').classList.toggle('hidden', !isAI);
    document.getElementById('screenList').classList.toggle('hidden', isAI);
    document.getElementById('screenAdd').classList.toggle('hidden', isAI);
    document.getElementById('whyBox').classList.toggle('hidden', !isAI);
    document.getElementById('createListTitle').textContent = isAI ? '分镜脚本' : '分屏预览';
    btnMake.disabled = false;
    btnMake.textContent = '创 作';
    renderCreateMeta();

    if(isAI){
      document.getElementById('createListSub').textContent = '点句子就能改 · 单句的镜头可以「换一句」';
      /* 风格网格每次进来都重算推荐（日记可能刚改过），但绝不预选 */
      renderStyleGrid();
      renderDiaryEdit();
      if(SHOTS.length){
        /* 之前排过：留着旧分镜，风格/时长/日记变了就提示重排，不偷偷清空 */
        renderShots();
        const why = staleReason();
        setCreateStatus('idle', !why
          ? `分镜已排好 · 共 ${SHOTS.length} 段 · 改完点「创 作」`
          : why === 'text'
            ? '日记改过了 · 下面还是改之前那版分镜，点「日记改了，重新生成 ↺」'
            : '风格或时长变了 · 分镜下还是旧的，点「按新风格重新生成 ↺」');
      }else{
        boardKey = '';
        shotList.innerHTML = '<div class="sc-empty">还没有分镜。<br>上面选一个风格和时长，点「生成分镜脚本」。</div>';
        setCreateStatus('idle', currentStyle
          ? `风格选好了：${currentStyle} · 点「生成分镜脚本」`
          : '先选一个风格，再点「生成分镜脚本」');
      }
      updatePreviewCaption();
      refreshStaleChip();
    }else{
      document.getElementById('createListSub').textContent = '拖左侧手柄换顺序 · 点字直接改 · ✕ 删掉';
      renderScreenList();
      updatePreviewCaption();
      refreshStaleChip();
      setCreateStatus('idle', '改完顺序和文字，点右边「创 作」出片');
    }
  }

  function createSubText(){
    const blocks = blocksOf(selKey);
    const photos = blocks.filter(b => b.type === 'img').length;
    if(currentMode === 'slide'){
      return `${mdLabel(selKey)} · 幻灯片 · 约 ${estimateSlideSec(blocks)} 秒 · ${photos} 张照片 · 免费`;
    }
    /* 成片是一条：漫画段 + 照片段，照片不占时长预算，所以实际长度会超过所选时长 */
    const segs = SHOTS.length || (Math.round(currentDur / 5) + photos);
    const sec = Math.round(segs * 5 - 0.3 * Math.max(0, segs - 1));
    return `${mdLabel(selKey)} · AI 动起来 · ${currentStyle || '未选风格'} · 约 ${sec} 秒`
      + ` · ${segs} 段 · 约 ${(segs * 0.4).toFixed(1)} 元`;
  }

  function countScreens(blocks){
    let n = 0;
    mergeSplitSentences(blocks).forEach(b => {
      if(b.type === 'img'){ n++; return; }
      n += Math.ceil(Math.ceil((b.value || '').replace(/\s/g, '').length / 15) / 4);
    });
    return n;
  }

  function renderCreateMeta(){
    const box = document.getElementById('createMeta');
    if(!box) return;
    const blocks = blocksOf(selKey);
    const photos = blocks.filter(b => b.type === 'img').length;
    if(currentMode === 'slide'){
      const sec = estimateSlideSec(blocks);
      box.innerHTML = `<span>9:16</span><span>1080×1920</span><span>约 ${sec} 秒</span>`
        + `<span>${countScreens(blocks)} 屏</span><span>${photos} 张照片</span><span>0 元</span>`;
    }else{
      const n = SHOTS.length;
      box.innerHTML = `<span>9:16</span><span>1080×1920</span><span>${n || '—'} 镜 × 5 秒</span>`
        + `<span>${photos} 张照片当首帧</span><span>约 ${(n * 0.4).toFixed(1)} 元</span><span>每镜约 1–4 分钟</span>`;
    }
  }

  /* ---------- 幻灯片：分屏列表（可改字、可拖动排序、可增删段落） ---------- */
  function slideUnits(){
    return blocksOf(selKey)
      .map((b, i) => ({b, i}))
      /* draft = 刚点「＋ 加一段」还没写字的空白段；要显示出来才有地方输入，
         但它只在内存里，commitSlide 一过滤就没了，不会写进数据库 */
      .filter(({b}) => b.type === 'img' || (b.value || '').trim() || b.draft);
  }

  /* 与后端 render.py 同一套排版规则：15 字一行、每屏 4 行、每屏至少 3 秒 */
  function unitSec(b){
    if(b.type === 'img') return 3;
    const chars = (b.value || '').replace(/\s/g, '').length;
    let left = Math.ceil(chars / 15), sec = 0;
    while(left > 0){
      const n = Math.min(4, left);
      sec += Math.max(3, n * 1.2);
      left -= n;
    }
    return Math.round(sec * 10) / 10;
  }

  /* 只重画、不落库：刚加出一个空段落时用（空段落不该进数据库） */
  function syncSlideViews(){
    /* 两个视图是互斥的，只画当前模式那一个。
       以前无条件画分屏、AI 模式再画日记区，结果同一段草稿被渲染两份，
       两份的 setTimeout 各自去 focus，后一个把前一个顶掉 → 草稿被当成「没写字」收起。 */
    if(currentMode === 'ai') renderDiaryEdit();
    else renderScreenList();
    renderCreateMeta();
    const sub = document.getElementById('createSub');
    if(sub) sub.textContent = createSubText();
    updatePreviewCaption();
  }

  /* 结构真的变了：滤掉空段 → 首页正文同步 → 落库 → 重画 */
  function commitSlide(msg, kind){
    const arr = blocksOf(selKey).filter(b => b.type === 'img' || (b.value || '').trim());
    BLOCKS[selKey] = arr;
    DIARIES[selKey] = arr.filter(b => b.type === 'text').map(b => b.value).join('\n');
    saveBlocks();
    renderDiary();
    renderDays(); renderRecents();      /* 日期条上的照片/已写标记要跟着变 */
    syncSlideViews();
    /* 改字/加删照片都会走到这里，分镜的「待重排」判断必须跟着重算：
       以前只有换风格、改时长才刷新，改了日记按钮还写着「重新生成」，会让人以为分镜还是新的 */
    refreshStaleChip();
    if(msg) setCreateStatus(kind || 'idle', msg);
  }

  /* 单步撤销：增 / 删 / 移 之前存一份快照。够用就好，不做完整撤销栈。
     「撤销」只服务于结构改动——改文字有输入框自己的 Ctrl+Z，别互相抢。 */
  let slideUndo = null;
  function pushSlideUndo(label){
    slideUndo = {label, json: JSON.stringify(blocksOf(selKey))};
    const b = document.getElementById('undoBtn');
    if(b){
      b.classList.remove('hidden');
      b.title = `撤销「${label}」`;
    }
  }
  function hideUndo(){
    slideUndo = null;
    const b = document.getElementById('undoBtn');
    if(b) b.classList.add('hidden');
  }
  function doSlideUndo(){
    if(!slideUndo) return;
    const label = slideUndo.label, json = slideUndo.json;
    hideUndo();
    try{ BLOCKS[selKey] = JSON.parse(json); }catch(e){ return; }
    commitSlide(`已撤销「${label}」`);
  }

  function gripSvg(){
    return '<svg width="10" height="16" viewBox="0 0 10 16" aria-hidden="true"><g fill="currentColor">'
      + '<circle cx="2.5" cy="3" r="1.5"/><circle cx="7.5" cy="3" r="1.5"/>'
      + '<circle cx="2.5" cy="8" r="1.5"/><circle cx="7.5" cy="8" r="1.5"/>'
      + '<circle cx="2.5" cy="13" r="1.5"/><circle cx="7.5" cy="13" r="1.5"/></g></svg>';
  }

  function renderScreenList(){
    screenList.innerHTML = '';
    const units = slideUnits();
    if(!units.length){
      screenList.innerHTML = '<div class="sc-empty">这一天还没写东西。<br>'
        + '可以回首页写两句，也可以直接点下面的「＋ 加一段文字」开始。</div>';
      return;
    }
    units.forEach(({b, i}, k) => {
      const card = document.createElement('div');
      card.className = 'screen-card';
      card.dataset.bi = String(i);
      const isImg = b.type === 'img';
      const isEmpty = !isImg && !(b.value || '').trim();
      const kindTxt = isImg ? '照片 · 缓慢推近'
        : isEmpty ? '文字 · 还没写'
        : `文字 · ${(b.value || '').replace(/\s/g, '').length} 字`;
      /* 空段落按 0 秒算会显示「约 0 秒」，看着像出错了 */
      const secTxt = isImg ? '约 3 秒' : isEmpty ? '待填写' : `约 ${unitSec(b)} 秒`;
      card.innerHTML = `
        <div class="sc-head">
          <button class="sc-grip" type="button" title="按住可以拖动换顺序（也可以用 Tab 选中后按 ↑ ↓）"
            aria-label="拖动调整第 ${k + 1} 段的顺序">${gripSvg()}</button>
          <span class="sc-no">${pad2(k + 1)}</span>
          <span class="sc-kind">${kindTxt}</span>
          <span class="sc-sec">${secTxt}</span>
          <span class="sc-tools">
            <button class="sc-ico" type="button" data-act="up" title="往上挪一段" ${k === 0 ? 'disabled' : ''}>↑</button>
            <button class="sc-ico" type="button" data-act="down" title="往下挪一段" ${k === units.length - 1 ? 'disabled' : ''}>↓</button>
            <button class="sc-ico del" type="button" data-act="del" title="删掉这一段">✕</button>
          </span>
        </div>
        ${isImg
          ? `<div class="sc-photo"><img src="${photoSrc(b.src)}" alt="">
               <span class="sc-fn">${escHtml(photoName(b))}</span></div>`
          : `<div class="sc-text edit-inline" contenteditable="true" spellcheck="false">${richHtmlOf(b)}</div>`}`;

      const grip = card.querySelector('.sc-grip');
      grip.addEventListener('pointerdown', ev => beginScreenDrag(ev, card));
      grip.addEventListener('keydown', ev => {
        if(ev.key === 'ArrowUp'){ ev.preventDefault(); moveUnit(i, -1); }
        if(ev.key === 'ArrowDown'){ ev.preventDefault(); moveUnit(i, 1); }
      });
      card.querySelectorAll('.sc-ico').forEach(btn => {
        btn.addEventListener('click', () => {
          const act = btn.dataset.act;
          if(act === 'up') moveUnit(i, -1);
          else if(act === 'down') moveUnit(i, 1);
          else deleteUnit(i);
        });
      });

      if(!isImg) bindEditable(card.querySelector('.sc-text'), b, i, card);
      screenList.appendChild(card);
    });
  }

  /* 一段可编辑文字的行为：回车提交、Esc 放弃、失焦写回、空白草稿自动收起。
     幻灯片分屏和 AI 日记区共用这一套，别写两遍（写两遍就会有一边忘了判空）。 */
  function bindEditable(ed, b, i, host){
    if(!ed) return;
    if(b.draft){
      /* 新加的段落直接把光标放进去，别让人再点一次 */
      setTimeout(() => {
        if(!ed.isConnected) return;
        ed.focus();
        try{
          const r = document.createRange();
          r.selectNodeContents(ed); r.collapse(true);
          const sel = window.getSelection();
          sel.removeAllRanges(); sel.addRange(r);
        }catch(e){}
        if(host && typeof host.scrollIntoView === 'function'){
          host.scrollIntoView({block: 'nearest', behavior: 'smooth'});
        }
      }, 30);
    }
    ed.addEventListener('keydown', ev => {
      if(ev.key === 'Enter' && !ev.shiftKey){ ev.preventDefault(); ed.blur(); }
      if(ev.key === 'Escape') ed.blur();
    });
    ed.addEventListener('blur', () => {
      const html = cleanRichHtml(ed.innerHTML);
      const v = normalizeText(html);
      /* 先判空段落：它的 value 本来就是 ''，v 也是 ''，
         若先走「值没变就 return」这条路，空白段会永远留在列表里（V2-28） */
      if(!v.trim() && b.draft){
        const arr = blocksOf(selKey);
        const p = arr.indexOf(b);
        if(p >= 0) arr.splice(p, 1);
        syncSlideViews();
        setCreateStatus('idle', '这一段没写内容，已经收起来了');
        return;
      }
      /* 原来带格式、这次被抹平了也要写回（否则详情页还显示旧的粗体） */
      if(v === (b.value || '') && !hasRichMarkup(html) && !b.rich) return;
      updateBlockText(i, v, html);
    });
  }

  /* ---------- AI 模式：日记与照片（首页那份数据的另一处视图） ---------- */
  let diaryOpen = true;

  function diarySummary(){
    const blocks = blocksOf(selKey);
    const chars = blocks.filter(b => b.type === 'text')
      .map(b => (b.value || '').replace(/\s/g, '')).join('').length;
    const photos = blocks.filter(b => b.type === 'img').length;
    const base = `${mdLabel(selKey)} · ${chars} 字 · ${photos} 张照片`;
    if(diaryOpen) return base;
    /* 收起时把第一句带出来：不然只剩「27 字」，看不出写了什么 */
    const first = blocks.find(b => b.type === 'text' && (b.value || '').trim());
    const peek = first ? first.value.replace(/\s+/g, ' ').trim() : '';
    return peek ? `${base} · 「${peek.slice(0, 16)}${peek.length > 16 ? '…' : ''}」` : base;
  }

  function setDiaryOpen(open){
    diaryOpen = open;
    const body = document.getElementById('diaryBody');
    if(body) body.classList.toggle('hidden', !open);
    const btn = document.getElementById('diaryToggle');
    if(btn){
      btn.textContent = open ? '收起' : '展开改';
      btn.setAttribute('aria-expanded', String(open));
    }
    const sum = document.getElementById('diarySum');
    if(sum) sum.textContent = diarySummary();
  }

  function renderDiaryEdit(){
    const box = document.getElementById('diaryEdit');
    if(!box) return;
    const sum = document.getElementById('diarySum');
    if(sum) sum.textContent = diarySummary();

    const units = slideUnits();
    if(!units.length){
      box.innerHTML = '<div class="db-empty">这一天还没写东西 · 点下面「＋ 加一段」开始</div>';
      return;
    }
    box.innerHTML = '';
    units.forEach(({b, i}, k) => {
      const row = document.createElement('div');
      row.className = 'db-p';
      row.dataset.bi = String(i);
      if(b.type === 'img'){
        row.innerHTML = `<span class="db-no">${pad2(k + 1)}</span>
          <img src="${photoSrc(b.src)}" alt="">
          <span class="db-fn" title="${escHtml(photoName(b))}">${escHtml(photoName(b))}</span>
          <span class="db-tag">首帧</span>
          <button class="db-x" type="button" title="删掉这张照片">✕</button>`;
      }else{
        row.innerHTML = `<span class="db-no">${pad2(k + 1)}</span>
          <div class="db-t edit-inline" contenteditable="true" spellcheck="false">${richHtmlOf(b)}</div>
          <button class="db-x" type="button" title="删掉这一段">✕</button>`;
        bindEditable(row.querySelector('.db-t'), b, i, row);
      }
      row.querySelector('.db-x').onclick = () => deleteUnit(i);
      box.appendChild(row);
    });
  }

  /* 上移 / 下移（按钮和手柄上的 ↑↓ 共用） */
  function moveUnit(bi, dir){
    const arr = blocksOf(selKey);
    const units = slideUnits();
    const at = units.findIndex(u => u.i === bi);
    const to = at + dir;
    if(at < 0 || to < 0 || to >= units.length) return;
    pushSlideUndo('调整顺序');
    const ia = arr.indexOf(units[at].b), ib = arr.indexOf(units[to].b);
    if(ia < 0 || ib < 0) return;
    const t = arr[ia]; arr[ia] = arr[ib]; arr[ib] = t;
    commitSlide(`第 ${pad2(at + 1)} 段和第 ${pad2(to + 1)} 段换了位置 · 点「创 作」按新顺序出片`);
  }

  /* 删一段：先向右淡出，再真正移除；给一次「撤销」机会，比弹框确认轻 */
  function deleteUnit(bi){
    const arr = blocksOf(selKey);
    if(!arr[bi]) return;
    const target = arr[bi];
    pushSlideUndo(target.type === 'img' ? '删掉一张照片' : '删掉一段文字');
    /* 两个视图各有一套卡片：AI 模式看日记区，幻灯片模式看分屏列表 */
    const host = currentMode === 'ai' ? document.getElementById('diaryEdit') : screenList;
    const card = host ? host.querySelector(`[data-bi="${bi}"]`) : null;
    const finish = () => {
      const list = blocksOf(selKey);
      const p = list.indexOf(target);
      if(p >= 0) list.splice(p, 1);
      commitSlide(currentMode === 'ai'
        ? (SHOTS.length ? '已经删掉一段 · 想反悔点「撤销」，分镜要重排' : '已经删掉一段 · 想反悔点右边的「撤销」')
        : '已经删掉一段 · 想反悔点右边的「撤销」');
    };
    if(card){ card.classList.add('sc-out'); setTimeout(finish, 185); }
    else finish();
  }

  /* 加一段空文字：光标直接落在里面，写不写都行 */
  function addTextBlock(){
    pushSlideUndo('加一段');
    editBlocks(selKey).push({type: 'text', value: '', draft: true});
    syncSlideViews();
    setCreateStatus('idle', '新加了一段 · 直接打字，写完点旁边空白处');
  }

  /* ---------- 拖拽排序 ---------- */
  let scDrag = null, scScrollRaf = null;

  function beginScreenDrag(ev, card){
    if(scDrag) return;
    if(ev.pointerType === 'mouse' && ev.button !== 0) return;
    ev.preventDefault();
    const rect = card.getBoundingClientRect();
    const ghost = document.createElement('div');
    ghost.className = 'sc-ghost';
    ghost.style.height = rect.height + 'px';
    screenList.insertBefore(ghost, card);

    card.classList.add('sc-lifted');
    card.style.width = rect.width + 'px';
    card.style.height = rect.height + 'px';
    card.style.left = rect.left + 'px';
    card.style.top = rect.top + 'px';

    scDrag = {card, ghost, grabY: ev.clientY - rect.top, lastY: ev.clientY};
    document.body.classList.add('sc-dragging');
    try{ ev.currentTarget.setPointerCapture(ev.pointerId); }catch(e){}
    window.addEventListener('pointermove', onScreenDragMove, {passive: false});
    window.addEventListener('pointerup', endScreenDrag);
    window.addEventListener('pointercancel', endScreenDrag);
    window.addEventListener('scroll', onScreenDragScroll, true);
    window.addEventListener('keydown', onScreenDragKey);
    startAutoScroll();
  }

  /* Esc 取消：拖到一半发现拖错了，不用硬着头皮放下 */
  function onScreenDragKey(ev){
    if(ev.key !== 'Escape' || !scDrag) return;
    ev.preventDefault();
    const d = scDrag;
    scDrag = null;
    stopAutoScroll();
    detachDragListeners();
    document.body.classList.remove('sc-dragging');
    d.card.classList.remove('sc-lifted');
    d.card.style.cssText = '';
    if(d.ghost.parentNode) d.ghost.remove();
    renderScreenList();
    setCreateStatus('idle', '已取消拖动 · 顺序没变');
  }

  function detachDragListeners(){
    window.removeEventListener('pointermove', onScreenDragMove);
    window.removeEventListener('pointerup', endScreenDrag);
    window.removeEventListener('pointercancel', endScreenDrag);
    window.removeEventListener('scroll', onScreenDragScroll, true);
    window.removeEventListener('keydown', onScreenDragKey);
  }

  function onScreenDragMove(ev){
    const d = scDrag;
    if(!d) return;
    if(ev.preventDefault) ev.preventDefault();
    d.lastY = ev.clientY;
    d.card.style.top = (ev.clientY - d.grabY) + 'px';
    updateGhost();
  }

  /* 指针越过哪张卡的中线，占位框就挪到哪张前面 */
  function updateGhost(){
    const d = scDrag;
    if(!d) return;
    const others = [...screenList.querySelectorAll('.screen-card')].filter(c => c !== d.card);
    const next = others.find(c => {
      const r = c.getBoundingClientRect();
      return d.lastY < r.top + r.height / 2;
    });
    if(next){
      if(d.ghost.nextElementSibling === next) return;
    }else if(d.ghost === screenList.lastElementChild){
      return;
    }
    /* FLIP：先记下每张卡原来的位置，插完立刻补一个反向位移再过渡回 0，
       否则相邻卡片会「瞬移」一下，看起来像闪了 */
    const snaps = others.map(c => [c, c.getBoundingClientRect().top]);
    if(next) screenList.insertBefore(d.ghost, next);
    else screenList.appendChild(d.ghost);
    snaps.forEach(([c, top]) => {
      const dy = top - c.getBoundingClientRect().top;
      if(!dy) return;
      c.style.transition = 'none';
      c.style.transform = `translateY(${dy}px)`;
      c.getBoundingClientRect();          /* 强制 reflow，让下面这行有起点 */
      c.style.transition = 'transform .16s ease';
      c.style.transform = '';
    });
  }

  /* 拖到列表上下边缘时自动滚页面，不然长列表拖不到头 */
  function startAutoScroll(){
    const step = () => {
      if(!scDrag){ scScrollRaf = null; return; }
      const y = scDrag.lastY, edge = 80;
      let dy = 0;
      if(y < edge) dy = -Math.ceil((edge - y) / 5);
      else if(y > window.innerHeight - edge) dy = Math.ceil((y - (window.innerHeight - edge)) / 5);
      if(dy) window.scrollBy(0, dy);
      scScrollRaf = requestAnimationFrame(step);
    };
    scScrollRaf = requestAnimationFrame(step);
  }
  function stopAutoScroll(){
    if(scScrollRaf){ cancelAnimationFrame(scScrollRaf); scScrollRaf = null; }
  }
  function onScreenDragScroll(){ if(scDrag) updateGhost(); }

  function endScreenDrag(){
    const d = scDrag;
    if(!d) return;
    scDrag = null;
    stopAutoScroll();
    detachDragListeners();
    document.body.classList.remove('sc-dragging');

    const fromRect = d.card.getBoundingClientRect();
    d.card.classList.remove('sc-lifted');
    d.card.style.cssText = '';
    /* 卡片落到占位框的位置，然后按 DOM 顺序读出新排列 */
    if(d.ghost.parentNode) screenList.insertBefore(d.card, d.ghost);
    d.ghost.remove();

    const cards = [...screenList.querySelectorAll('.screen-card')];
    const order = cards.map(c => Number(c.dataset.bi));
    if(order.every((v, i) => v === i)){
      renderScreenList();          /* 拖回原位，什么也没发生 */
      return;
    }
    const arr = blocksOf(selKey);
    const next = order.map(i => arr[i]).filter(Boolean);
    pushSlideUndo('调整顺序');
    BLOCKS[selKey] = next;
    commitSlide('顺序已调整 · 点「创 作」按新顺序出片');

    /* 落位：从手指松开的那个位置滑到新位置 */
    const movedBi = order.findIndex(bi => bi === Number(d.card.dataset.bi));
    const landed = screenList.querySelectorAll('.screen-card')[movedBi];
    if(landed){
      const to = landed.getBoundingClientRect();
      landed.style.transition = 'none';
      landed.style.transform = `translate(${fromRect.left - to.left}px, ${fromRect.top - to.top}px) scale(1.012)`;
      landed.style.zIndex = '20';
      landed.getBoundingClientRect();
      landed.style.transition = 'transform .24s cubic-bezier(.34,1.3,.64,1)';
      landed.style.transform = '';
      setTimeout(() => { landed.style.zIndex = ''; }, 260);
    }
  }

  /* 分屏里改一句话 = 改当天的日记块，首页正文跟着变，两边永远是同一份数据 */
  function updateBlockText(i, v, html){
    /* editBlocks 而不是 blocksOf：老数据（纯文本 + 照片数组派生出来的块序列）
       写到临时数组上会丢，必须保证拿的是 BLOCKS 里那个真数组 */
    const blocks = editBlocks(selKey);
    if(!blocks[i]) return;
    if(typeof html === 'string'){
      /* 创作页里改的这一段也带着格式回来（可能被洗成纯文本，可能带粗体） */
      setBlockRich(blocks[i], html);
    }else{
      blocks[i].value = v;
      delete blocks[i].rich;
    }
    delete blocks[i].draft;
    hideUndo();          /* 文字改过之后，再点「撤销」回退到哪一步会让人困惑 */
    commitSlide(currentMode === 'ai'
      ? (SHOTS.length ? '日记改了 · 分镜还是改之前那版，要重排一次' : '日记已更新 · 选好风格就能生成分镜')
      : '已改好一句 · 点「创 作」按新内容出片');
  }

  /* ---------- AI：分镜卡（点句子原地改，只剩一个「换一句」） ---------- */
  function defWhy(s){
    const role = /开场|起/.test(s.name || '') ? '定情绪基调'
      : /收|尾|落/.test(s.name || '') ? '收情绪落点' : '讲事情经过';
    return `这一镜负责${role}，${s.time || '约 5 秒'}的节奏最稳。`;
  }

  function paintShotState(i){
    const el = shotList.querySelector(`.shot[data-i="${i}"]`);
    if(!el) return;
    const s = SHOTS[i] || {};
    const prog = el.querySelector('.shot-progress');
    if(!prog) return;
    prog.className = 'shot-progress' + (s.state ? ' show' : '');
    prog.innerHTML = escHtml(s.stateText || '')
      + (s.state === 'bad' ? ' <button class="shot-video-btn" type="button">重试这一段</button>' : '');
    const btn = prog.querySelector('button');
    if(btn) btn.onclick = () => regenShot(i);
  }

  function renderShots(){
    shotList.innerHTML = '';
    if(!SHOTS.length){
      shotList.innerHTML = '<div class="sc-empty">还没有分镜</div>';
      return;
    }
    SHOTS.forEach((s, i) => {
      const isPhoto = s.kind === 'photo';
      const ops = isPhoto
        ? '<span class="shot-hint">这张照片按它原来的位置插在这里，只做轻微动效</span>'
        : `<button data-op="swap" type="button"${s.swapped ? ' class="swapped"' : ''}>换一句</button>`;
      const el = document.createElement('div');
      el.className = 'shot' + (isPhoto ? ' shot-photo' : '');
      el.dataset.i = i;
      el.innerHTML = `
        <div class="shot-head">
          <span class="shot-no">${escHtml(s.no || pad2(i + 1))}</span>
          <span class="shot-kind ${isPhoto ? 'photo' : 'comic'}">${isPhoto ? '实拍插页' : '漫画格'}</span>
          <b>${escHtml(s.name || '')}</b>
          <span class="time">${escHtml(s.time || '')}</span>
          <span class="why">为什么 ▾</span>
        </div>
        ${isPhoto && s.src ? `<div class="shot-thumb"><img src="${mediaUrl(s.src)}" alt="${escHtml(s.photoName || '照片')}" loading="lazy"></div>` : ''}
        <div class="shot-desc edit-inline" contenteditable="true" spellcheck="false" data-field="desc">${escHtml(s.desc || '')}</div>
        <div class="shot-cap">字幕：<span class="edit-inline inline" contenteditable="true" spellcheck="false" data-field="caption">${escHtml(s.caption || '')}</span></div>
        <div class="shot-ops">${ops}</div>
        <div class="shot-progress"></div>
        <div class="why-detail hidden">${escHtml(s.why || defWhy(s))}</div>`;
      el.querySelector('.why').onclick = () => {
        el.querySelector('.why-detail').classList.toggle('hidden');
      };
      el.querySelectorAll('.edit-inline').forEach(ed => {
        ed.addEventListener('keydown', ev => {
          if(ev.key === 'Enter' && !ev.shiftKey){ ev.preventDefault(); ed.blur(); }
        });
        ed.addEventListener('blur', () => {
          const field = ed.dataset.field;
          const v = ed.textContent.replace(/\u00a0/g, ' ').replace(/\s+$/, '');
          if(v === (s[field] || '')) return;
          s[field] = v;
          if(field === 'caption' && i === 0) updatePreviewCaption();
          setCreateStatus('idle', `已改好第 ${i + 1} 段 · 点「创 作」按新内容出片`);
        });
      });
      const swapBtn = el.querySelector('[data-op=swap]');
      if(swapBtn) swapBtn.onclick = () => {
        const alts = altSentences();
        if(alts.length < 2){
          setCreateStatus('warn', '日记里只有这一句，先多写两句再来换');
          return;
        }
        const cur = s.desc || '';
        const from = s.altIdx != null ? s.altIdx : alts.indexOf(cur);
        s.altIdx = ((from < 0 ? 0 : from) + 1) % alts.length;
        s.desc = alts[s.altIdx];
        s.swapped = true;
        renderShots();
        if(i === 0) updatePreviewCaption();
        setCreateStatus('idle', `第 ${i + 1} 镜换了一句 · 点「创 作」出片`);
      };
      shotList.appendChild(el);
      if(s.state) paintShotState(i);
    });
  }

  /* 「换一句」从你自己的日记里换，不用示例文案充数 */
  function altSentences(){
    const text = plainTextOf(selKey) || '';
    return text.split(/[。！？!?…\n]+/).map(t => t.trim()).filter(t => t.length > 3);
  }

  /* ---------- 分镜来源：编剧 agent；没连上就按日记原句切 ----------
     只在用户点「生成分镜脚本」时调用（force=true）。重复点就是重新排一份。 */
  async function ensureStoryboard(force){
    if(!currentStyle){
      setCreateStatus('bad', '先选一个风格 —— 风格决定镜头怎么排');
      refreshScriptBtn();
      return;
    }
    if(makeBusy) return;
    const key = boardKeyNow();
    if(!force && boardKey === key && SHOTS.length){
      renderShots();
      renderCreateMeta();
      updatePreviewCaption();
      setCreateStatus('idle', `分镜已排好 · 共 ${SHOTS.length} 段 · 改完点「创 作」`);
      return;
    }
    const diaryText = plainTextOf(selKey).trim();
    if(!diaryText){
      SHOTS = []; boardKey = '';
      renderShots();
      setCreateStatus('bad', '先写一句日记吧 —— 分镜是从你的文字里排出来的');
      refreshScriptBtn();
      return;
    }

    /* 排的过程中锁住按钮，避免连点堆出几份分镜 */
    const sb = document.getElementById('btnScript');
    if(sb){
      sb.disabled = true;
      sb.classList.remove('stale');
      const t = sb.querySelector('.bs-t'), s = sb.querySelector('.bs-s');
      if(t) t.textContent = '编剧正在排分镜…';
      if(s) s.textContent = `按「${currentStyle}」读你的日记，一般 10–30 秒`;
    }
    shotList.innerHTML = '<div class="sc-empty">编剧 agent 正在读日记、排情绪…</div>';
    setCreateStatus('idle', '编剧 agent 正在读日记、排情绪…');

    let data = null;
    const blocks = blocksOf(selKey).filter(b => b.type === 'img' || (b.value || '').trim());
    if(REAL_MODE){
      /* 大模型排分镜一般 10–30 秒，超过 8 秒还没回来就先说明一下，别让人以为卡死 */
      const hint = setTimeout(() => setCreateStatus('idle',
        '编剧还在写分镜（大模型一般 10–30 秒），写好会自动出现在这里…'), 8000);
      try{
        const r = await apiPost('/api/storyboard', {
          blocks: blocks.map(b => b.type === 'img'
            ? {type: 'img', src: b.src, name: photoName(b)}
            : {type: 'text', value: b.value}),
          mood: moodByDay[selKey] || '治愈',
          style: currentStyle, duration: currentDur
        });
        if(r && r.ok) data = r.data;
      }catch(e){
        console.warn('[拾光机] 编剧 agent 调用失败，改按日记原句切分镜：', e.message || e);
      }finally{
        clearTimeout(hint);
      }
    }

    if(data && Array.isArray(data.shots) && data.shots.length){
      applyStoryboard(data);
      const comic = SHOTS.filter(s => s.kind === 'comic').length;
      const photo = SHOTS.length - comic;
      setCreateStatus('idle',
        `排好了 ${SHOTS.length} 段（${comic} 格漫画${photo ? ` · ${photo} 张实拍` : ''}）· 点句子就能改，改完点「创 作」`);
    }else{
      SHOTS = localStoryboard(blocks);
      boardKey = key;
      renderShots();
      setCreateStatus('warn', REAL_MODE
        ? '编剧接口没返回，先按你自己的句子顺序切了段（句子一个字没改）'
        : '没连上编剧模型，先按你自己的句子顺序切了段（句子一个字没改）');
    }
    boardKey = key;
    document.getElementById('createSub').textContent = createSubText();
    renderCreateMeta();
    updatePreviewCaption();
    refreshStaleChip();
  }

  /* 没有大模型时的兜底分镜：只做切分，不改写任何内容。
     v1.4 起要跟后端保持同一套规则 —— 文字按句切成漫画格，照片按它在日记里的位置插进去，
     否则「没连上模型」和「连上了」会排出两种顺序完全不同的片子。 */
  function localStoryboard(blocks){
    const events = [];
    blocks.forEach(b => {
      if(b.type === 'img' && b.src){
        events.push({k: 'p', src: b.src, name: photoName(b)});
        return;
      }
      if(b.type !== 'text') return;
      (b.value || '').split(/(?<=[。！？!?…；;])/).map(t => t.trim()).filter(Boolean)
        .forEach(t => events.push({k: 's', v: t}));
    });

    const runs = [];
    let cur = [];
    events.forEach(e => {
      if(e.k === 'p'){
        if(cur.length){ runs.push({text: cur}); cur = []; }
        runs.push({photo: e});
      }else{
        cur.push(e.v);
      }
    });
    if(cur.length) runs.push({text: cur});

    const target = Math.max(1, Math.min(6, Math.round(currentDur / 5)));
    const textIdx = runs.map((r, i) => (r.text ? i : -1)).filter(i => i >= 0);
    const totalS = textIdx.reduce((a, i) => a + runs[i].text.length, 0);
    const alloc = {};
    textIdx.forEach(i => {
      alloc[i] = Math.max(1, Math.round(runs[i].text.length / Math.max(1, totalS) * Math.min(target, totalS)));
    });
    let sum = Object.values(alloc).reduce((a, b) => a + b, 0);
    while(sum > target){
      const cand = Object.keys(alloc).filter(k => alloc[k] > 1);
      if(!cand.length) break;
      const k = cand.reduce((a, b) => (alloc[a] >= alloc[b] ? a : b));
      alloc[k]--; sum--;
    }

    const segs = [];
    runs.forEach((r, i) => {
      if(r.photo){
        segs.push({kind: 'photo', src: r.photo.src, photoName: r.photo.name, text: ''});
      }else{
        const k = Math.max(1, Math.min(alloc[i] || 1, r.text.length));
        let start = 0;
        for(let g = 0; g < k; g++){
          const end = start + Math.floor((r.text.length - start) / (k - g));
          segs.push({kind: 'comic', src: '', photoName: '', text: r.text.slice(start, end).join('')});
          start = end;
        }
      }
    });

    return segs.map((s, i) => ({
      id: `s${i + 1}`, kind: s.kind, src: s.src, photoName: s.photoName,
      no: pad2(i + 1),
      name: i === 0 ? '开场' : i === segs.length - 1 ? '收尾' : '推进',
      time: `${i * 5}-${(i + 1) * 5}s`,
      dur: 5,
      desc: s.kind === 'photo' ? '这一格是当时拍下的照片，让它自己轻轻动起来'
        : (s.text.length > 46 ? s.text.slice(0, 46) + '…' : s.text),
      caption: s.kind === 'photo' ? '实拍 · 那一刻'
        : s.text.replace(/\s/g, '').replace(/[。！？…；;，,、]+$/, '').slice(0, 12),
      prompt: '',
      why: '没连上大模型，所以按你日记里的句子顺序切段、照片留在它原来的位置，句子一个字没改。'
    }));
  }

  /* ---------- 出片 ---------- */
  async function makeWork(){
    if(makeBusy) return;
    if(currentMode === 'slide') return makeSlide();
    return makeAI();
  }

  async function makeSlide(){
    /* 空段落（刚加还没写字）不能送进渲染，先滤掉 */
    const blocks = blocksOf(selKey).filter(b => b.type === 'img' || (b.value || '').trim());
    if(!blocks.some(b => b.type === 'text' && (b.value || '').trim())){
      setCreateStatus('bad', '先写一句日记吧 —— 短片里总得有你的文字');
      return;
    }
    const sec = estimateSlideSec(blocks);
    if(sec > 120){
      setCreateStatus('bad', `约 ${sec} 秒，超过 2 分钟上限，精简一点吧`);
      return;
    }
    makeBusy = true;
    btnMake.disabled = true;
    btnMake.textContent = '合成中…';
    setCreateStatus('idle', `正在合成约 ${sec} 秒的片子（纯本地渲染，不花钱）· 一般 20–40 秒`);
    try{
      const r = await apiPost('/api/render/slide', {
        blocks: blocks.map(b => b.type === 'img'
          ? {type: 'img', src: b.src, name: photoName(b)}
          : {type: 'text', value: b.value}),
        mood: moodByDay[selKey] || '',
        date_label: selKey.replace(/-/g, '.')       /* 2026.11.05：片尾那行日期也按真日期来 */
      });
      lastResult = {key: createKey(), url: r.url, dur: r.duration};
      showResultVideo(r.url, r.duration);
      saveWork({mode: 'slide', dur: r.duration, shots: countScreens(blocks), videos: [r.url]});
      setCreateStatus('ok', `成片了 · ${r.duration} 秒 · ${r.screens} 屏 · ${r.size_mb} MB · 0 元 · 已存进「我的作品」`);
      btnMake.textContent = '再创作一次';
    }catch(e){
      setCreateStatus('bad', '合成失败：' + String(e.message || e).slice(0, 90));
      btnMake.textContent = '重新创作';
    }finally{
      makeBusy = false;
      btnMake.disabled = false;
    }
  }

  /* ---------- 出片：逐段串行 → 全成功 → 本地拼成一条 ---------- */
  /* 为什么必须串行：漫画段要拿上一段的最后一帧当首帧（首帧串接），
     第 N 段就得等第 N-1 段。照片段不用等，但它会打断这条链 ——
     一张真照片动起来之后，画风已经回不到二次元，所以下一格从文字重新起。 */

  /* 兜底 prompt 用：模型没给英文提示词时，至少把画风说清楚 */
  const STYLE_EN = {
    '新海诚': 'Makoto Shinkai anime style, vivid saturated sky, dramatic light rays',
    '吉卜力': 'Studio Ghibli hand-painted anime style, soft watercolor texture, warm colors',
    '少女漫画': 'Japanese shoujo manga style, soft pastel palette, screentone, sparkling eyes',
    '国风水墨': 'traditional Chinese ink wash painting style, rice paper texture',
    '大鱼海棠': 'Chinese fantasy animation style, rich red and blue, classical patterns',
    '蜡笔小新': 'Crayon Shin-chan style simple bold outline cartoon',
    '像素风': '8-bit pixel art retro game style',
    '美漫硬朗': 'American comic style, strong shadows, bold ink outlines',
    '治愈淡彩': 'healing pastel low-saturation illustration, soft light',
    '黑白漫画': 'black and white manga style, screentone shading'
  };

  async function makeAI(){
    if(!currentStyle){
      setCreateStatus('bad', '先选一个风格 —— 分镜要按风格排');
      return;
    }
    if(!SHOTS.length){
      setCreateStatus('bad', '还没有分镜 · 先点「生成分镜脚本」');
      return;
    }
    if(!REAL_MODE){
      setCreateStatus('bad', '「让照片动起来」要连上百炼才能出片。现在没连上，回首页选「幻灯片」可以免费出片。');
      return;
    }
    const blocks = blocksOf(selKey);
    if(!blocks.some(b => b.type === 'text' && (b.value || '').trim())){
      setCreateStatus('bad', '先写一句日记吧 —— 短片里总得有你的文字');
      return;
    }

    makeBusy = true;
    btnMake.disabled = true;
    btnMake.textContent = '出片中…';
    SHOTS.forEach(s => { s.state = ''; s.stateText = ''; s.video = ''; s.planSeen = ''; });
    renderShots();

    let fail = 0, lastErr = '';
    for(let i = 0; i < SHOTS.length; i++){
      try{
        await renderSeg(i);
        setCreateStatus('idle', `第 ${i + 1}/${SHOTS.length} 段完成`
          + (i + 1 < SHOTS.length ? ' · 下一段生成中…' : ' · 接着拼成片'));
      }catch(err){
        fail++;
        lastErr = String(err.message || err);
        SHOTS[i].state = 'bad';
        SHOTS[i].stateText = '失败：' + lastErr.slice(0, 80);
        paintShotState(i);
      }
    }
    await finishFilm(lastErr);
  }

  /* 全部段都有片子才拼 —— 要的是「一条完整视频」，缺一段不算成片。
     已经出来的段不会重做：重试只补那一段，然后本地重拼，不重复烧钱。 */
  async function finishFilm(lastErr){
    const missing = SHOTS.filter(s => !s.video).length;
    if(missing){
      makeBusy = false;
      btnMake.disabled = false;
      btnMake.textContent = '重试出片';
      setCreateStatus('bad', `${missing} 段没出来 —— 全部成功才会拼成片。`
        + `点那一段的「重试这一段」，补齐后自动拼` + (lastErr ? `（${lastErr.slice(0, 40)}）` : ''));
      return;
    }

    setCreateStatus('idle', `${SHOTS.length} 段都出来了 · 正在本地拼成一条（不花钱）…`);
    try{
      const r = await apiPost('/api/video/stitch', {
        clips: SHOTS.map(s => ({
          src: s.video, kind: s.kind, caption: s.caption || '',
          no: s.no, dur: s.dur || 5
        })),
        mood: moodByDay[selKey] || '',
        date_label: selKey.replace(/-/g, '.')
      });
      lastResult = {key: createKey(), url: r.url, dur: r.duration};
      showResultVideo(r.url, r.duration);
      const comic = SHOTS.filter(s => s.kind === 'comic').length;
      const photo = SHOTS.length - comic;
      saveWork({
        mode: 'ai', style: currentStyle, dur: Math.round(r.duration),
        shots: SHOTS.length, videos: [r.url]
      });
      setCreateStatus('ok',
        `成片了 · ${Math.round(r.duration)} 秒 · ${comic} 格漫画`
        + (photo ? ` + ${photo} 张实拍` : '')
        + ` · ${r.size_mb} MB · 已存进「我的作品」`);
      btnMake.textContent = '再创作一次';
    }catch(e){
      setCreateStatus('bad', '拼接失败：' + String(e.message || e).slice(0, 90));
      btnMake.textContent = '重新拼接';
    }finally{
      makeBusy = false;
      btnMake.disabled = false;
    }
  }

  function renderSeg(i){
    const s = SHOTS[i];
    return s.kind === 'photo' ? renderPhotoSeg(i, s) : renderComicSeg(i, s);
  }

  function composeComicPrompt(s){
    const bits = [];
    if(s.prompt){
      bits.push(s.prompt.trim());
    }else{
      /* 没拿到模型的英文提示词：至少把画风和这一段想说什么说清楚 */
      bits.push(`${STYLE_EN[currentStyle] || 'hand-painted anime style'}. ${s.desc || s.caption || ''}.`);
    }
    if(s.world) bits.push(`World: ${s.world}.`);
    return bits.join(' ');
  }

  async function renderComicSeg(i, s){
    s.state = 'run';
    let firstFrame = '';
    if(i > 0 && SHOTS[i - 1].kind === 'comic' && SHOTS[i - 1].video){
      s.stateText = '正在接上一格的最后一帧…';
      paintShotState(i);
      try{
        const f = await apiPost('/api/video/frame', {src: SHOTS[i - 1].video, at: 'last'});
        if(f && f.url) firstFrame = f.url;
      }catch(e){ /* 抽帧失败就退回文生视频，不值得为此中断整片 */ }
    }
    s.stateText = firstFrame ? '接着上一格往下拍…' : '正在按脚本画这一格…';
    paintShotState(i);

    const url = await submitAndWait(composeComicPrompt(s), sec => {
      s.stateText = `${firstFrame ? '接着上一格' : '画这一格'} · 已等 ${sec} 秒（每段约 1–4 分钟）`;
      paintShotState(i);
      setCreateStatus('idle', `第 ${i + 1}/${SHOTS.length} 段生成中 · 已等 ${sec} 秒`);
    }, firstFrame || null, {fidelity: 'continue'});

    s.video = url;
    s.state = 'ok';
    s.stateText = firstFrame ? '✓ 已出片（接着上一格）' : '✓ 已出片';
    paintShotState(i);
    showResultVideo(url, 5);
    return url;
  }

  async function renderPhotoSeg(i, s){
    s.state = 'run';
    s.stateText = '正在按照片写运镜…';
    paintShotState(i);

    let prompt = '', negative = '';
    try{
      const plan = await apiPost('/api/photo/plan', {
        image: s.src,
        hint: `${s.desc || ''}｜字幕：${s.caption || ''}`
      });
      if(plan && plan.prompt){ prompt = plan.prompt; negative = (plan.absent || []).join('，'); }
      s.planSeen = (plan && plan.visible ? plan.visible : []).slice(0, 4).join('、');
      s.stateText = s.planSeen ? `照片里看到：${s.planSeen}` : '已按照片内容定制运镜';
      /* 用户想要但照片里没有的东西，明确说出来——这正是「不替你想象」的证据 */
      const missing = (plan && plan.absent ? plan.absent : []).slice(0, 3);
      if(missing.length) s.stateText += ` · 照片里没有：${missing.join('、')}`;
    }catch(e){
      s.planFail = true;
      s.stateText = '读图失败，改用通用微动';
    }
    paintShotState(i);

    const url = await submitAndWait(
      prompt || 'Gentle natural motion of the scene as it is, soft light, subtle movement.',
      sec => {
        s.stateText = `照片动起来 · 已等 ${sec} 秒`;
        paintShotState(i);
        setCreateStatus('idle', `第 ${i + 1}/${SHOTS.length} 段生成中 · 已等 ${sec} 秒`);
      }, s.src, {fidelity: 'strict', negative});

    s.video = url;
    s.state = 'ok';
    s.stateText = '✓ 已出片' + (s.planSeen ? `（${s.planSeen}）` : '');
    paintShotState(i);
    showResultVideo(url, 5);
    return url;
  }

  /* 某一段失败后的重试：只重出这一段，补齐了就自动拼成一条 */
  async function regenShot(i){
    if(makeBusy) return;
    if(!REAL_MODE){
      setCreateStatus('bad', '要连上百炼才能重试这一段');
      return;
    }
    if(!SHOTS[i]) return;
    makeBusy = true;
    btnMake.disabled = true;
    try{
      await renderSeg(i);
      const missing = SHOTS.filter(s => !s.video).length;
      if(missing){
        setCreateStatus('idle', `第 ${i + 1} 段出来了 · 还差 ${missing} 段，补齐后自动拼成片`);
        btnMake.textContent = '重试出片';
      }else{
        setCreateStatus('idle', `全部 ${SHOTS.length} 段齐了 · 正在拼成一条…`);
        await finishFilm('');
      }
    }catch(e){
      SHOTS[i].state = 'bad';
      SHOTS[i].stateText = '失败：' + String(e.message || e).slice(0, 80);
      paintShotState(i);
      setCreateStatus('bad', '这一段还是失败：' + String(e.message || e).slice(0, 70));
    }finally{
      makeBusy = false;
      btnMake.disabled = false;
    }
  }

  /* ---------- 入口绑定 ---------- */
  function enterCreate(){
    const warn = document.getElementById('pickWarn');
    const blocks = blocksOf(selKey);
    const hasText = blocks.some(b => b.type === 'text' && (b.value || '').trim());
    const photos = blocks.filter(b => b.type === 'img').length;
    if(currentMode === 'slide'){
      if(!hasText){
        warn.textContent = photos ? '只有照片不行哦 —— 写两句吧，短片里总得有你的文字' : '先写一句日记吧';
        warn.classList.add('show');
        return;
      }
      const sec = estimateSlideSec(blocks);
      if(sec > 120){
        warn.textContent = `内容太长（约 ${sec} 秒），最长支持 2 分钟，精简一点吧`;
        warn.classList.add('show');
        return;
      }
    }else if(!photos){
      warn.textContent = '「让照片动起来」至少要 1 张照片';
      warn.classList.add('show');
      return;
    }
    warn.textContent = '';
    warn.classList.remove('show');
    /* 要拿这一天的内容出片了，说明它是真要留下的 —— 顺手存成一篇。
       否则用户写完没点保存，出完片回日记本发现「怎么没有这篇」。 */
    if(!SAVED.has(selKey)) saveDiaryNow();
    switchView('create');
  }

  document.getElementById('btnCreate').onclick = enterCreate;
  document.getElementById('createBack').onclick = () => switchView('home');
  btnMake.onclick = makeWork;
  /* 生成分镜脚本：只在点了之后才调 LLM，重复点就是重新排一份 */
  document.getElementById('btnScript').onclick = () => ensureStoryboard(true);

  /* 分屏预览：加段落 / 撤销 */
  document.getElementById('addTextBlock').onclick = addTextBlock;
  document.getElementById('addPhotoBlock').onclick = () => {
    if(photoBusy) return;
    photoTarget = 'create';
    document.getElementById('photoInput').click();
  };
  /* AI 日记区：加段落 / 加照片 / 折叠 —— 加段落和加照片跟分屏预览是同一套动作 */
  document.getElementById('dAddText').onclick = addTextBlock;
  document.getElementById('dAddPhoto').onclick = () => {
    if(photoBusy) return;
    photoTarget = 'create';
    document.getElementById('photoInput').click();
  };
  document.getElementById('diaryToggle').onclick = () => setDiaryOpen(!diaryOpen);
  document.getElementById('undoBtn').onclick = doSlideUndo;
  document.addEventListener('keydown', e => {
    if(!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return;
    if(document.getElementById('view-create').classList.contains('hidden')) return;
    /* 正在输入框里打字时把撤销让给浏览器自己的 */
    const t = e.target;
    if(t && (t.isContentEditable || /^(INPUT|TEXTAREA)$/.test(t.tagName))) return;
    if(!slideUndo) return;
    e.preventDefault();
    doSlideUndo();
  });

  /* ============================================================
     真实 API 接入层（百炼：编剧 agent + 万相视频生成）
     ============================================================ */
  const API_BASE = (() => {
    if(location.protocol === 'file:') return 'http://127.0.0.1:8000';
    if(location.port === '8000') return '';            // 由后端托管，同源
    return 'http://127.0.0.1:8000';                    // 从预览面板打开，跨端口调后端
  })();
  let REAL_MODE = false;

  async function apiPost(path, body){
    const r = await fetch(API_BASE + path, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(body)
    });
    let data = null;
    try { data = await r.json(); } catch(e){ /* 非 JSON */ }
    if(!r.ok) throw new Error((data && (data.detail || data.error)) || ('HTTP ' + r.status));
    return data;
  }

  /* 启动时探测后端：health 只说明"有 Key"，check 才验证 Key 真能用 */
  async function checkAPI(){
    const pill = document.getElementById('apiPill');
    if(!pill) return;
    pill.className = 'api-pill';
    pill.innerHTML = '<i></i>检测中…';
    let h = null;
    try{
      h = await fetch(API_BASE + '/api/health', {cache:'no-store'}).then(r => r.json());
    }catch(e){
      REAL_MODE = false;
      pill.className = 'api-pill off';
      pill.innerHTML = '<i></i>演示模式 · 后端未启动';
      pill.title = '运行 backend/server.py 后刷新页面（点这里可重试）';
      return;
    }
    if(!h.ok || !h.key_ready){
      REAL_MODE = false;
      pill.className = 'api-pill off';
      pill.innerHTML = '<i></i>未配置百炼 Key';
      pill.title = '在 backend/.env 里填 DASHSCOPE_API_KEY（https://bailian.console.aliyun.com 获取）';
      return;
    }
    /* 真正验一次：分别探测「对话」和「视频」两路鉴权，避免假连接 */
    pill.innerHTML = '<i></i>正在验证 Key…';
    let c = null;
    try{
      c = await fetch(API_BASE + '/api/check', {cache:'no-store'}).then(r => r.json());
    }catch(e){ /* 探测本身异常就不阻塞，按可用处理 */ }
    const chatOK = !c || c.chat === 'ok';
    const videoOK = !c || c.video === 'auth-ok';
    if(chatOK && videoOK){
      REAL_MODE = true;
      pill.className = 'api-pill on';
      pill.innerHTML = '<i></i>已连接百炼 · 真实生成';
      pill.title = `编剧模型 ${h.llm_model} · 视频模型 ${h.t2v_model}`;
      /* 页面可能在后端启动之前就加载了：启动同步失败后 dataServerOK 永远是 false，
         生成接口不查它所以照样能用，但日记/作品永远不会推上服务端 —— 刷新即丢（V2-50）。
         用户点状态灯重试连接时，顺手把数据通道也恢复；启动那次不补（马上有正式同步）。 */
      if(!dataServerOK && bootSyncSettled) syncFromServer();
    }else{
      REAL_MODE = false;
      pill.className = 'api-pill off';
      pill.innerHTML = '<i></i>Key 无效或无视频权限';
      pill.title = [
        `对话：${c ? c.chat : '?'} · 视频：${c ? c.video : '?'}`,
        c && c.detail ? c.detail.slice(0, 260) : '',
        '多半是 .env 里的 DASHSCOPE_API_KEY 不是百炼 Key，或该 Key 没开通视频生成'
      ].filter(Boolean).join('\n');
    }
  }

  /* 把编剧 agent 的返回灌进分镜卡
     v1.4 起成片是一条视频：段落分两种 —— 漫画格（按风格+脚本生成）
     和实拍插页（日记里那张照片按它原来的位置插进来）。
     位置是后端按块序算好的，模型只负责写 desc/prompt/caption。 */
  function applyStoryboard(d){
    if(d.analysis){
      const note = document.getElementById('aiNoteBody');
      note.innerHTML =
        `<b>智能体分析：</b>${escHtml(d.analysis)} 心情「${escHtml(moodByDay[selKey] || '未标记')}」`
        + `→ 已选 <b>${escHtml(currentStyle)}</b> 风格分镜。`;
      note.dataset.src = 'analysis';      /* 真实分析优先，别被通用说明覆盖 */
    }
    if(Array.isArray(d.shots) && d.shots.length){
      SHOTS = d.shots.map(s => ({
        id: s.id || '',
        kind: s.kind === 'photo' ? 'photo' : 'comic',
        src: s.src || '',
        photoName: s.photoName || '',
        world: s.world || d.world || '',
        no: s.no || '', name: s.name || '', time: s.time || '',
        dur: s.dur || 5,
        desc: s.desc || '', caption: s.caption || '',
        prompt: s.prompt || '', why: s.why || '', video: ''
      }));
      renderShots();
    }
    if(d.why){
      const box = document.getElementById('whyBox');
      if(box) box.innerHTML = `<b>为什么是这几段</b>${escHtml(d.why)}`;
    }
  }

  /* 轮询万相任务，成功返回视频地址 */
  async function waitTask(taskId, onTick){
    for(let i = 0; i < 72; i++){                 // 最长约 6 分钟
      await new Promise(r => setTimeout(r, 5000));
      let r;
      try{
        r = await fetch(API_BASE + '/api/video/task/' + taskId).then(x => x.json());
      }catch(e){ continue; }
      if(!r) continue;
      if(r.status === 'SUCCEEDED' && r.video_url) return r.video_url;
      if(r.status === 'FAILED') throw new Error(r.error || '生成失败');
      if(onTick) onTick((i + 1) * 5);
    }
    throw new Error('等待超时（任务可能仍在队列中，可稍后重试）');
  }

  /* 提交万相任务并等到出片。
     有 image 走图生视频（照片段 / 接着上一格），没有走文生视频（这一格从文字起）。
     fidelity 由调用方给：照片段是 strict（只许照片里的东西微动），
     漫画段串接是 continue（允许故事往前走，但要同一个世界、同一个人）。 */
  async function submitAndWait(prompt, onTick, image, opts){
    const o = opts || {};
    const r = image
      ? await apiPost('/api/video/i2v', {
          prompt, image, seconds: 5, resolution: '720P',
          fidelity: o.fidelity || 'strict', negative_prompt: o.negative || ''
        })
      : await apiPost('/api/video/t2v', {prompt, seconds: 5, size: '720*1280'});
    if(!r.task_id) throw new Error('任务创建失败');
    return await waitTask(r.task_id, onTick);
  }

  document.getElementById('apiPill').onclick = checkAPI;
  checkAPI();

  /* 放在最后：此时所有 const/let 都已完成初始化，syncFromServer 里可以安全用 API_BASE。
     它会拉一次 /api/data；空库则把当前页面内容上迁；失败则保持纯本地。 */
  syncFromServer();
