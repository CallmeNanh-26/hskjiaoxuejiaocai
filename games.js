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

  /* 队伍形象：img/animals/（从老师自己的 Gemini 十二生肖图里抠出来的） */
  var TEAMS = [{ em: '🐯', pic: 'tiger', name: '老虎队', c: '#5b7fc4', tb: '#cfe0f7' }, { em: '🐱', pic: 'cat', name: '小猫队', c: '#d9778f', tb: '#fbe3a5' }, { em: '🐥', pic: 'rooster', name: '小鸡队', c: '#d9a12a', tb: '#fbd3dc' }, { em: '🐶', pic: 'dog', name: '小狗队', c: '#6fa257', tb: '#d6ecc4' }];
  var S = { n: Math.max(1, Math.min(4, +qs.get('t') || sget('h1g-teams', 2))), score: [0, 0, 0, 0], dbl: [], shield: [], turn: 0, sound: sget('h1g-sound', true), game: qs.get('g') || '' };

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
      '<div class="bar">' + (S.game ? '<button class="ib pic" data-act="home" title="返回游戏首页"><img src="img/ui/btn-home.png" alt="首页"></button>' : '') + '<h1' + (S.game ? '' : ' class="home"') + '>' + TITLES[S.game] + '</h1><div class="sp"></div><div class="teams" id="teams"></div>' +
      '<button class="ib pic' + (S.sound ? '' : ' off') + '" data-act="snd" title="音效开 / 关"><img src="img/ui/btn-bell.png" alt="音效"></button><button class="ib pic" data-act="fs" title="全屏"><img src="img/ui/btn-full.png" alt="全屏"></button></div>' +
      '<div class="stage" id="stage">' + body + '</div>';
    renderTeams();
    return document.getElementById('stage');
  }
  function renderTeams(bump) {
    var el = document.getElementById('teams'); if (!el) return;
    el.className = 'teams' + (S.n >= 3 ? ' many' : '');
    el.innerHTML = TEAMS.slice(0, S.n).map(function (t, i) {
      return '<div class="team' + (S.n > 1 && i === S.turn ? ' on' : '') + (bump === i ? ' bump' : '') + '" style="--tc:' + t.c + ';--tb:' + t.tb + '"><span class="em' + (S.n > 1 ? '' : ' star') + '">' + (S.n > 1 ? '<img src="img/animals/' + t.pic + '.png" alt="">' : '⭐') + '</span>' + (S.n > 1 ? t.name : '全班') + ' <span class="st">★' + S.score[i] + '</span>' + (S.dbl[i] ? '<span class="badge" title="双倍卡：下次星星翻倍">×2</span>' : '') + (S.shield[i] ? '<span class="badge" title="保护卡：挡住一次偷星 / 减星">🛡</span>' : '') + '</div>';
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
  /* AVOID：拔河时另一队的答案和选项，不放进这一队的选项里 */
  var AVOID = null;
  function others(w, n, key) {
    var a = shuffle(words.filter(function (x) { return x !== w; })), b = shuffle(LIST.map(function (r) { return r[0]; }).filter(function (x) { return x !== w && words.indexOf(x) < 0 && x.length === w.length; }));
    var seen = {}, out = []; seen[key(w)] = 1;
    (AVOID || []).forEach(function (x) { var k = key(x); if (k) seen[k] = 1; });
    a.concat(b).some(function (x) { var k = key(x); if (k && !seen[k]) { seen[k] = 1; out.push(x); } return out.length >= n; });
    return out;
  }
  function choice(w, n, key) { var o = shuffle([w].concat(others(w, n - 1, key))); return { opts: o.map(key), a: o.indexOf(w), ow: o }; }
  /* 题型和难度：1 看图/听词 → 2 拼音/意思/听录音选 → 3 填空/想一想 */
  var KINDS = ['img', 'listen', 'py', 'mean', 'dlisten', 'cloze', 'drill'];
  var TIER = { img: 1, listen: 1, py: 2, mean: 2, dlisten: 2, cloze: 3, drill: 3 };
  var PYRE = /^[a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü\s'’·-]+$/;
  function drills(w) {
    return ((WORDS[w] || {}).drill || []).map(function (x, i) { return { d: x, i: i }; })
      .filter(function (o) { return o.d.t === 'choice' && o.d.opts && o.d.opts.length >= 2 && o.d.opts[o.d.a] != null; });
  }
  function isListen(d) { return !!d.say || /听录音|听一听/.test(d.q); }
  function can(w, k) {
    if (k === 'img') return !!img(w);
    if (k === 'listen') return !!AUD[w];
    if (k === 'cloze') return !!exFor(w);
    return true;
  }
  function makeQ(w, k, n, di) {
    n = n || 4; var hz = function (x) { return x; }, c, q = { w: w, kind: k, cls: 'k', tier: TIER[k] };
    if (k === 'img') { c = choice(w, n, hz); q.tag = '看图选词'; q.html = '<img src="' + esc(img(w)) + '" alt=""><div class="ask">这是什么？</div>'; }
    else if (k === 'listen') { c = choice(w, n, hz); q.tag = '听一听'; q.auto = w; q.listen = w; q.html = '<button class="say huge" data-say="' + esc(w) + '" title="再听一遍">🔊</button><div class="ask">听，是哪个词？</div>'; }
    else if (k === 'py') { c = choice(w, n, py); q.tag = '读一读'; q.cls = 'p'; q.html = '<div class="word hz">' + esc(w) + '</div><div class="ask">怎么读？</div>'; }
    else if (k === 'mean') { c = choice(w, n, mean); q.tag = '猜意思'; q.cls = 'e'; q.html = '<div class="word hz">' + esc(w) + '</div><div class="ask">是什么意思？ What does it mean?</div>'; }
    else if (k === 'cloze') {
      var x = exFor(w); c = choice(w, n, hz); q.tag = '填一填'; q.after = x.zh;
      q.html = '<div class="sent">' + x.zh.split(' ').map(function (t) { return t === w ? '<u>　</u>' : esc(t); }).join('') + '</div><div class="ask" style="font-weight:400;color:var(--ink2)">' + esc(x.en) + '</div>';
    } else {
      var all = drills(w), hit = all.filter(function (o) { return o.i === di; })[0] || pick(all), dq = hit.d;
      var av = AVOID || [], right = dq.opts[dq.a];
      /* 先用不在 AVOID 里的错误选项（拔河时另一队屏幕上没有的） */
      var wrong = shuffle(dq.opts.filter(function (t, i) { return i !== dq.a; })).sort(function (x, y) { return (av.indexOf(x) >= 0) - (av.indexOf(y) >= 0); }).slice(0, Math.max(1, n - 1));
      var o = shuffle([right].concat(wrong));
      c = { opts: o, a: o.indexOf(right), ow: o }; q.why = dq.why;
      if (o.every(function (t) { return PYRE.test(t); })) q.cls = 'p';
      var sent = '<div class="sent">' + esc(dq.q).replace(/_{2,}|（\s*）/g, '<u>　</u>') + '</div>';
      if (k === 'dlisten') {
        var txt = dq.say || w; q.tag = '听一听'; q.auto = txt; q.listen = txt; q.after = txt;
        q.html = '<button class="say huge" data-say="' + esc(txt) + '" title="再听一遍">🔊</button>' + sent + '<div class="ask small">听不清？点 🔊 再听一遍</div>';
      } else { q.tag = '想一想'; q.html = sent; }
    }
    q.opts = c.opts; q.a = c.a; q.ow = c.ow || []; return q;
  }
  /* 题目“规格”：同一个词的同一种题型、同一道 drill 只出一次 */
  function specs(kinds) {
    var out = [], seen = {};
    function add(o) { if (seen[o.sig]) return; seen[o.sig] = 1; o.tier = TIER[o.k]; out.push(o); }
    /* 同一个答案只考一次：“看字选拼音”和“听录音选拼音”、“听一听”和“听录音选汉字”随机留一个 */
    words.forEach(function (w) {
      shuffle(kinds).forEach(function (k) {
        if (k === 'drill' || k === 'dlisten') {
          drills(w).forEach(function (o) {
            var lis = isListen(o.d); if ((k === 'dlisten') !== lis) return;
            /* “听录音，选汉字”和“听一听”其实是同一道题 */
            var ans = o.d.opts[o.d.a], sig = lis && ans === w ? w + '|listen' : lis && ans === py(w) ? w + '|py' : w + '|d' + o.i;
            add({ w: w, k: k, di: o.i, sig: sig });
          });
        } else if (can(w, k)) add({ w: w, k: k, sig: w + '|' + k });
      });
    });
    return out;
  }
  /* 尽量不让同一个词连着出现 */
  function spread(list, key) {
    var rest = shuffle(list), out = [];
    while (rest.length) {
      var last = out.length ? key(out[out.length - 1]) : null, j = 0;
      while (j < rest.length && key(rest[j]) === last) j++;
      out.push(rest.splice(j < rest.length ? j : 0, 1)[0]);
    }
    return out;
  }
  /* 按难度分配名额：每个难度都有题，数量按比例 */
  function quota(groups, n) {
    var ts = Object.keys(groups).sort(), total = 0, q = {}, used = 0;
    ts.forEach(function (t) { total += groups[t].length; });
    n = Math.min(n, total);
    ts.forEach(function (t) { q[t] = Math.min(groups[t].length, Math.max(1, Math.floor(n * groups[t].length / total))); used += q[t]; });
    while (used > n) { var big = ts.filter(function (t) { return q[t] > 1; }).sort(function (a, b) { return q[b] - q[a]; })[0]; if (!big) break; q[big]--; used--; }
    while (used < n) { var room = ts.filter(function (t) { return q[t] < groups[t].length; }).sort(function (a, b) { return (groups[b].length - q[b]) - (groups[a].length - q[a]); })[0]; if (!room) break; q[room]++; used++; }
    return ts.map(function (t) { return { t: +t, list: groups[t], n: q[t] }; });
  }
  /* 在一个难度里挑 n 个：先轮着照顾不同的词 */
  function takeSpread(list, n, wOf) {
    var byW = {}, out = [];
    shuffle(list).forEach(function (o) { var w = wOf(o); (byW[w] = byW[w] || []).push(o); });
    var ws = shuffle(Object.keys(byW));
    while (out.length < n) { var before = out.length; ws.forEach(function (w) { if (out.length < n && byW[w].length) out.push(byW[w].shift()); }); if (out.length === before) break; }
    return out;
  }
  /* 不重复、从易到难的题目列表 */
  function qList(n, kinds, nOpt) {
    var G = {}; specs(kinds || KINDS).forEach(function (o) { (G[o.tier] = G[o.tier] || []).push(o); });
    var out = [];
    quota(G, n).forEach(function (p) { out = out.concat(spread(takeSpread(p.list, p.n, function (o) { return o.w; }), function (o) { return o.w; })); });
    return out.map(function (o) { return makeQ(o.w, o.k, nOpt, o.di); });
  }
  /* 拔河：两边每一题题型、难度相同，词不同 */
  function qPairs(n, kinds, nOpt) {
    var G = {};
    specs(kinds).forEach(function (o) { var key = o.tier + '|' + o.k; (G[key] = G[key] || []).push(o); });
    var P = {};
    Object.keys(G).forEach(function (key) {
      var rest = shuffle(G[key]);
      while (rest.length >= 2) {
        var a = rest.shift(), j = 0;
        while (j < rest.length && rest[j].w === a.w) j++;
        if (j >= rest.length) continue; /* 只剩同一个词的题，不配对 */
        var b = rest.splice(j, 1)[0], t = a.tier;
        (P[t] = P[t] || []).push(Math.random() < 0.5 ? [a, b] : [b, a]);
      }
    });
    var out = [];
    quota(P, n).forEach(function (p) { out = out.concat(spread(takeSpread(p.list, p.n, function (x) { return x[0].k; }), function (x) { return x[0].k; })); });
    /* 同一边尽量不连着考同一个词：必要时把这一对左右交换 */
    for (var i = 1; i < out.length; i++) if (out[i][0].w === out[i - 1][0].w || out[i][1].w === out[i - 1][1].w) out[i] = [out[i][1], out[i][0]];
    /* 两队的选项尽量不重复：不然一队能从另一队屏幕上看出答案 */
    function clash(x, y) { return x.opts.filter(function (t) { return y.opts.indexOf(t) >= 0; }).length; }
    return out.map(function (pr) {
      var a = pr[0], b = pr[1], best = null;
      for (var tr = 0; tr < 8; tr++) {
        AVOID = [b.w]; var qa = makeQ(a.w, a.k, nOpt, a.di);
        AVOID = [a.w].concat(qa.ow); var qb = makeQ(b.w, b.k, nOpt, b.di);
        var c = clash(qa, qb);
        if (!best || c < best.c) best = { c: c, p: [qa, qb] };
        if (!c) break;
      }
      AVOID = null; return best.p;
    });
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
    var st = frame('<div class="result panel"><div class="trophy"><img src="img/ui/trophy.png" alt=""></div><h2>' + esc(title) + '</h2>' + (sub ? '<p class="hint" style="font-size:2.6vmin">' + sub + '</p>' : '') +
      '<div class="rank">' + rows.map(function (r, k) { return '<div><span>' + ['🥇', '🥈', '🥉', '🎖️'][k] + ' ' + teamName(r.i) + '</span><span>★ ' + r.s + '</span></div>'; }).join('') + '</div>' +
      '<div style="display:flex;gap:2vmin;flex-wrap:wrap;justify-content:center"><button class="btn pink" data-act="again">再玩一次</button><button class="btn" data-act="home">换个游戏</button></div></div>');
    sfx('win'); confetti();
    return st;
  }

  /* ================= 首页 ================= */
  /* 首页卡片：[id, 图标, 名字, 说明（鼠标悬停显示）, 小标签, 底边颜色] */
  var CARDS = [
    ['flash', 'img/ui/c-flash.png', '闪卡', '看图 / 看字 / 听音，翻面看答案。“认识”和“还不会”分开，不会的会再出现。', '全班 · 热身', '#8fb3ec'],
    ['quest', 'img/ui/c-chest.png', '闯关寻宝', '小恐龙沿着地图前进。答对一题就打开宝箱拿星星或小任务，解锁下一关；答错由下一队抢答。', '分队 · 闯关', '#8fb3ec'],
    ['tug', 'img/ui/c-rope.png', '拔河大赛', '两队各一半屏幕，同时答题，题型难度一样、从易到难。每题和全场都有时间限制，答对把绳子拉过来一格。', '两队 · 对战', '#f4a9bb'],
    ['memory', 'img/ui/c-memory.png', '翻牌配对', '翻两张牌：汉字配图片（或拼音）。配对成功得星并朗读，没配上换下一队。', '分队 · 记忆', '#8fb3ec'],
    ['mole', 'img/ui/c-mouse.png', '听音打地鼠', '听读音，打出举着这个词的小老鼠。每队 30 秒，看谁打得多。', '分队 · 听力', '#c9b3ea']
  ];
  function hub() {
    S.game = '';
    var st = frame('<div class="hub"><div class="side panel">' +
      '<h2>本课词语（' + words.length + '）</h2><div class="chips">' + words.map(function (w) { return '<span class="chip"><span class="hz">' + esc(w) + '</span><small>' + esc(py(w)) + '</small></span>'; }).join('') + '</div>' +
      '<input class="wordsIn" id="wordsIn" value="' + esc(words.join('，')) + '" title="用逗号隔开，回车更新">' +
      '<p class="hint">词语来自课件的词汇篮（链接里自带）。也可以在上面直接改，按回车更新。</p>' +
      '<div class="hr"></div><h2>队伍</h2><div class="seg" id="seg">' + [1, 2, 3, 4].map(function (k) { return '<button data-n="' + k + '"' + (k === S.n ? ' class="on"' : '') + '>' + (k === 1 ? '全班' : k + ' 队') + '</button>'; }).join('') + '</div>' +
      '<div style="text-align:center"><button class="btn ghost sm" data-act="reset">分数清零</button></div>' +
      '</div>' +
      '<div class="games">' + CARDS.map(function (c) { return '<button class="gcard" data-go="' + c[0] + '" title="' + esc(c[3]) + '" style="--c2:' + c[5] + '"><div class="gi"><img src="' + c[1] + '" alt=""></div><b>' + c[2] + '</b><em>' + c[4] + '</em></button>'; }).join('') + '</div></div>');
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
        '<div class="fc-tools"><button class="btn pink" data-k="no">还不会 ↻</button><button class="btn ghost" data-act="flip">翻面</button><button class="btn yellow" id="shuf" title="把卡片顺序打乱">🔀 洗牌</button><button class="btn green" data-k="ok">认识了 ✓</button></div>' +
        '<div class="dots">' + F.deck.map(function (x, k) { return '<i class="' + (F.st[x] || '') + (k === F.i ? ' cur' : '') + '"></i>'; }).join('') + '</div>');
      if (F.mode === 'audio' && !F.flip) later(function () { say(w); }, 300);
      st.querySelector('.seg').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; F.mode = b.dataset.m; sset('h1g-fmode', F.mode); F.flip = false; draw(); });
      document.getElementById('card').addEventListener('click', function (e) { if (e.target.closest('[data-say]')) return; doFlip(); });
      st.querySelectorAll('[data-nav]').forEach(function (b) { b.addEventListener('click', function () { move(+b.dataset.nav); }); });
      st.querySelectorAll('[data-k]').forEach(function (b) { b.addEventListener('click', function () { mark(b.dataset.k); }); });
      st.querySelector('#shuf').addEventListener('click', reshuffle);
    }
    function doFlip() { F.flip = !F.flip; document.getElementById('card').classList.toggle('flip', F.flip); if (F.flip) say(F.deck[F.i]); }
    /* 洗牌：打乱顺序，已经“认识了”的放到最后，从第一张开始 */
    function reshuffle() {
      var seen = {}, uniq = F.deck.filter(function (x) { if (seen[x]) return false; seen[x] = 1; return true; });
      var todo = shuffle(uniq.filter(function (x) { return F.st[x] !== 'ok'; })), done = shuffle(uniq.filter(function (x) { return F.st[x] === 'ok'; }));
      var cur = F.deck[F.i];
      F.deck = todo.concat(done);
      if (F.deck.length > 1 && F.deck[0] === cur) F.deck.push(F.deck.shift());
      F.i = 0; F.flip = false; sfx('pop'); draw(); toast('已洗牌 🔀');
    }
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
  var CHEST = '<div class="rays"></div><img id="chimg" src="img/ui/g-chest.png" alt="">';
  var TASKS = [['🎤', '全班一起大声读三遍：'], ['💬', '请用这个词说一句话：'], ['🙋', '请一位同学当小老师，带大家读：'], ['🤸', '用动作把这个词表演出来：']];
  /* 宝箱里的东西：星星、小任务，还有功能卡（分队时才有偷星 / 减星 / 保护） */
  var REWARDS = [
    ['s1', 24], ['s2', 16], ['s3', 6], ['task', 12], ['again', 10], ['double', 8],
    ['steal', 8, 1], ['minus', 6, 1], ['shield', 6, 1]
  ];
  function rollReward(w, who) {
    var list = REWARDS.filter(function (r) { return !r[2] || S.n > 1; }), tot = 0;
    list.forEach(function (r) { tot += r[1]; });
    var x = Math.random() * tot, k = list[0][0];
    list.some(function (r) { x -= r[1]; if (x < 0) { k = r[0]; return true; } });
    /* 偷星 / 减星：找星星最多的别的队；都没有星星就改成 1 颗星 */
    var foes = TEAMS.slice(0, S.n).map(function (t, i) { return i; }).filter(function (i) { return i !== who && S.score[i] > 0; });
    var foe = foes.sort(function (a, b) { return S.score[b] - S.score[a]; })[0];
    if ((k === 'steal' || k === 'minus') && foe == null) k = 's1';
    if (k === 's1') return { k: k, n: 1, big: '⭐', title: '星星卡', txt: '得到 1 颗星' };
    if (k === 's2') return { k: k, n: 2, big: '⭐⭐', title: '星星卡', txt: '得到 2 颗星' };
    if (k === 's3') return { k: k, n: 3, big: '🌟🌟🌟', title: '超级宝箱', txt: '得到 3 颗星！' };
    if (k === 'task') { var t = pick(TASKS); return { k: k, n: 2, big: t[0], title: '任务卡', txt: '完成小任务得 2 颗星', sub: t[1] + '「' + w + '」' }; }
    if (k === 'again') return { k: k, n: 1, big: '🔁', title: '再答一题', txt: '+1 颗星，下一关还是你们队答！' };
    if (k === 'double') return { k: k, n: 0, big: '✖️2', title: '双倍卡', txt: '下次开宝箱，星星翻倍！' };
    if (k === 'shield') return { k: k, n: 0, big: '🛡️', title: '保护卡', txt: '挡住一次别的队的偷星 / 减星' };
    if (k === 'steal') return { k: k, n: 1, foe: foe, big: '🦊', title: '偷星卡', txt: '从 ' + teamName(foe) + ' 偷走 1 颗星！' };
    return { k: k, n: 0, foe: foe, big: '🌧️', title: '减星卡', txt: teamName(foe) + ' 减 1 颗星' };
  }
  /* 把奖励用到分数上，返回补充说明 */
  function applyReward(rw, who) {
    var note = '';
    if (rw.n && S.dbl[who] && rw.k !== 'steal') { rw.n *= 2; S.dbl[who] = false; note = '双倍卡生效：星星翻倍！'; }
    if (rw.k === 'double') S.dbl[who] = true;
    if (rw.k === 'shield') S.shield[who] = true;
    if (rw.foe != null) {
      if (S.shield[rw.foe]) { S.shield[rw.foe] = false; note = teamName(rw.foe) + ' 用保护卡挡住了！'; rw.n = rw.k === 'steal' ? 0 : rw.n; }
      else { S.score[rw.foe] = Math.max(0, S.score[rw.foe] - 1); }
    }
    if (rw.n) addScore(who, rw.n); else renderTeams(who);
    return note;
  }
  function quest() {
    var N = Math.max(6, Math.min(10, words.length * 2)), Q = qList(N, null, 4), at = 0;
    N = Q.length;
    var P = []; for (var i = 0; i <= N; i++) { var u = i / N; P.push([8 + u * 82, 64 - Math.sin(u * Math.PI * 2.2 - 0.3) * 20 - u * 6]); }
    var BG = ['#fbd3dc', '#dfe6f8', '#e8dcf4', '#fbd3dc', '#dfe6f8'];
    /* 小山、云、路（同一个 0–100 坐标系，拉伸铺满） */
    var LAND = '<svg class="land" viewBox="0 0 100 100" preserveAspectRatio="none">' +
      '<g fill="#fff" opacity=".95"><ellipse cx="18" cy="24" rx="16" ry="9"/><ellipse cx="34" cy="18" rx="13" ry="9"/><ellipse cx="62" cy="14" rx="18" ry="9"/><ellipse cx="86" cy="20" rx="15" ry="9"/></g>' +
      '<path d="M0 100 L0 44 C8 32 20 34 30 30 C42 25 50 18 62 17 C74 16 82 24 92 22 C96 21 99 23 100 24 L100 100 Z" fill="#b9de94"/>' +
      '<path d="M0 100 L0 60 C14 52 30 58 44 54 C60 50 74 56 100 50 L100 100 Z" fill="#a9d483" opacity=".7"/></svg>';
    function draw() {
      var path = 'M' + P.map(function (p) { return p[0] + ' ' + p[1]; }).join(' L');
      var st = frame('<div class="map" id="map">' + LAND + '<svg class="land" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="' + path + '" fill="none" stroke="#b8c9ee" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" style="stroke-width:4.4vmin"/><path d="' + path + '" fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" style="stroke-width:3vmin"/></svg>' +
        [[22, 44, 'flower', 6], [58, 90, 'flower', 5], [74, 40, 'flower', 4.5], [44, 76, 'rock', 6]].map(function (o) { return '<img class="prop" src="img/ui/' + o[2] + '.png" alt="" style="left:' + o[0] + '%;top:' + o[1] + '%;width:' + o[3] + 'vmin">'; }).join('') +
        '<img class="prop" src="img/ui/balloons.png" alt="" style="left:' + (P[N][0] - 2) + '%;top:' + Math.max(36, P[N][1] - 18) + '%;width:9vmin">' +
        [[10, 30], [30, 62], [52, 34], [70, 70], [88, 44], [16, 84]].map(function (o, k) { return '<span class="spark" style="left:' + o[0] + '%;top:' + o[1] + '%;animation-delay:' + (k * .4) + 's">✦</span>'; }).join('') +
        P.map(function (p, k) {
          if (k === N) return '<div class="goal" style="left:' + p[0] + '%;top:' + p[1] + '%"><img src="img/ui/castle.png" alt=""></div>';
          return '<button class="stn ' + (k % 3 === 2 ? 'cloud ' : '') + (k < at ? 'done' : k === at ? 'cur' : 'lock') + '" data-s="' + k + '" style="left:' + p[0] + '%;top:' + p[1] + '%;--bg:' + BG[k % BG.length] + '">' + (k < at ? '★' : k + 1) + '</button>';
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
      var rw = rollReward(q.w, who), box = modal('<div class="mtag">' + teamName(who) + ' 答对了！点宝箱打开</div><div class="chest" id="chest">' + CHEST + '</div><div id="rw" style="min-height:18vmin"></div>');
      var c = box.querySelector('#chest'), opened = false;
      c.classList.add('shake');
      c.addEventListener('click', function () {
        if (opened) return; opened = true; c.classList.remove('shake'); c.classList.add('open'); sfx('open');
        c.querySelector('#chimg').src = 'img/ui/chest-open.png';
        var note = applyReward(rw, who);
        box.querySelector('#rw').innerHTML = '<div class="reward rcard r-' + rw.k + '"><div class="rtitle">' + rw.title + '</div><div class="rbig">' + rw.big + '</div><div class="rtxt">' + esc(rw.txt) + '</div>' + (rw.sub ? '<div class="rsub">' + esc(rw.sub) + '</div>' : '') + (note ? '<div class="rsub note">' + esc(note) + '</div>' : '') + '</div><div style="text-align:center;margin-top:2.4vmin"><button class="btn yellow" id="goOn">' + (at + 1 >= N ? '去城堡 🏰' : '继续前进 ▶') + '</button></div>';
        box.querySelector('#goOn').addEventListener('click', function () {
          closeModal(); at++; if (rw.k !== 'again') nextTurn(); else renderTeams(); draw();
          if (at >= N) later(function () { result('闯关成功！', '找到了全部 ' + N + ' 个宝箱'); }, 1000);
        });
      });
    }
    draw();
  }

  /* ================= 拔河 ================= */
  /* 两边同时答题：第 i 题题型、难度一样（词不同），从易到难，题目不重复。
     每题限时（按难度），全场限时 = 题数 × 每题时间 × 0.75。先拉过 WIN 格赢；时间到看绳子在哪边。 */
  var TUG_SEC = { 1: 10, 2: 13, 3: 18 };
  function tug() {
    if (S.n < 2) { S.n = 2; renderTeams(); }
    var M = Math.max(6, Math.min(14, words.length * 2)), PR = qPairs(M, ['img', 'py', 'mean', 'dlisten', 'cloze', 'drill'], 3);
    M = PR.length;
    if (M < 3) {
      frame('<div class="result panel"><div class="trophy">🪢</div><h2>词语太少了</h2><p class="hint" style="font-size:2.6vmin">拔河至少需要 3 个词（两边题目不重复）。请回首页多加几个词。</p><button class="btn" data-act="home">回首页</button></div>');
      return;
    }
    var WIN = Math.max(3, Math.min(5, Math.ceil(M / 2))), sum = 0;
    PR.forEach(function (p) { sum += TUG_SEC[p[0].tier] || 12; });
    var TOTAL = Math.max(45, Math.round(sum * 0.75 / 5) * 5);
    function mmss(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
    var tiers = PR.map(function (p) { return p[0].tier; });
    frame('<div class="result panel tug-intro"><div class="duo"><img src="img/animals/' + TEAMS[0].pic + '.png" alt=""><span>VS</span><img src="img/animals/' + TEAMS[1].pic + '.png" alt=""></div>' +
      '<h2>' + TEAMS[0].name + ' 对 ' + TEAMS[1].name + '</h2>' +
      '<ul class="rules"><li>每队 <b>' + M + '</b> 题，两边题型、难度一样，从易到难</li><li>每题限时 <b>' + TUG_SEC[tiers[0]] + '–' + TUG_SEC[tiers[tiers.length - 1]] + '</b> 秒，答错或超时不拉绳</li><li>全场 <b>' + mmss(TOTAL) + '</b>，先拉过 <b>' + WIN + '</b> 格获胜；时间到看绳子在哪边</li></ul>' +
      '<button class="btn yellow" id="start">开始拔河 ▶</button></div>');
    document.getElementById('start').addEventListener('click', play);

    function play() {
      var pos = 0, got = [0, 0], qi = [-1, -1], cur = [null, null], dl = [0, 0], lim = [1, 1], wait = [false, false], over = false, end = Date.now() + TOTAL * 1000;
      frame('<div class="tug"><div class="rope panel"><div class="zone l"></div><div class="zone r"></div><div class="line"></div>' +
        '<div class="clock" id="clock">⏱ ' + mmss(TOTAL) + '</div>' +
        '<div class="grp" id="grp"><div class="cord"></div><div class="knot"></div></div>' +
        '<div class="pl l"><img src="img/animals/' + TEAMS[0].pic + '.png" alt=""></div><div class="pl r"><img src="img/animals/' + TEAMS[1].pic + '.png" alt=""></div></div>' +
        '<div class="sides">' + [0, 1].map(function (t) { return '<div class="side panel" id="side' + t + '" style="--tc:' + TEAMS[t].c + ';--tb:' + (t ? '#fbdbe3' : '#d6e5fa') + '"></div>'; }).join('') + '</div></div>');
      function head(t) {
        return '<h3><span class="nm"><img src="img/animals/' + TEAMS[t].pic + '.png" alt="">' + TEAMS[t].name + '</span><span class="qn">第 ' + Math.min(qi[t] + 1, M) + ' / ' + M + ' 题</span><span>✔ ' + got[t] + '</span></h3>' +
          '<div class="qtime"><i id="qt' + t + '"></i></div>';
      }
      function side(t) {
        if (over) return;
        var el = document.getElementById('side' + t); qi[t]++; wait[t] = false;
        el.classList.remove('cool', 'late');
        if (qi[t] >= M) {
          cur[t] = null;
          el.innerHTML = head(t) + '<div class="waitmsg">答完啦！<br><small>等一等对方……</small></div>';
          if (qi[1 - t] >= M) finish();
          return;
        }
        var q = PR[qi[t]][t]; cur[t] = q; delete el.dataset.done;
        el.innerHTML = head(t) + qHTML(q).replace(/<div class="ask[^"]*">[^<]*<\/div>/g, '');
        q.auto = null; /* 两边同时出题，不自动播放，学生自己点 🔊 */
        lim[t] = (TUG_SEC[q.tier] || 12) * 1000; dl[t] = Date.now() + lim[t];
        bindQ(el, q, function () {
          if (over) return; wait[t] = true; got[t]++; pos += t === 0 ? -1 : 1; pull(t);
          if (Math.abs(pos) >= WIN) return finish();
          later(function () { side(t); }, 700);
        }, function () { miss(t, '答错了'); });
      }
      function miss(t, why) {
        var el = document.getElementById('side' + t), q = cur[t]; if (!q || wait[t]) return;
        wait[t] = true; el.dataset.done = 1; el.classList.add(why === '超时' ? 'late' : 'cool');
        var r = el.querySelector('.opt[data-i="' + q.a + '"]'); if (r) r.classList.add('right');
        var tag = document.createElement('div'); tag.className = 'stamp'; tag.textContent = why; el.appendChild(tag);
        if (why === '超时') sfx('bad');
        later(function () { side(t); }, 1400);
      }
      function pull(t) {
        document.getElementById('grp').style.transform = 'translateX(' + (pos * (36 / WIN)) + '%)';
        var p = document.querySelector('.rope .pl.' + (t ? 'r' : 'l')); if (p) { p.classList.remove('heave'); void p.offsetWidth; p.classList.add('heave'); }
      }
      function finish() {
        if (over) return; over = true; clearTimers();
        var w = pos < 0 ? 0 : pos > 0 ? 1 : -1, sub = '答对 ' + got[0] + ' : ' + got[1];
        if (w >= 0) { addScore(w, 3); later(function () { result(TEAMS[w].em + ' ' + TEAMS[w].name + ' 赢了！', sub + '，获胜队 +3 ★'); }, 900); }
        else { addScore(0, 1); addScore(1, 1); later(function () { result('平局！', sub + '，两队各 +1 ★'); }, 900); }
      }
      every(function () {
        if (over) return;
        var now = Date.now(), left = (end - now) / 1000, ck = document.getElementById('clock');
        ck.textContent = '⏱ ' + mmss(left); ck.classList.toggle('hot', left <= 10);
        if (left <= 0) { ck.textContent = '⏱ 时间到'; return finish(); }
        [0, 1].forEach(function (t) {
          var bar = document.getElementById('qt' + t); if (!cur[t] || !bar) return;
          if (wait[t]) return;
          var f = Math.max(0, (dl[t] - now) / lim[t]); bar.style.width = (f * 100) + '%'; bar.classList.toggle('hot', f < 0.3);
          if (f <= 0) miss(t, '超时');
        });
      }, 100);
      side(0); side(1);
    }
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
  /* 两种难度：听词语（找写着这个词的老鼠）；听句子（听一整句话，找出句子里的词，老鼠更多、干扰更难） */
  function mole() {
    var SEC = 30, pool = words.length >= 3 ? words : words.concat(others(words[0], 3, function (x) { return x; }));
    var sentOK = pool.filter(function (w) { return exFor(w); });
    var mode = sget('h1g-molemode', 'word'); if (mode === 'sent' && !sentOK.length) mode = 'word';
    function intro() {
      var st = frame('<div class="result panel mole-intro"><div class="trophy"><img src="img/ui/mouse-up.png" alt=""></div><h2>' + teamName(S.turn) + ' 准备！</h2>' +
        '<div class="seg" id="mm"><button data-m="word"' + (mode === 'word' ? ' class="on"' : '') + '>🐭 听词语</button><button data-m="sent"' + (mode === 'sent' ? ' class="on"' : '') + (sentOK.length ? '' : ' disabled title="这些词没有例句"') + '>🐭🐭 听句子（挑战）</button></div>' +
        '<p class="hint" id="mhint" style="font-size:2.6vmin"></p><button class="btn yellow" id="start">开始 ▶</button></div>');
      function hint() { st.querySelector('#mhint').textContent = mode === 'word' ? '听读音，打举着这个词的小老鼠。' + SEC + ' 秒，打对一只得 1 颗星。' : '听一整句话，打举着句子里那个词的小老鼠。' + SEC + ' 秒，打对一只得 1 颗星。'; }
      hint();
      st.querySelector('#mm').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b || b.disabled) return; mode = b.dataset.m; sset('h1g-molemode', mode); st.querySelectorAll('#mm button').forEach(function (x) { x.classList.toggle('on', x === b); }); hint(); });
      document.getElementById('start').addEventListener('click', play);
    }
    function play() {
      var who = S.turn, hits = 0, target = null, sent = null, tleft = SEC, showPy = false, hard = mode === 'sent';
      var st = frame('<div class="mole-top"><button class="say" id="again" title="再听一遍">🔊</button><span class="big" id="tgt"></span><div class="timer"><i id="bar" style="width:100%"></i></div><span class="big">' + (S.n > 1 ? '<img class="tpic" src="img/animals/' + TEAMS[who].pic + '.png" alt=""> ' : '') + '<span id="hits">0</span> 只</span><button class="btn ghost sm" id="pyb">显示拼音</button></div>' +
        '<div class="field">' + Array.apply(null, Array(9)).map(function (x, i) { return '<div class="hole"><button class="mole" data-h="' + i + '"><img src="img/ui/mouse-up.png" alt="" draggable="false"><span class="sign hz"></span></button></div>'; }).join('') + '</div>');
      var moles = st.querySelectorAll('.mole');
      function label() {
        var el = st.querySelector('#tgt');
        if (!showPy) { el.textContent = hard ? '听句子，找出里面的词' : '听一听'; el.className = 'big'; return; }
        el.textContent = hard ? (sent.py || sent.zh.replace(/\s+/g, '')) : py(target); el.className = 'big pyt' + (hard ? ' sm' : '');
      }
      function speak() { say(hard ? sent.zh : target); }
      function newTarget() {
        var src = hard ? sentOK : pool, t;
        do { t = pick(src); } while (t === target && src.length > 1);
        target = t; if (hard) sent = exFor(t);
        speak(); label();
      }
      /* 句子模式：干扰词不能是句子里出现的词 */
      function inSent(w) { return hard && sent && sent.zh.split(' ').indexOf(w) >= 0; }
      st.querySelector('#again').addEventListener('click', speak);
      st.querySelector('#pyb').addEventListener('click', function () { showPy = !showPy; label(); });
      moles.forEach(function (m) {
        m.addEventListener('click', function () {
          if (!m.classList.contains('up') || m.dataset.hit) return;
          if (m.dataset.w === target) {
            m.dataset.hit = 1; m.classList.add('hit'); m.querySelector('img').src = 'img/ui/mouse-hit.png'; sfx('good'); hits++; addScore(who, 1);
            st.querySelector('#hits').textContent = hits; later(function () { m.classList.remove('up'); }, 900); later(newTarget, 1100);
          } else { m.classList.add('miss'); sfx('bad'); later(function () { m.classList.remove('miss'); }, 400); }
        });
      });
      function pop() {
        var free = [].filter.call(moles, function (m) { return !m.classList.contains('up'); }); if (!free.length || !target) return;
        var up = [].filter.call(moles, function (x) { return x.classList.contains('up'); }).map(function (x) { return x.dataset.w; });
        var rest = pool.filter(function (x) { return up.indexOf(x) < 0 && x !== target && !inSent(x); });
        var m = pick(free), w = up.indexOf(target) < 0 && Math.random() < (hard ? 0.4 : 0.5) ? target : rest.length ? pick(rest) : target;
        m.dataset.w = w; delete m.dataset.hit; m.classList.remove('hit', 'miss'); m.querySelector('img').src = 'img/ui/mouse-up.png';
        var sg = m.querySelector('.sign'); sg.textContent = w; sg.classList.toggle('long', w.length >= 3);
        m.classList.add('up');
        later(function () { if (!m.dataset.hit) m.classList.remove('up'); }, (hard ? 2400 : 1500) + Math.random() * 600);
      }
      later(newTarget, 400); every(pop, hard ? 700 : 800);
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
    else if (a === 'snd') { S.sound = !S.sound; sset('h1g-sound', S.sound); t.classList.toggle('off', !S.sound); }
    else if (a === 'fs') { if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen(); }
    else if (a === 'reset') { S.score = [0, 0, 0, 0]; S.dbl = []; S.shield = []; S.turn = 0; renderTeams(); toast('分数已清零'); }
    else if (a === 'flip') { var c = document.getElementById('card'); if (c) c.click(); }
  });
  document.addEventListener('keydown', function (e) { if (S.game === 'flash' && flash.key && !document.getElementById('modal')) flash.key(e); if (e.key === 'Escape') closeModal(); });
  go(GAMES[S.game] ? S.game : '');
})();
