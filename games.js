/* 汉语游戏乐园：用老师选的词（链接里的 ?w=词1,词2 或词汇篮）生成课堂游戏。
   ?g=flash|quest|tug|memory|mole 直接进入某个游戏；?t=队伍数（1–4）。
   题目全部由词表数据自动生成：图片、朗读音频、拼音、英文意思、例句、drill 选择题。 */
(function () {
  'use strict';
  var LIST = window.H1_LIST || [], WORDS = window.H1_WORDS || {}, AUD = window.H1_AUDIO || {}, IDX = {};
  LIST.forEach(function (r, i) { IDX[r[0]] = i; });
  var app = document.getElementById('app'), qs = new URLSearchParams(location.search);
  function sget(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function sset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function parseWords(s) { return String(s || '').split(/[,，、\s]+/).filter(function (w, i, a) { return IDX[w] != null && a.indexOf(w) === i; }); }

  var DEFAULT = ['爸爸', '妈妈', '猫', '狗', '苹果', '水', '茶', '米饭'];
  var words = parseWords(qs.get('w'));
  if (!words.length) words = sget('h1ref-cart', []).filter(function (w) { return IDX[w] != null; });
  if (!words.length) words = DEFAULT.slice();

  var TEAMS = [{ em: '🐼', name: '熊猫队', c: '#4a73c9' }, { em: '🐰', name: '兔子队', c: '#dd7896' }, { em: '🐥', name: '小鸡队', c: '#d9a12a' }, { em: '🐱', name: '小猫队', c: '#4f9d62' }];
  var S = { n: Math.max(1, Math.min(4, +qs.get('t') || sget('h1g-teams', 2))), score: [0, 0, 0, 0], turn: 0, sound: sget('h1g-sound', true), game: qs.get('g') || '' };

  /* ---------- 词语信息 ---------- */
  function py(w) { return (LIST[IDX[w]] || ['', ''])[1].split('/')[0]; }
  function img(w) { var d = WORDS[w]; return d && d.img && d.img.src; }
  function mean(w) { return String((LIST[IDX[w]] || [])[3] || '').split(/[;(]/)[0].replace(/^measure word for /, 'MW: ').trim(); }
  function zhMean(w) { var d = WORDS[w]; return d && d.zh ? d.zh[0] : ''; }
  function exFor(w) {
    var d = WORDS[w]; if (!d || !d.ex) return null;
    var ok = d.ex.filter(function (x) { return x.zh.split(' ').indexOf(w) >= 0; });
    return ok.length ? pick(ok) : null;
  }

  /* ---------- 声音：朗读（预生成 MP3，没有就用浏览器语音）+ 小音效 ---------- */
  var cur = null;
  function say(text) {
    if (!text) return;
    var id = AUD[String(text).replace(/——/g, '。').replace(/\s+/g, '')];
    try { if (cur) cur.pause(); } catch (e) {}
    if (id) { cur = new Audio('audio/' + id + '.mp3'); cur.play().catch(function () {}); return; }
    if (window.speechSynthesis) { var u = new SpeechSynthesisUtterance(String(text).replace(/\s+/g, '')); u.lang = 'zh-CN'; u.rate = 0.85; speechSynthesis.cancel(); speechSynthesis.speak(u); }
  }
  var actx = null;
  function sfx(kind) {
    if (!S.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var notes = { good: [523, 659, 784], bad: [262, 196], open: [523, 659, 784, 1047, 1319], pop: [880], win: [523, 659, 784, 659, 784, 1047], tick: [1200] }[kind] || [440];
      var step = kind === 'bad' ? 0.16 : kind === 'pop' || kind === 'tick' ? 0.06 : 0.09;
      notes.forEach(function (f, i) {
        var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + i * step;
        o.type = kind === 'bad' ? 'sawtooth' : 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(kind === 'bad' ? 0.06 : 0.13, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + step + 0.12);
        o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + step + 0.15);
      });
    } catch (e) {}
  }
  function confetti() {
    var cv = document.createElement('canvas'); cv.className = 'confetti'; cv.width = innerWidth; cv.height = innerHeight; document.body.appendChild(cv);
    var g = cv.getContext('2d'), cols = ['#6f9bea', '#f4a6bd', '#ffd66b', '#79c38a', '#ffffff'], P = [];
    for (var i = 0; i < 160; i++) P.push({ x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * 0.6, vx: (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 4, r: Math.random() * 6.28, s: 6 + Math.random() * 8, c: pick(cols) });
    var t0 = performance.now();
    (function step(t) {
      g.clearRect(0, 0, cv.width, cv.height);
      P.forEach(function (p) { p.x += p.vx; p.y += p.vy; p.r += 0.1; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore(); });
      if (t - t0 < 3500) requestAnimationFrame(step); else cv.remove();
    })(t0);
  }
  function toast(m) { var d = document.createElement('div'); d.className = 'toast'; d.textContent = m; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 2200); }

  /* ---------- 框架：顶栏、队伍分数 ---------- */
  var TITLES = { '': '汉语游戏乐园', flash: '闪卡 · Flashcards', quest: '闯关寻宝', tug: '拔河大赛', memory: '翻牌配对', mole: '听音打地鼠' };
  var timers = [];
  function later(fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; }
  function every(fn, ms) { var id = setInterval(fn, ms); timers.push(id); return id; }
  function clearTimers() { timers.forEach(function (id) { clearTimeout(id); clearInterval(id); }); timers = []; }
  function frame(body) {
    clearTimers(); closeModal();
    app.innerHTML = '<div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div>' +
      '<div class="bar">' + (S.game ? '<button class="ib" data-act="home" title="返回游戏首页">⌂</button>' : '') + '<h1>' + TITLES[S.game] + '</h1><div class="sp"></div><div class="teams" id="teams"></div>' +
      '<button class="ib" data-act="snd" title="音效">' + (S.sound ? '🔔' : '🔕') + '</button><button class="ib" data-act="fs" title="全屏">⛶</button></div>' +
      '<div class="stage" id="stage">' + body + '</div>';
    renderTeams();
    return document.getElementById('stage');
  }
  function renderTeams(bump) {
    var el = document.getElementById('teams'); if (!el) return;
    el.innerHTML = TEAMS.slice(0, S.n).map(function (t, i) {
      return '<div class="team' + (S.n > 1 && i === S.turn ? ' on' : '') + (bump === i ? ' bump' : '') + '" style="--tc:' + t.c + '"><span class="em">' + (S.n > 1 ? t.em : '⭐') + '</span>' + (S.n > 1 ? t.name : '全班') + ' <span class="st">★' + S.score[i] + '</span></div>';
    }).join('');
  }
  function addScore(i, n) { S.score[i] += n; renderTeams(i); }
  function nextTurn() { if (S.n > 1) { S.turn = (S.turn + 1) % S.n; renderTeams(); } }
  function teamName(i) { return S.n > 1 ? TEAMS[i].em + ' ' + TEAMS[i].name : '全班'; }
  function go(g) {
    S.game = g; var u = new URL(location.href);
    if (g) u.searchParams.set('g', g); else u.searchParams.delete('g');
    u.searchParams.set('w', words.join(',')); u.searchParams.set('t', S.n);
    history.replaceState(null, '', u); (GAMES[g] || hub)();
  }

  /* ---------- 题目生成 ---------- */
  function others(w, n, key) {
    var a = shuffle(words.filter(function (x) { return x !== w; })), b = shuffle(LIST.map(function (r) { return r[0]; }).filter(function (x) { return x !== w && words.indexOf(x) < 0 && x.length === w.length; }));
    var seen = {}, out = []; seen[key(w)] = 1;
    a.concat(b).some(function (x) { var k = key(x); if (k && !seen[k]) { seen[k] = 1; out.push(x); } return out.length >= n; });
    return out;
  }
  function choice(w, n, key) { var o = shuffle([w].concat(others(w, n - 1, key))); return { opts: o.map(key), a: o.indexOf(w) }; }
  var KINDS = ['img', 'listen', 'py', 'cloze', 'mean', 'drill'];
  function can(w, k) {
    var d = WORDS[w] || {};
    if (k === 'img') return !!img(w);
    if (k === 'listen') return !!AUD[w];
    if (k === 'cloze') return !!exFor(w);
    if (k === 'drill') return (d.drill || []).some(function (x) { return x.t === 'choice' && x.opts && x.opts.length >= 2; });
    return true;
  }
  function makeQ(w, k, n) {
    n = n || 4; var hz = function (x) { return x; }, c, q = { w: w, kind: k, cls: 'k' };
    if (k === 'img') { c = choice(w, n, hz); q.tag = '看图选词'; q.html = '<img src="' + esc(img(w)) + '" alt=""><div class="ask">这是什么？</div>'; }
    else if (k === 'listen') { c = choice(w, n, hz); q.tag = '听一听'; q.html = '<button class="say huge" data-say="' + esc(w) + '">🔊</button><div class="ask">听，是哪个词？</div>'; q.auto = w; }
    else if (k === 'py') { c = choice(w, n, py); q.tag = '读一读'; q.cls = 'p'; q.html = '<div class="word hz">' + esc(w) + '</div><div class="ask">怎么读？</div>'; }
    else if (k === 'mean') { c = choice(w, n, mean); q.tag = '猜意思'; q.cls = 'e'; q.html = '<div class="word hz">' + esc(w) + '</div><div class="ask">是什么意思？ What does it mean?</div>'; }
    else if (k === 'cloze') {
      var x = exFor(w); c = choice(w, n, hz); q.tag = '填一填'; q.after = x.zh;
      q.html = '<div class="sent">' + x.zh.split(' ').map(function (t) { return t === w ? '<u>　</u>' : esc(t); }).join('') + '</div><div class="ask" style="font-weight:400;color:var(--ink2)">' + esc(x.en) + '</div>';
    } else if (k === 'drill') {
      var ds = (WORDS[w].drill || []).filter(function (x) { return x.t === 'choice' && x.opts && x.opts.length >= 2; }), dq = pick(ds), o = shuffle(dq.opts.map(function (t, i) { return { t: t, ok: i === dq.a }; }));
      c = { opts: o.map(function (x) { return x.t; }), a: o.map(function (x) { return x.ok; }).indexOf(true) }; q.tag = '想一想'; q.why = dq.why;
      q.html = '<div class="sent">' + esc(dq.q).replace(/_{2,}|（\s*）/g, '<u>　</u>') + '</div>';
    }
    q.opts = c.opts; q.a = c.a; return q;
  }
  function qList(n, kinds, nOpt) {
    kinds = kinds || KINDS; var out = [], ws = shuffle(words), i = 0;
    while (out.length < n && i < n * 12) {
      var w = ws[i % ws.length], ks = shuffle(kinds.filter(function (k) { return can(w, k); }));
      if (ks.length) out.push(makeQ(w, ks[0], nOpt));
      i++; if (i % ws.length === 0) ws = shuffle(words);
    }
    return out;
  }
  function qHTML(q) {
    return '<div class="prompt">' + q.html + '</div><div class="opts">' + q.opts.map(function (o, i) { return '<button class="opt ' + q.cls + '" data-i="' + i + '">' + esc(o) + '</button>'; }).join('') + '</div>';
  }
  /* 选项点击：对 → onRight；错 → 选项变灰、onWrong */
  function bindQ(box, q, onRight, onWrong) {
    if (q.auto) later(function () { say(q.auto); }, 350);
    box.querySelectorAll('.opt').forEach(function (b) {
      b.addEventListener('click', function () {
        if (box.dataset.done) return;
        var i = +b.dataset.i;
        if (i === q.a) { box.dataset.done = 1; b.classList.add('right'); sfx('good'); say(q.after || q.w); onRight(); }
        else { b.classList.add('wrong'); sfx('bad'); onWrong && onWrong(); }
      });
    });
  }

  /* ---------- 弹窗 ---------- */
  function modal(html) { closeModal(); var m = document.createElement('div'); m.className = 'modal'; m.id = 'modal'; m.innerHTML = '<div class="mbox panel">' + html + '</div>'; document.body.appendChild(m); return m.firstChild; }
  function closeModal() { var m = document.getElementById('modal'); if (m) m.remove(); }

  /* ---------- 结果页 ---------- */
  function result(title, sub) {
    var rows = TEAMS.slice(0, S.n).map(function (t, i) { return { i: i, s: S.score[i] }; }).sort(function (a, b) { return b.s - a.s; });
    var st = frame('<div class="result panel"><div class="trophy">🏆</div><h2>' + esc(title) + '</h2>' + (sub ? '<p class="hint" style="font-size:2.6vmin">' + sub + '</p>' : '') +
      '<div class="rank">' + rows.map(function (r, k) { return '<div><span>' + ['🥇', '🥈', '🥉', '🎖️'][k] + ' ' + teamName(r.i) + '</span><span>★ ' + r.s + '</span></div>'; }).join('') + '</div>' +
      '<div style="display:flex;gap:2vmin;flex-wrap:wrap;justify-content:center"><button class="btn pink" data-act="again">再玩一次</button><button class="btn" data-act="home">换个游戏</button></div></div>');
    sfx('win'); confetti();
    return st;
  }

  /* ================= 首页 ================= */
  var CARDS = [
    ['flash', '🃏', '闪卡', '看图 / 看字 / 听音，翻面看答案。“认识”和“还不会”分开，不会的会再出现。', '全班 · 热身', '#e3ecfd', '#6f9bea', '#4a73c9'],
    ['quest', '🗺️', '闯关寻宝', '小恐龙沿着地图前进。答对一题就打开宝箱拿星星或小任务，解锁下一关；答错由下一队抢答。', '分队 · 闯关', '#fff3cf', '#ffd66b', '#b8860b'],
    ['tug', '🪢', '拔河大赛', '两队各一半屏幕，同时抢答。答对一题把绳子往自己这边拉一格，答错要等一下。', '两队 · 对战', '#fde4ec', '#f4a6bd', '#c45a7c'],
    ['memory', '🎴', '翻牌配对', '翻两张牌：汉字配图片（或拼音）。配对成功得星并朗读，没配上换下一队。', '分队 · 记忆', '#e2f4e5', '#79c38a', '#3f8a52'],
    ['mole', '🐹', '听音打地鼠', '听读音，打出写着这个词的地鼠。每队 30 秒，看谁打得多。', '分队 · 听力', '#f1e8ff', '#b79cf0', '#7a5cc4']
  ];
  function hub() {
    S.game = '';
    var st = frame('<div class="hub"><div class="side panel">' +
      '<h2>本课词语（' + words.length + '）</h2><div class="chips">' + words.map(function (w) { return '<span class="chip"><span class="hz">' + esc(w) + '</span><small>' + esc(py(w)) + '</small></span>'; }).join('') + '</div>' +
      '<input class="wordsIn" id="wordsIn" value="' + esc(words.join('，')) + '" title="用逗号隔开，回车更新">' +
      '<p class="hint">词语来自课件的词汇篮（链接里自带）。也可以在上面直接改，按回车更新。</p>' +
      '<h2>队伍</h2><div class="seg" id="seg">' + [1, 2, 3, 4].map(function (k) { return '<button data-n="' + k + '"' + (k === S.n ? ' class="on"' : '') + '>' + (k === 1 ? '全班' : k + ' 队') + '</button>'; }).join('') + '</div>' +
      '<button class="btn ghost sm" data-act="reset">分数清零</button>' +
      '<p class="hint">提示：按 ⛶ 全屏投影。分数在各个游戏之间累计。</p></div>' +
      '<div class="games">' + CARDS.map(function (c) { return '<button class="gcard" data-go="' + c[0] + '" style="--c1:' + c[5] + ';--c2:' + c[6] + ';--c3:' + c[7] + '"><div class="gi">' + c[1] + '</div><b>' + c[2] + '</b><span>' + c[3] + '</span><em>' + c[4] + '</em></button>'; }).join('') + '</div></div>');
    var inp = document.getElementById('wordsIn');
    inp.addEventListener('keydown', function (e) { if (e.key !== 'Enter') return; var ws = parseWords(inp.value); if (!ws.length) return toast('没有找到 HSK1 词语'); words = ws; go(''); });
    st.querySelector('#seg').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; S.n = +b.dataset.n; S.turn = 0; sset('h1g-teams', S.n); go(''); });
  }

  /* ================= 闪卡 ================= */
  function flash() {
    var F = { deck: shuffle(words), i: 0, mode: sget('h1g-fmode', 'img'), st: {}, flip: false };
    function front(w) {
      if (F.mode === 'audio') return '<span class="q">听一听</span><button class="say huge" data-say="' + esc(w) + '">🔊</button>';
      if (F.mode === 'img' && img(w)) return '<img src="' + esc(img(w)) + '" alt="">';
      return '<span class="q">读一读</span><div class="big hz">' + esc(w) + '</div>';
    }
    function draw() {
      var w = F.deck[F.i];
      var st = frame('<div class="seg" style="width:min(70vmin,90%);align-self:center;margin-bottom:2vmin">' + [['img', '看图说词'], ['hz', '看字读音'], ['audio', '听音认字']].map(function (m) { return '<button data-m="' + m[0] + '"' + (F.mode === m[0] ? ' class="on"' : '') + '>' + m[1] + '</button>'; }).join('') + '</div>' +
        '<div class="fc-wrap"><button class="ib" data-nav="-1">◀</button><div class="fc' + (F.flip ? ' flip' : '') + '" id="card"><div class="fc-in"><div class="fc-f">' + front(w) + '</div>' +
        '<div class="fc-f back"><div class="mid hz">' + esc(w) + '</div><div class="py pyt">' + esc(py(w)) + '</div><div class="mean">' + esc(zhMean(w)) + '<br>' + esc(mean(w)) + '</div><button class="say" data-say="' + esc(w) + '">🔊</button></div></div></div><button class="ib" data-nav="1">▶</button></div>' +
        '<div class="fc-tools"><button class="btn pink" data-k="no">还不会 ↻</button><button class="btn ghost" data-act="flip">翻面</button><button class="btn green" data-k="ok">认识了 ✓</button></div>' +
        '<div class="dots">' + F.deck.map(function (x, k) { return '<i class="' + (F.st[x] || '') + (k === F.i ? ' cur' : '') + '"></i>'; }).join('') + '</div>');
      if (F.mode === 'audio' && !F.flip) later(function () { say(w); }, 300);
      st.querySelector('.seg').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; F.mode = b.dataset.m; sset('h1g-fmode', F.mode); F.flip = false; draw(); });
      document.getElementById('card').addEventListener('click', function (e) { if (e.target.closest('[data-say]')) return; doFlip(); });
      st.querySelectorAll('[data-nav]').forEach(function (b) { b.addEventListener('click', function () { move(+b.dataset.nav); }); });
      st.querySelectorAll('[data-k]').forEach(function (b) { b.addEventListener('click', function () { mark(b.dataset.k); }); });
    }
    function doFlip() { F.flip = !F.flip; document.getElementById('card').classList.toggle('flip', F.flip); if (F.flip) say(F.deck[F.i]); }
    function move(d) { F.i = (F.i + d + F.deck.length) % F.deck.length; F.flip = false; draw(); }
    function mark(k) {
      var w = F.deck[F.i]; F.st[w] = k;
      if (k === 'ok') sfx('good'); else { sfx('pop'); if (F.deck.lastIndexOf(w) === F.i) F.deck.push(w); }
      var left = words.filter(function (x) { return F.st[x] !== 'ok'; });
      if (!left.length) { addScore(S.turn, words.length); return result('全部认识啦！', '一共 ' + words.length + ' 个词，再接再厉！'); }
      if (F.i < F.deck.length - 1) F.i++; else { F.deck = shuffle(left); F.i = 0; }
      F.flip = false; draw();
    }
    flash.key = function (e) { if (e.key === ' ') { e.preventDefault(); doFlip(); } else if (e.key === 'ArrowRight') move(1); else if (e.key === 'ArrowLeft') move(-1); };
    draw();
  }

  /* ================= 闯关寻宝 ================= */
  var CHEST = '<svg viewBox="0 0 200 170"><g class="glow"><circle cx="100" cy="70" r="70" fill="#fff6c9"/><g stroke="#ffd66b" stroke-width="6" stroke-linecap="round"><path d="M100 0v18M30 28l14 12M170 28l-14 12M6 80h18M176 80h18"/></g></g>' +
    '<rect x="28" y="78" width="144" height="80" rx="14" fill="#c98b5b" stroke="#7a4a2a" stroke-width="5"/><rect x="28" y="100" width="144" height="12" fill="#f4c75a"/><rect x="88" y="92" width="24" height="30" rx="5" fill="#ffd66b" stroke="#7a4a2a" stroke-width="4"/>' +
    '<g class="lid"><path d="M28 80 Q28 34 100 34 Q172 34 172 80 Z" fill="#dd9e6b" stroke="#7a4a2a" stroke-width="5"/><rect x="28" y="70" width="144" height="12" fill="#f4c75a" stroke="#7a4a2a" stroke-width="4"/><circle cx="62" cy="52" r="5" fill="#fff" opacity=".6"/></g></svg>';
  var TASKS = [['🎤', '全班一起大声读三遍：'], ['💬', '请用这个词说一句话：'], ['🙋', '请一位同学当小老师，带大家读：'], ['🤸', '用动作把这个词表演出来：']];
  function rollReward(w) {
    var r = Math.random();
    if (r < 0.42) return { n: 1, big: '⭐', txt: '得到 1 颗星' };
    if (r < 0.72) return { n: 2, big: '⭐⭐', txt: '得到 2 颗星' };
    if (r < 0.84) return { n: 3, big: '🌟🌟🌟', txt: '超级宝箱：3 颗星！' };
    var t = pick(TASKS); return { n: 2, big: t[0], txt: '小任务（完成得 2 颗星）', sub: t[1] + '「' + w + '」' };
  }
  function quest() {
    var N = Math.max(6, Math.min(10, words.length * 2)), Q = qList(N, null, 4), at = 0;
    N = Q.length;
    var P = []; for (var i = 0; i <= N; i++) { var u = i / N; P.push([7 + u * 84, 52 + Math.sin(u * Math.PI * 2.4 + 0.4) * 30]); }
    function draw() {
      var path = 'M' + P.map(function (p) { return p[0] + ' ' + p[1]; }).join(' L');
      var st = frame('<div class="map" id="map"><svg class="path" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="' + path + '" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" style="stroke-width:3vmin"/><path d="' + path + '" fill="none" stroke="#c6d3f0" stroke-dasharray="1 2.2" stroke-linecap="round" vector-effect="non-scaling-stroke" style="stroke-width:1vmin"/></svg>' +
        P.map(function (p, k) {
          if (k === N) return '<div class="stn goal" style="left:' + p[0] + '%;top:' + p[1] + '%">🏰</div>';
          return '<button class="stn ' + (k < at ? 'done' : k === at ? 'cur' : 'lock') + '" data-s="' + k + '" style="left:' + p[0] + '%;top:' + p[1] + '%">' + (k < at ? '★' : k + 1) + '</button>';
        }).join('') +
        '<div class="hero" id="hero" style="left:' + P[at][0] + '%;top:' + P[at][1] + '%"><img src="img/stickers/dino.png" alt=""></div>' +
        '<div class="turn">' + (S.n > 1 ? '轮到：' + teamName(S.turn) : '第 ' + (at + 1) + ' / ' + N + ' 关') + ' · 点闪光的关卡</div></div>');
      st.querySelectorAll('.stn.cur').forEach(function (b) { b.addEventListener('click', open); });
    }
    function open() {
      var q = Q[at], box = modal('<div class="mtag">第 ' + (at + 1) + ' 关 · ' + q.tag + (S.n > 1 ? ' · ' + teamName(S.turn) : '') + '</div>' + qHTML(q) + '<div class="msg" id="msg"></div>');
      bindQ(box, q, function () {
        var who = S.turn;
        later(function () { chest(q, who); }, 900);
      }, function () {
        var m = box.querySelector('#msg');
        if (S.n > 1) { nextTurn(); m.className = 'msg bad'; m.textContent = '答错啦！轮到 ' + teamName(S.turn) + ' 抢答'; box.querySelector('.mtag').textContent = '第 ' + (at + 1) + ' 关 · ' + q.tag + ' · ' + teamName(S.turn); }
        else { m.className = 'msg bad'; m.textContent = '再想想！'; }
      });
    }
    function chest(q, who) {
      var rw = rollReward(q.w), box = modal('<div class="mtag">' + teamName(who) + ' 答对了！点宝箱打开</div><div class="chest" id="chest">' + CHEST + '</div><div id="rw" style="min-height:18vmin"></div>');
      var c = box.querySelector('#chest'), opened = false;
      c.classList.add('shake');
      c.addEventListener('click', function () {
        if (opened) return; opened = true; c.classList.remove('shake'); c.classList.add('open'); sfx('open');
        box.querySelector('#rw').innerHTML = '<div class="reward"><div class="rbig">' + rw.big + '</div><div class="rtxt">' + rw.txt + '</div>' + (rw.sub ? '<div class="rsub">' + esc(rw.sub) + '</div>' : '') + '</div><div style="text-align:center;margin-top:2vmin"><button class="btn yellow" id="goOn">' + (at + 1 >= N ? '去城堡 🏰' : '继续前进 ▶') + '</button></div>';
        addScore(who, rw.n);
        box.querySelector('#goOn').addEventListener('click', function () {
          closeModal(); at++; nextTurn(); draw();
          if (at >= N) later(function () { result('闯关成功！', '找到了全部 ' + N + ' 个宝箱'); }, 1000);
        });
      });
    }
    draw();
  }

  /* ================= 拔河 ================= */
  function tug() {
    var WIN = 5, pos = 0, T = [0, 1], seq = [qList(30, ['img', 'py', 'mean', 'cloze', 'drill'], 3), qList(30, ['img', 'py', 'mean', 'cloze', 'drill'], 3)], qi = [0, 0], got = [0, 0], over = false;
    var st = frame('<div class="tug"><div class="rope panel"><div class="zone l"></div><div class="zone r"></div><div class="line"></div><div class="grp" id="grp"><div class="cord"></div><div class="knot"></div><div class="pl l">' + TEAMS[0].em + '</div><div class="pl r">' + TEAMS[1].em + '</div></div></div>' +
      '<div class="sides">' + T.map(function (t) { return '<div class="side panel" id="side' + t + '" style="--tc:' + TEAMS[t].c + '"></div>'; }).join('') + '</div></div>');
    if (S.n < 2) { S.n = 2; renderTeams(); }
    function side(t) {
      var el = document.getElementById('side' + t), q = seq[t][qi[t] % seq[t].length]; qi[t]++;
      delete el.dataset.done;
      el.innerHTML = '<h3><span>' + TEAMS[t].em + ' ' + TEAMS[t].name + '</span><span>✔ ' + got[t] + '</span></h3>' + qHTML(q).replace(/<div class="ask">[^<]*<\/div>/, '');
      q.auto = null;
      bindQ(el, q, function () {
        if (over) return; got[t]++; pos += t === 0 ? -1 : 1;
        document.getElementById('grp').style.transform = 'translateX(' + (pos * 8) + '%)';
        if (Math.abs(pos) >= WIN) { over = true; addScore(t, 3); later(function () { result(TEAMS[t].em + ' ' + TEAMS[t].name + ' 赢了！', '答对 ' + got[0] + ' : ' + got[1] + '，获胜队 +3 ★'); }, 900); return; }
        later(function () { side(t); }, 500);
      }, function () { el.classList.add('cool'); later(function () { el.classList.remove('cool'); }, 1500); });
    }
    side(0); side(1);
  }

  /* ================= 翻牌配对 ================= */
  function memory() {
    var ws = shuffle(words).slice(0, 8);
    if (ws.length < 3) ws = ws.concat(others(ws[0], 3 - ws.length, function (x) { return x; }));
    var cards = shuffle([].concat.apply([], ws.map(function (w) { return [{ w: w, f: 'hz' }, { w: w, f: img(w) ? 'img' : 'py' }]; })));
    var open = [], busy = false, left = ws.length, n = cards.length;
    var st = frame('<div class="mem" id="mem">' + cards.map(function (c, i) {
      var fr = c.f === 'img' ? '<img src="' + esc(img(c.w)) + '" alt="">' : c.f === 'py' ? '<span class="pyt">' + esc(py(c.w)) + '</span>' : '<span class="hz">' + esc(c.w) + '</span>';
      return '<div class="mc" data-i="' + i + '"><div class="in"><div class="fa cv">' + (i % 2 ? '✿' : '★') + '</div><div class="fa fr">' + fr + '</div></div></div>';
    }).join('') + '</div><p class="hint" style="text-align:center;font-size:2.4vmin;margin-top:1.4vmin" id="mhint">' + (S.n > 1 ? '轮到：' + teamName(S.turn) + ' · ' : '') + '翻两张牌：汉字 ↔ 图片 / 拼音</p>');
    var mem = st.querySelector('#mem');
    function size() {
      /* 试每种列数，选卡片最大的排法 */
      var W = mem.clientWidth, H = mem.clientHeight, g = Math.min(W, H) * 0.025, cw = 0, cols = 2;
      for (var c = 2; c <= n; c++) { var r = Math.ceil(n / c), x = Math.min((W - g * (c - 1)) / c, ((H - g * (r - 1)) / r) * 1.3); if (x > cw + 0.5) { cw = x; cols = c; } }
      mem.style.gap = g + 'px'; mem.style.gridTemplateColumns = 'repeat(' + cols + ',' + cw + 'px)'; mem.style.gridAutoRows = (cw / 1.3) + 'px';
    }
    size(); window.onresize = size;
    function hint() { document.getElementById('mhint').textContent = (S.n > 1 ? '轮到：' + teamName(S.turn) + ' · ' : '') + '还剩 ' + left + ' 对'; }
    mem.addEventListener('click', function (e) {
      var el = e.target.closest('.mc'); if (!el || busy || el.classList.contains('up') || el.classList.contains('got')) return;
      el.classList.add('up'); sfx('pop'); open.push(el);
      if (open.length < 2) return;
      var a = cards[+open[0].dataset.i], b = cards[+open[1].dataset.i];
      if (a.w === b.w) {
        var who = S.turn; open.forEach(function (x) { x.classList.remove('up'); x.classList.add('got'); x.style.setProperty('--tc', TEAMS[who].c); });
        open = []; left--; sfx('good'); say(a.w); addScore(who, 1); hint();
        if (!left) later(function () { result('全部配对成功！'); }, 1300);
      } else {
        busy = true; later(function () { open.forEach(function (x) { x.classList.remove('up'); }); open = []; busy = false; nextTurn(); hint(); }, 1200);
      }
    });
  }

  /* ================= 听音打地鼠 ================= */
  function mole() {
    var SEC = 30, pool = words.length >= 3 ? words : words.concat(others(words[0], 3, function (x) { return x; }));
    function intro() {
      frame('<div class="result panel"><div class="trophy">🐹</div><h2>' + teamName(S.turn) + ' 准备！</h2><p class="hint" style="font-size:2.6vmin">听读音，打出写着这个词的地鼠。' + SEC + ' 秒，打对一只得 1 颗星。</p><button class="btn yellow" id="start">开始 ▶</button></div>');
      document.getElementById('start').addEventListener('click', play);
    }
    function play() {
      var who = S.turn, hits = 0, target = null, tleft = SEC, showPy = false;
      var st = frame('<div class="mole-top"><button class="say" id="again">🔊</button><span class="big" id="tgt">听一听</span><div class="timer"><i id="bar" style="width:100%"></i></div><span class="big">' + (S.n > 1 ? TEAMS[who].em + ' ' : '') + '<span id="hits">0</span> 只</span><button class="btn ghost sm" id="pyb">显示拼音</button></div>' +
        '<div class="field">' + Array.apply(null, Array(9)).map(function (x, i) { return '<div class="hole"><button class="mole" data-h="' + i + '"><span class="eyes"><i></i><i></i></span><span class="hz"></span></button></div>'; }).join('') + '</div>');
      var moles = st.querySelectorAll('.mole');
      function newTarget() { var t; do { t = pick(pool); } while (t === target && pool.length > 1); target = t; say(t); st.querySelector('#tgt').textContent = showPy ? py(t) : '听一听'; }
      st.querySelector('#again').addEventListener('click', function () { say(target); });
      st.querySelector('#pyb').addEventListener('click', function () { showPy = !showPy; st.querySelector('#tgt').textContent = showPy ? py(target) : '听一听'; });
      moles.forEach(function (m) {
        m.addEventListener('click', function () {
          if (!m.classList.contains('up') || m.dataset.hit) return;
          if (m.dataset.w === target) { m.dataset.hit = 1; m.classList.add('hit'); sfx('good'); hits++; addScore(who, 1); st.querySelector('#hits').textContent = hits; later(function () { m.classList.remove('up'); }, 350); later(newTarget, 700); }
          else { m.classList.add('miss'); sfx('bad'); later(function () { m.classList.remove('miss'); }, 400); }
        });
      });
      function pop() {
        var free = [].filter.call(moles, function (m) { return !m.classList.contains('up'); }); if (!free.length) return;
        var up = [].filter.call(moles, function (x) { return x.classList.contains('up'); }).map(function (x) { return x.dataset.w; }), rest = pool.filter(function (x) { return up.indexOf(x) < 0 && x !== target; });
        var m = pick(free), w = up.indexOf(target) < 0 && Math.random() < 0.5 ? target : rest.length ? pick(rest) : pick(pool);
        m.dataset.w = w; delete m.dataset.hit; m.classList.remove('hit', 'miss'); m.querySelector('.hz').textContent = w; m.classList.add('up');
        later(function () { m.classList.remove('up'); }, 1500 + Math.random() * 600);
      }
      later(newTarget, 400); every(pop, 800);
      every(function () {
        tleft--; st.querySelector('#bar').style.width = (tleft / SEC * 100) + '%'; if (tleft <= 5 && tleft > 0) sfx('tick');
        if (tleft <= 0) { clearTimers(); end(who, hits); }
      }, 1000);
    }
    function end(who, hits) {
      var last = S.n === 1 || who === S.n - 1;
      if (last) return result('时间到！', (S.n > 1 ? teamName(who) + ' 打中 ' : '打中 ') + hits + ' 只');
      sfx('win');
      frame('<div class="result panel"><div class="trophy">⏰</div><h2>' + teamName(who) + ' 打中 ' + hits + ' 只！</h2><button class="btn yellow" id="nx">下一队：' + teamName(who + 1) + ' ▶</button></div>');
      document.getElementById('nx').addEventListener('click', function () { nextTurn(); intro(); });
    }
    if (S.n > 1) S.turn = 0;
    intro();
  }

  var GAMES = { flash: flash, quest: quest, tug: tug, memory: memory, mole: mole };

  /* ---------- 全局事件 ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act],[data-go],[data-say]'); if (!t) return;
    if (t.dataset.say != null) { say(t.dataset.say); return; }
    if (t.dataset.go) return go(t.dataset.go);
    var a = t.dataset.act;
    if (a === 'home') { window.onresize = null; flash.key = null; go(''); }
    else if (a === 'again') go(S.game);
    else if (a === 'snd') { S.sound = !S.sound; sset('h1g-sound', S.sound); t.textContent = S.sound ? '🔔' : '🔕'; }
    else if (a === 'fs') { if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen(); }
    else if (a === 'reset') { S.score = [0, 0, 0, 0]; S.turn = 0; renderTeams(); toast('分数已清零'); }
    else if (a === 'flip') { var c = document.getElementById('card'); if (c) c.click(); }
  });
  document.addEventListener('keydown', function (e) { if (S.game === 'flash' && flash.key && !document.getElementById('modal')) flash.key(e); if (e.key === 'Escape') closeModal(); });
  go(GAMES[S.game] ? S.game : '');
})();
