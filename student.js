/* HSK1 学习中心 · 学生端（student.html）
   数据、图片、音频直接复用教师端的 data/、img/、audio/；进度全部保存在本机浏览器（localStorage h1s-progress-v1）。
   作业码：课号-题数-截止日期，例如 1-10-2026-12-31；链接 student.html#/homework/1-10-2026-12-31 会自动领取。 */
(function () {
  'use strict';

  var BASE = '';  /* 和教师端同一个网站，用相对路径 */
  var LIST = window.H1_LIST || [];
  var WORDS = window.H1_WORDS || {};
  var AUDIO = window.H1_AUDIO || {};
  var STROKES = window.HSK_STROKES || {};
  var IDX = {};
  LIST.forEach(function (r, i) { IDX[r[0]] = i; });
  var LESSONS = [];
  for (var i = 0; i < LIST.length; i += 10) LESSONS.push(LIST.slice(i, i + 10));
  var ALLWORDS = LIST.map(function (r) { return r[0]; });

  var KEY = 'h1s-progress-v1';
  var UI = { learnTab: 'mean', practice: null, filter: 'all', writers: [] };
  var S = load();

  function blank() {
    return {
      status: {}, wrong: {},
      stats: { answers: 0, correct: 0, byType: {}, days: {} },
      assignments: [], streak: 0, lastDay: ''
    };
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return blank();
      var o = JSON.parse(raw), b = blank();
      for (var k in b) if (!(k in o)) o[k] = b[k];
      for (var j in b.stats) if (!(j in o.stats)) o.stats[j] = b.stats[j];
      return o;
    } catch (e) { return blank(); }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addDays(n) { var d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function norm(s) { return String(s || '').replace(/[。！？，、；：\s]/g, ''); }
  function pinyinOf(w) {
    var row = LIST[IDX[w]] || [], d = WORDS[w];
    return String(row[1] || (d && d.syl && d.syl[0] && d.syl[0].py) || '').split('/')[0];
  }
  function enOf(w) { return String((LIST[IDX[w]] || [])[3] || ''); }
  function hasImg(w) { return !!(WORDS[w] && WORDS[w].img && WORDS[w].img.src); }
  function imgUrl(w) { return hasImg(w) ? BASE + WORDS[w].img.src : ''; }
  function lessonOf(w) { return Math.floor((IDX[w] || 0) / 10) + 1; }
  function lessonWords(n) { return (LESSONS[n - 1] || []).map(function (r) { return r[0]; }); }
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, 2200);
  }
  function ico(name, size) {
    var s = size || 18, p = {
      play: '<path d="M8 5v14l11-7z" fill="currentColor"/>',
      sound: '<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M17 9a4 4 0 0 1 0 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
      prev: '<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
      next: '<path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
      check: '<path d="M5 12l5 5L19 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'
    };
    return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '">' + (p[name] || '') + '</svg>';
  }
  /* 朗读：先放录好的音频（audio/<id>.mp3，词和例句都有）；没有录音才用浏览器语音，优先 Edge 的 Xiaoxiao 自然语音 */
  var voice = null, player = null;
  function pickVoice() {
    if (!('speechSynthesis' in window)) return;
    var vs = speechSynthesis.getVoices().filter(function (v) { return /^zh([-_](CN|Hans))?/i.test(v.lang) && !/HK|TW|yue/i.test(v.lang + v.name); });
    voice = vs.filter(function (v) { return /Xiaoxiao.*(Online|Natural)/i.test(v.name); })[0] || vs.filter(function (v) { return /Online|Natural/i.test(v.name); })[0] ||
      vs.filter(function (v) { return /Xiaoxiao|Yunxi|Google|Tingting|Huihui/i.test(v.name); })[0] || vs[0] || null;
  }
  if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function stopAll() {
    if (player) { player.pause(); player = null; }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  }
  function speak(text, rate) {
    if (!('speechSynthesis' in window) || !text) return;
    var u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN'; u.rate = rate || .9; if (voice) u.voice = voice;
    speechSynthesis.speak(u);
  }
  function playAudio(text, rate) {
    var key = String(text || '').replace(/\s+/g, '');
    if (!key) return;
    stopAll();
    var id = AUDIO[key];
    if (!id) return speak(key, rate ? rate * .9 : .9);
    var a = player = new Audio(BASE + 'audio/' + id + '.mp3');
    a.defaultPlaybackRate = a.playbackRate = rate || 1; a.preservesPitch = true;
    a.play().catch(function () { speak(key, rate); });
  }

  function counts() {
    var c = { known: 0, learning: 0, unknown: 0, due: 0, started: 0 };
    var d = today();
    LIST.forEach(function (r) {
      var v = S.status[r[0]];
      if (!v) return;
      c.started++;
      if (v.s === 'known') c.known++;
      else {
        if (v.s === 'learning') c.learning++; else c.unknown++;
        if (!v.due || v.due <= d) c.due++;
      }
    });
    return c;
  }
  function pendingHw() {
    return S.assignments.filter(function (a) { return !a.done; }).length;
  }
  function recordAnswer(word, type, correct) {
    var d = today();
    if (S.lastDay !== d) {
      var y = addDays(-1);
      S.streak = (S.lastDay === y ? (S.streak || 0) + 1 : 1);
      S.lastDay = d;
    }
    S.stats.answers++;
    if (correct) S.stats.correct++;
    var bt = S.stats.byType[type] || (S.stats.byType[type] = { a: 0, c: 0 });
    bt.a++; if (correct) bt.c++;
    var day = S.stats.days[d] || (S.stats.days[d] = { n: 0, c: 0 });
    day.n++; if (correct) day.c++;
    if (!correct) {
      var old = S.wrong[word] || { count: 0 };
      S.wrong[word] = { count: old.count + 1, last: d, type: type };
      if (S.status[word] && S.status[word].s === 'known') S.status[word].s = 'learning';
    }
    save();
  }
  function assess(word, s) {
    var old = S.status[word] || { n: 0 };
    var due = s === 'known' ? addDays(30) : (s === 'learning' ? addDays(1) : today());
    S.status[word] = { s: s, due: due, n: (old.n || 0) + 1 };
    if (s === 'unknown') {
      var oldw = S.wrong[word] || { count: 0 };
      S.wrong[word] = { count: oldw.count + 1, last: today(), type: 'self' };
    }
    save();
  }

  /* ---------- 路由 ---------- */
  function route() {
    var h = decodeURIComponent(location.hash.replace(/^#/, '') || '/home');
    var p = h.split('/').filter(Boolean);
    return { view: p[0] || 'home', arg: p[1] || '' };
  }
  function go(path) {
    if (location.hash === '#' + path) render();
    else location.hash = '#' + path;
  }
  function render() {
    var r = route();
    if (r.view === 'homework' && r.arg) { claimCode(r.arg, true); history.replaceState(null, '', '#/homework'); r.arg = ''; }
    if (r.view === 'learn' && IDX[r.arg] == null) {
      var last = Object.keys(S.status).filter(function (w) { return IDX[w] != null; });
      r.arg = last.length ? last[last.length - 1] : LIST[0][0];
    }
    UI.currentWord = r.arg || UI.currentWord || LIST[0][0];
    renderNav(r.view);
    renderTop();
    renderSide(r.view);
    var m = $('main');
    if (r.view === 'learn') m.innerHTML = viewLearn(UI.currentWord);
    else if (r.view === 'practice') m.innerHTML = viewPractice();
    else if (r.view === 'wrong') m.innerHTML = viewWrong();
    else if (r.view === 'games') m.innerHTML = viewGames();
    else if (r.view === 'homework') m.innerHTML = viewHomework();
    else if (r.view === 'report') m.innerHTML = viewReport();
    else m.innerHTML = viewHome();
    if (r.view === 'learn') renderLearnTab(UI.currentWord);
    m.scrollTop = 0;
    window.scrollTo(0, 0);
  }
  function renderNav(view) {
    var bs = document.querySelectorAll('#nav a');
    for (var i = 0; i < bs.length; i++) {
      bs[i].classList.toggle('on', bs[i].getAttribute('data-nav') === view);
    }
    var b = document.querySelector('#nav [data-nav="homework"] .badge');
    if (b) b.remove();
    var n = pendingHw();
    if (n) {
      var a = document.querySelector('#nav [data-nav="homework"]');
      var el = document.createElement('span'); el.className = 'badge'; el.textContent = n; a.appendChild(el);
    }
  }
  function renderTop() {
    var c = counts();
    $('topProgress').innerHTML = '已学 <b>' + c.known + '</b> / ' + LIST.length + ' 词';
  }
  function renderSide(view) {
    var box = $('sideList'), title = $('sideTitle'), html = '';
    if (view === 'learn') {
      var n = lessonOf(UI.currentWord), ws = lessonWords(n);
      title.textContent = '第 ' + n + ' 课 · 本课词汇';
      ws.forEach(function (w, i) {
        var st = (S.status[w] || {}).s || '';
        if (UI.filter === 'todo' && st === 'known') return;
        html += '<a class="sl' + (w === UI.currentWord ? ' on' : '') + '" href="#/learn/' + encodeURIComponent(w) + '">' +
          '<span class="n">' + (i + 1) + '</span><span class="hz">' + esc(w) + '</span>' +
          '<span class="mini-dot ' + esc(st) + '"></span></a>';
      });
    } else {
      title.textContent = '30 课进度';
      LESSONS.forEach(function (rows, i) {
        var k = rows.filter(function (r) { return (S.status[r[0]] || {}).s === 'known'; }).length;
        if (UI.filter === 'todo' && k === rows.length) return;
        html += '<a class="sl" href="#/learn/' + encodeURIComponent(rows[0][0]) + '">' +
          '<span class="n">' + (i + 1) + '</span><span class="hz">第 ' + (i + 1) + ' 课</span>' +
          '<span class="py">' + k + '/10</span></a>';
      });
    }
    box.innerHTML = html || '<div class="hint" style="padding:8px">这里暂时没有内容</div>';
  }

  /* ---------- 首页 ---------- */
  function viewHome() {
    var c = counts(), pct = Math.round(c.known / LIST.length * 100);
    var hour = new Date().getHours();
    var hi = hour < 11 ? '早上好' : (hour < 18 ? '下午好' : '晚上好');
    var nextLesson = 1;
    for (var i = 0; i < LESSONS.length; i++) {
      var k = LESSONS[i].filter(function (r) { return (S.status[r[0]] || {}).s === 'known'; }).length;
      if (k < LESSONS[i].length) { nextLesson = i + 1; break; }
      nextLesson = Math.min(30, i + 2);
    }
    var recent = Object.keys(S.status).filter(function (w) { return IDX[w] != null; }).slice(-8).reverse();

    var html = '<div class="hero">' +
      '<div><div class="crumbs"><span class="chip lv">HSK 3.0</span><span class="chip">Level 1</span><span class="chip">300 词 · 30 课</span></div>' +
      '<h1>' + hi + '，同学。</h1>' +
      '<p>从今天开始，一步一步把 HSK1 的 300 个词变成自己的词。先学词，再做练习，错了就放进错词本，第二天再来一次。</p>' +
      '<div class="hero-actions"><a class="btn terra" href="#/learn/' + encodeURIComponent(lessonWords(nextLesson)[0]) + '">' + ico('play', 15) + '继续学第 ' + nextLesson + ' 课</a>' +
      '<a class="btn ghost" href="#/practice">做一组练习</a>' +
      (c.due ? '<a class="btn ghost" href="#/wrong">复习 ' + c.due + ' 个待复习词</a>' : '') + '</div></div>' +
      '<div class="hero-side"><div class="ring" style="--p:' + pct + '"><div><b>' + pct + '%</b><small>已掌握</small></div></div>' +
      '<span class="hint">已掌握 ' + c.known + ' 词 · 连续学习 ' + (S.streak || 0) + ' 天</span></div></div>';

    html += '<div class="stats">' +
      '<div class="stat"><b>' + c.known + '</b><span>已掌握的词</span></div>' +
      '<div class="stat"><b>' + c.learning + '</b><span>学习中的词</span></div>' +
      '<div class="stat"><b>' + c.due + '</b><span>今天该复习</span></div>' +
      '<div class="stat"><b>' + pendingHw() + '</b><span>待完成作业</span></div></div>';

    html += '<div class="grid" style="margin-top:18px">' +
      '<section class="card half"><header><h2>今日任务</h2><span class="sub">Today</span></header>' +
      task('复习错词本里的 ' + c.due + ' 个词', c.due ? '看见就复习，记得更牢' : '目前没有待复习的词', '#/wrong') +
      task('学习第 ' + nextLesson + ' 课', '本课 10 个新词，学完标记"认识"', '#/learn/' + encodeURIComponent(lessonWords(nextLesson)[0])) +
      task('完成老师布置的作业', pendingHw() ? '有 ' + pendingHw() + ' 份作业等着你' : '还没有作业，可以输入作业码领取', '#/homework') +
      '</section>' +
      '<section class="card half"><header><h2>最近学习</h2><span class="sub">Recent</span><span class="right">点词卡继续学</span></header>' +
      (recent.length ? '<div class="word-tiles">' + recent.map(function (w) {
        return '<a class="tile" href="#/learn/' + encodeURIComponent(w) + '"><span class="hz">' + esc(w) + '</span><span class="py">' + esc(pinyinOf(w)) + '</span><span class="dot mini-dot ' + esc((S.status[w] || {}).s) + '"></span></a>';
      }).join('') + '</div>' : '<div class="empty">还没有学习记录。从"继续学第 ' + nextLesson + ' 课"开始吧。</div>') +
      '</section></div>';

    html += '<section class="card"><header><h2>课程地图</h2><span class="sub">30 lessons</span><span class="right">点任意一课进入学习</span></header>' +
      '<div class="lesson-grid">' + LESSONS.map(function (rows, i) {
        var k = rows.filter(function (r) { return (S.status[r[0]] || {}).s === 'known'; }).length;
        return '<a class="lesson' + (i + 1 === nextLesson ? ' on' : '') + '" href="#/learn/' + encodeURIComponent(rows[0][0]) + '">' +
          '<div class="ln">Lesson ' + (i + 1) + '</div><div class="lt">' + esc(rows[0][0]) + ' · ' + esc(rows[rows.length - 1][0]) + '</div>' +
          '<div class="lbar"><i style="width:' + (k * 10) + '%"></i></div><small>已掌握 ' + k + ' / 10</small></a>';
      }).join('') + '</div></section>';
    return html;
  }
  function task(title, sub, href) {
    return '<a class="task" href="' + href + '" style="text-decoration:none"><span class="tk-ic">' + ico('check', 17) + '</span>' +
      '<span class="tk-b"><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></span>' + ico('next', 16) + '</a>';
  }

  /* ---------- 词汇学习 ---------- */
  function viewLearn(word) {
    var d = WORDS[word] || {}, n = lessonOf(word), pos = IDX[word];
    var img = imgUrl(word);
    var senses = (d.zh || []).map(function (z, i) {
      return '<li><span><span class="zh">' + esc(z) + '</span><span class="en">' + esc((d.en || [])[i] || '') + '</span></span></li>';
    }).join('') || '<li><span><span class="zh">' + esc(enOf(word)) + '</span></span></li>';
    var st = (S.status[word] || {}).s || '';
    var html = '<div class="hero word-hero">' +
      '<div><div class="crumbs"><span class="chip lv">第 ' + n + ' 课</span><span class="chip">第 ' + (pos % 10 + 1) + ' / 10 词</span>' +
      '<span class="chip">' + esc((d.pos || []).map(function (p) { return p[0]; }).join('、') || '词') + '</span></div>' +
      '<div class="headword"><span class="hz">' + esc(word) + '</span><span class="py">' + esc(pinyinOf(word)) + '</span></div>' +
      '<div class="audio"><button class="play main" data-act="say" data-w="' + esc(word) + '">' + ico('sound', 16) + '听发音</button>' +
      '<button class="play" data-act="say-slow" data-w="' + esc(word) + '">' + ico('sound', 16) + '慢速跟读</button>' +
      '<button class="play" data-act="say-ex" data-w="' + esc(word) + '">' + ico('play', 15) + '听例句</button></div>' +
      '<ul class="senses">' + senses + '</ul>' +
      '<div class="self"><button data-s="known" class="' + (st === 'known' ? 'on' : '') + '">认识</button>' +
      '<button data-s="learning" class="' + (st === 'learning' ? 'on' : '') + '">模糊</button>' +
      '<button data-s="unknown" class="' + (st === 'unknown' ? 'on' : '') + '">不会</button>' +
      '<span class="hint" style="align-self:center;margin-left:8px">点一下，系统会安排下次复习</span></div></div>' +
      (img ? '<figure class="frame"><div class="pic"><img src="' + esc(img) + '" alt="' + esc(word) + '"></div>' +
        '<figcaption><span class="cap">' + esc((d.img || {}).cap || '') + '</span></figcaption></figure>' : '<div></div>') +
      '</div>';

    html += '<div class="tabs"><button data-tab="mean" class="' + (UI.learnTab === 'mean' ? 'on' : '') + '">词义与用法</button>' +
      '<button data-tab="ex" class="' + (UI.learnTab === 'ex' ? 'on' : '') + '">例句</button>' +
      '<button data-tab="write" class="' + (UI.learnTab === 'write' ? 'on' : '') + '">笔顺书写</button>' +
      '<button data-tab="quiz" class="' + (UI.learnTab === 'quiz' ? 'on' : '') + '">小测</button>' +
      '<span class="sp"></span><span class="hint">第 ' + (pos + 1) + ' / ' + LIST.length + ' 词</span></div>' +
      '<div id="learnTab"></div>' +
      '<div class="word-nav"><button class="btn ghost sm" data-act="prev-word">' + ico('prev', 15) + '上一个词</button>' +
      '<span>' + esc(LIST[Math.max(0, pos - 1)][0]) + '　—　' + esc(word) + '　—　' + esc(LIST[Math.min(LIST.length - 1, pos + 1)][0]) + '</span>' +
      '<button class="btn ghost sm" data-act="next-word">下一个词' + ico('next', 15) + '</button></div>';
    return html;
  }
  function renderLearnTab(word) {
    var d = WORDS[word] || {}, box = $('learnTab');
    if (!box) return;
    var t = UI.learnTab, html = '', n = lessonOf(word);
    if (t === 'mean') {
      html = '<div class="grid">' +
        '<section class="card"><header><h2>常用搭配</h2><span class="sub">Patterns</span></header>' +
        ((d.use || []).length ? '<ul class="patterns">' + d.use.map(function (u) { return '<li>' + esc(u) + '</li>'; }).join('') + '</ul>' : '<div class="empty">这个词暂无搭配说明</div>') + '</section>' +
        '<section class="card"><header><h2>近义词与反义词</h2><span class="sub">Synonyms</span></header>' +
        ((d.syn || []).length || (d.ant || []).length ?
          '<div class="word-tiles">' + (d.syn || []).map(function (x) { return '<a class="tile" href="#/learn/' + encodeURIComponent(x.w) + '"><span class="hz">' + esc(x.w) + '</span><span class="py">近义</span></a>'; }).join('') +
          (d.ant || []).map(function (x) { return '<a class="tile" href="#/learn/' + encodeURIComponent(x.w) + '"><span class="hz">' + esc(x.w) + '</span><span class="py">反义</span></a>'; }).join('') + '</div>'
          : '<div class="empty">暂无相关词</div>') + '</section></div>';
    } else if (t === 'ex') {
      var exs = d.ex || [];
      html = '<section class="card"><header><h2>例句</h2><span class="sub">Examples</span>' +
        '<span class="right"><button class="btn ghost sm" data-act="toggle-py">拼音：显示 / 隐藏</button> <button class="btn ghost sm" data-act="toggle-en">英文：显示 / 隐藏</button></span></header>' +
        (exs.length ? '<div class="exs">' + exs.map(function (x, i) {
          return '<div class="ex"><span class="ctx">' + esc(x.ctx || '') + '</span><span><span class="zh">' + esc(x.zh) + '</span>' +
            '<span class="py">' + esc(x.py) + '</span><span class="en">' + esc(x.en) + '</span></span>' +
            '<button class="round" data-act="say-text" data-i="' + i + '" title="听例句">' + ico('sound', 16) + '</button></div>';
        }).join('') + '</div>' : '<div class="empty">暂无例句</div>') + '</section>';
    } else if (t === 'write') {
      var chars = word.split('').filter(function (c, i, a) { return STROKES[c] && a.indexOf(c) === i; });
      html = '<section class="card"><header><h2>笔顺书写</h2><span class="sub">Stroke order</span><span class="right">点"演示"看笔顺，点"描写"自己写</span></header>' +
        (chars.length ? '<div class="writers">' + chars.map(function (c, i) {
          return '<div class="writer"><div class="wbox" data-wb="' + i + '"></div><div class="btns">' +
            '<button class="mini" data-act="anim" data-i="' + i + '">演示</button>' +
            '<button class="mini" data-act="quiz-w" data-i="' + i + '">描写</button></div>' +
            '<div class="cnt">' + esc(c) + ' · 共 ' + STROKES[c].strokes.length + ' 笔</div></div>';
        }).join('') + '</div>' : '<div class="empty">这个词暂时没有笔顺数据</div>') + '</section>';
    } else {
      html = '<section class="card"><header><h2>小测一下</h2><span class="sub">Quick check</span></header>' +
        '<p>用本课 10 个词做一组 6 题的小测，题型混合：看拼音、听音、看图、英汉匹配和例句填空。</p>' +
        '<div class="hero-actions"><button class="btn terra" data-act="lesson-quiz" data-n="' + n + '">开始本课小测</button>' +
        '<a class="btn ghost" href="#/practice">更多练习模式</a></div></section>';
    }
    box.innerHTML = html;
    if (t === 'write') setTimeout(function () { mountWriters(word, chars); }, 0);
  }
  function mountWriters(word, chars) {
    UI.writers = [];
    if (!window.HanziWriter) return;
    chars.forEach(function (c, i) {
      var el = document.querySelector('[data-wb="' + i + '"]');
      if (!el) return;
      var size = el.clientWidth || 150;
      try {
        UI.writers[i] = HanziWriter.create(el, c, {
          width: size, height: size, padding: 10, showOutline: true,
          strokeColor: '#1f3a34', outlineColor: '#d9cfba', radicalColor: '#a9853f',
          highlightColor: '#d4522a', drawingColor: '#d4522a', drawingWidth: 26,
          strokeAnimationSpeed: 1, delayBetweenStrokes: 260, showHintAfterMisses: 2,
          charDataLoader: function (ch, done) { done(STROKES[ch]); }
        });
      } catch (e) {}
    });
  }

  /* ---------- 练习 ---------- */
  var MODES = [
    { k: 'py', n: '看字选音' }, { k: 'listen', n: '听音选字' }, { k: 'img', n: '看图选词' },
    { k: 'mean', n: '英汉匹配' }, { k: 'cloze', n: '例句填空' }, { k: 'order', n: '连词成句' }
  ];
  function modeName(k) { var m = MODES.filter(function (x) { return x.k === k; })[0]; return m ? m.n : '练习'; }
  function qOpts(answer, pool) {
    var out = [answer], used = {};
    used[answer] = 1;
    shuffle(pool.concat(ALLWORDS)).forEach(function (w) {
      if (out.length >= 4) return;
      if (w !== answer && !used[w]) { used[w] = 1; out.push(w); }
    });
    return shuffle(out);
  }
  function pyOpts(word, pool) {
    var ans = pinyinOf(word), out = [ans], used = {};
    used[ans] = 1;
    shuffle(pool.concat(ALLWORDS)).forEach(function (w) {
      if (out.length >= 4) return;
      var p = pinyinOf(w);
      if (w !== word && p && !used[p]) { used[p] = 1; out.push(p); }
    });
    return shuffle(out);
  }
  function makeQuestion(word, mode, pool) {
    var d = WORDS[word] || {}, q = { word: word, mode: mode, type: modeName(mode), prompt: '', opts: [], answer: '', why: '' };
    var choices = pool.filter(function (w) { return IDX[w] != null; });
    if (mode === 'py') {
      q.prompt = '“' + word + '”的拼音是？';
      q.opts = pyOpts(word, choices); q.answer = pinyinOf(word);
      q.why = word + ' · ' + pinyinOf(word) + ' · ' + enOf(word);
    } else if (mode === 'listen') {
      q.prompt = '听一听，选出你听到的词'; q.audio = word;
      q.opts = qOpts(word, choices); q.answer = word;
      q.why = word + ' · ' + pinyinOf(word);
    } else if (mode === 'img') {
      if (!hasImg(word)) return makeQuestion(word, 'py', pool);
      q.prompt = '看图，选出对应的词'; q.img = imgUrl(word);
      q.opts = qOpts(word, choices); q.answer = word;
      q.why = (d.img || {}).cap || (word + ' · ' + pinyinOf(word));
    } else if (mode === 'mean') {
      q.prompt = '哪个词的意思是：' + enOf(word);
      q.opts = qOpts(word, choices); q.answer = word;
      q.why = word + ' · ' + pinyinOf(word) + ' · ' + enOf(word);
    } else if (mode === 'cloze') {
      var ex = (d.ex || []).filter(function (x) { return x.zh.split(' ').indexOf(word) >= 0; })[0];
      if (!ex) return makeQuestion(word, 'py', pool);
      q.prompt = '选词填空：' + ex.zh.split(' ').map(function (t) { return t === word ? '____' : t; }).join(' ');
      q.opts = qOpts(word, choices); q.answer = word;
      q.why = ex.py + ' — ' + ex.en;
    } else if (mode === 'order') {
      var od = (d.drill || []).filter(function (x) { return x.t === 'order'; })[0];
      if (!od) return makeQuestion(word, 'cloze', pool);
      q.prompt = '连词成句' + (od.en ? '：' + od.en : '');
      q.order = shuffle(od.words); q.answer = od.a;
      q.why = od.alt ? ('也可以说：' + od.alt) : ('正确句子：' + od.a);
    }
    return q;
  }
  function startPractice(mode, scope, lesson, count, words, homeworkId) {
    var pool;
    if (words && words.length) pool = words.slice();
    else if (scope === 'wrong') {
      pool = Object.keys(S.wrong).filter(function (w) { return IDX[w] != null; });
      if (!pool.length) { toast('错词本还是空的，先做几道练习吧'); go('/practice'); return; }
    } else if (scope === 'known') {
      pool = LIST.filter(function (r) { return (S.status[r[0]] || {}).s === 'known'; }).map(function (r) { return r[0]; });
      if (!pool.length) { toast('还没有已掌握的词'); return; }
    } else pool = lessonWords(lesson || 1);

    var qs = [], chosen = shuffle(pool).slice(0, count || 10);
    if (chosen.length < 3) chosen = shuffle(pool).concat(lessonWords(1)).slice(0, 6);
    chosen.forEach(function (w, i) {
      var m = mode === 'mix' ? MODES[i % MODES.length].k : mode;
      var q = makeQuestion(w, m, pool);
      if (q.opts && q.opts.filter(function (o) { return o === q.answer; }).length !== 1) q = makeQuestion(w, 'py', pool);
      qs.push(q);
    });
    UI.practice = { mode: mode, scope: scope, lesson: lesson || 1, qs: qs, idx: 0, answered: null, finished: false, homeworkId: homeworkId || null, score: 0, wrong: [] };
    if (route().view !== 'practice') go('/practice'); else render();
  }
  function viewPractice() {
    var P = UI.practice;
    if (!P) {
      return '<section class="card"><header><h2>分层练习</h2><span class="sub">Practice</span></header>' +
        '<p class="hint">选一种练习方式。所有题目都从 HSK1 的 300 词和例句自动生成，做错的词会自动进入错词本。</p>' +
        '<h3>练习方式</h3><div class="optbar" id="modeBar">' + MODES.map(function (m, i) {
          return '<button data-mode="' + m.k + '" class="' + (i === 0 ? 'on' : '') + '">' + m.n + '</button>';
        }).join('') + '<button data-mode="mix">混合练习</button></div>' +
        '<div class="code-row"><label>范围：<select id="pScope">' +
        '<option value="lesson">本课词汇</option><option value="all">全部 300 词</option>' +
        '<option value="wrong">错词本</option><option value="known">已掌握复习</option></select></label>' +
        '<label>课次：<select id="pLesson">' + LESSONS.map(function (_, i) { return '<option value="' + (i + 1) + '">第 ' + (i + 1) + ' 课</option>'; }).join('') + '</select></label>' +
        '<label>题数：<select id="pCount"><option>6</option><option selected>10</option><option>15</option><option>20</option></select></label>' +
        '<button class="btn terra" data-act="start-practice">开始练习</button></div></section>';
    }
    if (P.finished) {
      var pct = Math.round(P.score / P.qs.length * 100);
      return '<div class="quiz-wrap"><section class="card"><div class="result">' +
        '<div class="big">' + pct + '%</div><h2>答对 ' + P.score + ' / ' + P.qs.length + ' 题</h2>' +
        '<p>' + (pct >= 90 ? '很好，这个词库已经很熟了。' : (pct >= 60 ? '不错，把错的词再复习一遍就更好了。' : '别急，错的词已经放进错词本，明天再来一次。')) + '</p>' +
        (P.wrong.length ? '<div class="wrong-list">' + P.wrong.map(function (w) { return '<a href="#/learn/' + encodeURIComponent(w) + '">' + esc(w) + '</a>'; }).join('') + '</div>' : '') +
        (P.homeworkId ? '<p class="hint">作业已提交，成绩已记录到"我的作业"。</p>' : '') +
        '<div class="hero-actions" style="justify-content:center"><button class="btn terra" data-act="again-practice">再来一组</button>' +
        '<a class="btn ghost" href="#/' + (P.homeworkId ? 'homework' : 'home') + '">' + (P.homeworkId ? '回到作业' : '回到首页') + '</a></div>' +
        '</div></section></div>';
    }
    var q = P.qs[P.idx], done = P.answered;
    var html = '<div class="quiz-wrap"><div class="quiz-head"><span class="hint">第 ' + (P.idx + 1) + ' / ' + P.qs.length + ' 题</span>' +
      '<span class="qbar"><i style="width:' + (P.idx / P.qs.length * 100) + '%"></i></span>' +
      '<button class="btn ghost sm" data-act="quit-practice">退出</button></div><section class="quiz-card">' +
      '<span class="qtype">' + esc(q.type) + (q.word ? ' · ' + esc(q.word) : '') + '</span>';
    if (q.img) html += '<img class="qpic" src="' + esc(q.img) + '" alt="题目图片">';
    if (q.audio) html += '<div style="margin:12px 0"><button class="play main" data-act="say" data-w="' + esc(q.audio) + '">' + ico('sound', 16) + '再听一遍</button></div>';
    html += '<div class="qprompt">' + esc(q.prompt) + '</div>';
    if (q.order) {
      html += '<div class="slot" id="qSlot"></div><div class="bank" id="qBank">' +
        q.order.map(function (w, i) { return '<button class="wchip" data-chip="' + i + '">' + esc(w) + '</button>'; }).join('') + '</div>' +
        '<div class="qacts"><button class="btn" data-act="check-order">检查</button><button class="btn ghost" data-act="reset-order">重来</button>' +
        (done ? '<span class="verdict ' + (done.ok ? 'ok' : 'no') + '">' + (done.ok ? '答对了' : '答错了，看一下正确答案') + '</span>' : '') + '</div>';
    } else {
      html += '<div class="qopts">' + q.opts.map(function (o, i) {
        var cls = '';
        if (done) { if (o === q.answer) cls = ' right'; else if (i === done.i) cls = ' wrong'; }
        return '<button class="opt' + cls + '" data-opt="' + i + '"><span class="key">' + 'ABCD'[i] + '</span>' + esc(o) + '</button>';
      }).join('') + '</div>';
    }
    if (done) {
      html += '<div class="qwhy">' + (done.ok ? '答对了。' : '正确答案：' + esc(q.answer) + '。') + ' ' + esc(q.why) + '</div>' +
        '<div class="qacts"><button class="btn terra" data-act="next-q">' + (P.idx === P.qs.length - 1 ? '查看结果' : '下一题') + '</button></div>';
    }
    html += '</section></div>';
    return html;
  }
  function answerQuestion(i) {
    var P = UI.practice; if (!P || P.answered) return;
    var q = P.qs[P.idx], chosen = q.opts[i], ok = chosen === q.answer;
    P.answered = { i: i, ok: ok };
    if (ok) P.score++; else if (P.wrong.indexOf(q.word) < 0) P.wrong.push(q.word);
    recordAnswer(q.word, q.mode, ok);
    render();
  }
  function finishPractice() {
    var P = UI.practice;
    if (P.homeworkId) {
      S.assignments.forEach(function (a) {
        if (a.id === P.homeworkId) {
          a.done = true; a.score = P.score; a.total = P.qs.length; a.date = today();
          a.wrong = P.wrong.slice();
        }
      });
      save();
    }
    P.finished = true; render();
  }

  /* ---------- 错词本 ---------- */
  function viewWrong() {
    var ws = Object.keys(S.wrong).filter(function (w) { return IDX[w] != null; })
      .sort(function (a, b) { return (S.wrong[b].count || 0) - (S.wrong[a].count || 0); });
    var c = counts();
    var html = '<section class="card"><header><h2>错词本</h2><span class="sub">My mistakes</span>' +
      '<span class="right">共 ' + ws.length + ' 词 · 今天该复习 ' + c.due + ' 词</span></header>' +
      '<p class="hint">做错的词会自动收进这里。复习答对以后，可以把它移出去。</p>' +
      (ws.length ? '<div class="hero-actions"><button class="btn terra" data-act="review-wrong">开始复习错词</button>' +
        '<a class="btn ghost" href="#/practice">换一种练习方式</a></div>' : '') + '</section>';
    if (!ws.length) return html + '<section class="card"><div class="empty">错词本是空的，说明最近做得不错。做一组练习试试吧。</div></section>';
    html += '<section class="card"><header><h2>全部错词</h2></header><div class="word-tiles">' +
      ws.map(function (w) {
        var x = S.wrong[w];
        return '<div class="tile" style="position:relative"><a href="#/learn/' + encodeURIComponent(w) + '" style="text-decoration:none;display:block">' +
          '<span class="hz">' + esc(w) + '</span><span class="py">' + esc(pinyinOf(w)) + '</span></a>' +
          '<small style="color:var(--terra)">错 ' + x.count + ' 次</small>' +
          '<button class="mini" data-act="remove-wrong" data-w="' + esc(w) + '" style="display:block;margin:5px auto 0">已掌握</button></div>';
      }).join('') + '</div></section>';
    return html;
  }

  /* ---------- 游戏 ---------- */
  var GAMES = [
    { k: 'flash', n: '闪卡', d: '看图、看字、听音，翻面看答案。认识的和还不会的分开练。', tag: '全班 · 热身' },
    { k: 'quest', n: '闯关寻宝', d: '答对一题打开宝箱拿星星，解锁下一关；答错由下一队抢答。', tag: '分队 · 闯关' },
    { k: 'tug', n: '拔河大赛', d: '两队同时答题，题型难度相同，答对把绳子拉过来一格。', tag: '两队 · 对战' },
    { k: 'memory', n: '翻牌配对', d: '翻两张牌，汉字配图片或拼音，配对成功得星并朗读。', tag: '分队 · 记忆' },
    { k: 'mole', n: '听音打地鼠', d: '听读音，打出举着这个词的小老鼠。每队 30 秒。', tag: '分队 · 听力' }
  ];
  function viewGames() {
    var lesson = UI.gameLesson || 1;
    var words = lessonWords(lesson).join(',');
    return '<section class="card"><header><h2>游戏乐园</h2><span class="sub">Games</span></header>' +
      '<p class="hint">用教师端同一套词和音频自动生成题目。选择课次后打开游戏，游戏在新窗口运行，不影响这里的进度。</p>' +
      '<div class="code-row"><label>选择词库：<select id="gLesson">' + LESSONS.map(function (_, i) {
        return '<option value="' + (i + 1) + '"' + (i + 1 === lesson ? ' selected' : '') + '>第 ' + (i + 1) + ' 课（10 词）</option>';
      }).join('') + '</select></label><button class="btn" data-act="set-glesson">应用</button></div></section>' +
      '<div class="grid">' + GAMES.map(function (g) {
        return '<section class="card third"><header><h2>' + esc(g.n) + '</h2><span class="sub">' + esc(g.tag) + '</span></header>' +
          '<p style="color:var(--ink-2);min-height:70px">' + esc(g.d) + '</p>' +
          '<button class="btn" data-act="open-game" data-g="' + g.k + '">打开游戏' + ico('next', 15) + '</button></section>';
      }).join('') + '</div>';
  }

  /* ---------- 作业 ---------- */
  function parseCode(code) {
    var m = String(code || '').trim().match(/^L?(\d{1,2})\s*[-–—]\s*(\d{1,2})\s*[-–—]\s*(\d{4}-\d{2}-\d{2})$/i);
    if (!m) return null;
    var n = +m[1], c = +m[2], d = m[3];
    if (n < 1 || n > 30 || c < 3 || c > 20) return null;
    return { lesson: n, count: c, due: d };
  }
  /* 领取作业：成功返回 true。quiet 时（从链接领取）重复领取不提示错误 */
  function claimCode(code, quiet) {
    var p = parseCode(code);
    if (!p) { toast('作业码格式不对，正确格式如 1-10-2026-12-31'); return false; }
    var dup = S.assignments.filter(function (x) { return x.lesson === p.lesson && x.count === p.count && x.due === p.due; })[0];
    if (dup) { if (!quiet) toast('这份作业已经领取过了'); return false; }
    S.assignments.push({ id: Date.now(), lesson: p.lesson, count: p.count, due: p.due, done: false, date: '' });
    save(); toast('作业已领取：第 ' + p.lesson + ' 课 · ' + p.count + ' 题');
    return true;
  }
  function viewHomework() {
    var html = '<section class="card"><header><h2>我的作业</h2><span class="sub">Homework</span></header>' +
      '<p class="hint">老师会把作业码发给你，格式是"课号-题数-截止日期"，例如 <b>1-10-2026-12-31</b>。输入后就能领取作业。</p>' +
      '<div class="code-row"><input id="hwCode" type="text" placeholder="输入作业码，例如 1-10-2026-12-31"><button class="btn terra" data-act="claim-hw">领取作业</button></div></section>';
    if (!S.assignments.length) return html + '<section class="card"><div class="empty">还没有作业。输入老师给的作业码领取吧。</div></section>';
    html += '<section class="card"><header><h2>作业列表</h2><span class="sub">共 ' + S.assignments.length + ' 份</span></header>';
    S.assignments.slice().reverse().forEach(function (a) {
      var status = a.done ? 'done' : 'todo';
      html += '<div class="hw ' + (a.done ? 'done' : '') + '"><div class="ic">第' + a.lesson + '课</div>' +
        '<div class="b"><b>第 ' + a.lesson + ' 课 · ' + a.count + ' 题</b>' +
        '<small>截止 ' + esc(a.due) + (a.done ? ' · 成绩 ' + a.score + '/' + a.total + ' · 提交于 ' + esc(a.date) : '') + '</small></div>' +
        '<div><span class="status ' + status + '">' + (a.done ? '已完成' : '待完成') + '</span> ' +
        '<button class="btn sm" data-act="start-hw" data-id="' + a.id + '">' + (a.done ? '再做一次' : '开始作业') + '</button></div></div>';
    });
    return html + '</section>';
  }

  /* ---------- 报告 ---------- */
  function viewReport() {
    var c = counts(), st = S.stats, acc = st.answers ? Math.round(st.correct / st.answers * 100) : 0;
    var days = [], d = new Date();
    for (var i = 6; i >= 0; i--) {
      var x = new Date(); x.setDate(d.getDate() - i);
      var key = x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate());
      var rec = st.days[key] || { n: 0, c: 0 };
      days.push({ key: key, n: rec.n, label: (x.getMonth() + 1) + '/' + x.getDate() });
    }
    var max = Math.max(1, days.reduce(function (a, b) { return Math.max(a, b.n); }, 0));
    var types = Object.keys(st.byType).filter(function (k) { return st.byType[k].a; });
    var html = '<section class="card"><header><h2>学习报告</h2><span class="sub">My progress</span><span class="right">数据只保存在这台设备上</span></header>' +
      '<div class="stats">' +
      '<div class="stat"><b>' + c.known + '</b><span>已掌握 / 300 词</span></div>' +
      '<div class="stat"><b>' + acc + '%</b><span>练习正确率</span></div>' +
      '<div class="stat"><b>' + st.answers + '</b><span>累计答题</span></div>' +
      '<div class="stat"><b>' + (S.streak || 0) + '</b><span>连续学习天数</span></div></div></section>';
    html += '<div class="grid" style="margin-top:18px"><section class="card half"><header><h2>最近 7 天</h2><span class="sub">Activity</span></header>' +
      '<div class="bars">' + days.map(function (x) {
        return '<div class="barcol"><i style="height:' + Math.max(3, x.n / max * 110) + 'px"></i><small>' + x.label + '</small></div>';
      }).join('') + '</div><div class="legend"><span>每天答题数量</span><span>已掌握 ' + c.known + '</span><span>错词 ' + Object.keys(S.wrong).length + '</span></div></section>' +
      '<section class="card half"><header><h2>掌握度分布</h2><span class="sub">Words</span></header>' +
      meter('已掌握', c.known, 300, 'var(--ok)') + meter('学习中', c.learning, 300, 'var(--gold)') +
      meter('还不会', c.unknown, 300, 'var(--terra)') + meter('未开始', 300 - c.started, 300, 'var(--sage)') +
      '</section></div>';
    html += '<section class="card"><header><h2>各题型正确率</h2><span class="sub">By exercise type</span></header>' +
      (types.length ? types.map(function (k) {
        var t = st.byType[k], p = Math.round(t.c / t.a * 100);
        return '<div class="meter"><div class="mt"><b>' + esc(modeName(k)) + '</b><span>' + p + '%（' + t.c + '/' + t.a + '）</span></div>' +
          '<div class="mb"><i style="width:' + p + '%;background:' + (p >= 80 ? 'var(--ok)' : (p >= 60 ? 'var(--gold)' : 'var(--terra)')) + '"></i></div></div>';
      }).join('') : '<div class="empty">还没有答题记录</div>') + '</section>';
    if (S.assignments.length) {
      html += '<section class="card"><header><h2>作业成绩</h2></header>' + S.assignments.slice().reverse().map(function (a) {
        return '<div class="hw ' + (a.done ? 'done' : '') + '"><div class="ic">' + (a.done ? a.score + '/' + a.total : '待做') + '</div>' +
          '<div class="b"><b>第 ' + a.lesson + ' 课作业</b><small>' + esc(a.due) + (a.date ? ' · ' + esc(a.date) : '') + '</small></div>' +
          '<span class="status ' + (a.done ? 'done' : 'todo') + '">' + (a.done ? '已提交' : '待完成') + '</span></div>';
      }).join('') + '</section>';
    }
    return html;
  }
  function meter(label, val, total, color) {
    var p = Math.round(val / total * 100);
    return '<div class="meter"><div class="mt"><b>' + label + '</b><span>' + val + ' 词</span></div>' +
      '<div class="mb"><i style="width:' + p + '%;background:' + color + '"></i></div></div>';
  }

  /* ---------- 搜索 ---------- */
  function doSearch(q) {
    q = String(q || '').trim().toLowerCase().replace(/\s+/g, '');
    var box = $('results');
    if (!q) { box.hidden = true; return; }
    var res = LIST.filter(function (r) {
      return r[0].toLowerCase().indexOf(q) >= 0 ||
        r[1].toLowerCase().replace(/\s+/g, '').indexOf(q) >= 0 ||
        r[3].toLowerCase().indexOf(q) >= 0;
    }).slice(0, 12);
    if (!res.length) { box.innerHTML = '<div class="res-empty">没有找到相关词</div>'; box.hidden = false; return; }
    box.innerHTML = res.map(function (r) {
      var st = (S.status[r[0]] || {}).s;
      return '<a class="res" href="#/learn/' + encodeURIComponent(r[0]) + '"><span class="hz">' + esc(r[0]) + '</span>' +
        '<span><span class="py">' + esc(r[1]) + '</span><span class="en">' + esc(r[3]) + '</span></span>' +
        '<span class="tag ' + (st === 'known' ? 'done' : '') + '">' + (st === 'known' ? '已掌握' : (st === 'learning' ? '学习中' : (st === 'unknown' ? '不会' : '未学'))) + '</span></a>';
    }).join('');
    box.hidden = false;
  }

  /* ---------- 事件 ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target;
    var selfBtn = t.closest && t.closest('[data-s]');
    var tabBtn = t.closest && t.closest('[data-tab]');
    var modeBtn = t.closest && t.closest('[data-mode]');
    var optBtn = t.closest && t.closest('[data-opt]');
    if (selfBtn) {
      assess(UI.currentWord, selfBtn.getAttribute('data-s'));
      toast('已记录，下次复习时间已安排'); render(); return;
    }
    if (tabBtn) { UI.learnTab = tabBtn.getAttribute('data-tab'); render(); return; }
    if (modeBtn) {
      var bsMode = document.querySelectorAll('#modeBar button');
      for (var mi = 0; mi < bsMode.length; mi++) bsMode[mi].classList.remove('on');
      modeBtn.classList.add('on'); return;
    }
    if (optBtn) { answerQuestion(+optBtn.getAttribute('data-opt')); return; }
    var a = t.closest && t.closest('[data-act]');
    if (a) {
      var act = a.getAttribute('data-act'), w = a.getAttribute('data-w'), P = UI.practice;
      if (act === 'say') playAudio(w);
      else if (act === 'say-slow') playAudio(w, .7);
      else if (act === 'say-ex') {
        var ex = (WORDS[w] || {}).ex || [];
        playAudio(ex.length ? ex[0].zh : w);
      } else if (act === 'say-text') {
        var exs = (WORDS[UI.currentWord] || {}).ex || [];
        var x = exs[+a.getAttribute('data-i')];
        if (x) playAudio(x.zh);
      } else if (a.getAttribute('data-s')) {
        assess(UI.currentWord, a.getAttribute('data-s')); toast('已记录，下次复习时间已安排'); render();
      } else if (a.getAttribute('data-tab')) {
        UI.learnTab = a.getAttribute('data-tab'); render();
      } else if (act === 'toggle-py') {
        $('main').classList.toggle('hide-py');
      } else if (act === 'toggle-en') {
        $('main').classList.toggle('hide-en');
      } else if (act === 'anim' || act === 'quiz-w') {
        var wr = UI.writers[+a.getAttribute('data-i')];
        if (wr) { if (act === 'anim') wr.animateCharacter(); else wr.quiz(); }
      } else if (act === 'prev-word' || act === 'next-word') {
        var i = IDX[UI.currentWord] + (act === 'prev-word' ? -1 : 1);
        i = Math.max(0, Math.min(LIST.length - 1, i));
        go('/learn/' + encodeURIComponent(LIST[i][0]));
      } else if (act === 'lesson-quiz') {
        startPractice('mix', 'lesson', +a.getAttribute('data-n'), 6);
      } else if (a.getAttribute('data-mode')) {
        var bs = document.querySelectorAll('#modeBar button');
        for (var i = 0; i < bs.length; i++) bs[i].classList.remove('on');
        a.classList.add('on');
      } else if (act === 'start-practice') {
        var m = document.querySelector('#modeBar button.on');
        startPractice(m ? m.getAttribute('data-mode') : 'py', $('pScope').value, +$('pLesson').value, +$('pCount').value);
      } else if (a.getAttribute('data-opt') != null) {
        answerQuestion(+a.getAttribute('data-opt'));
      } else if (act === 'reset-order') {
        var q = P.qs[P.idx], slot = $('qSlot'), bank = $('qBank');
        if (slot && bank) {
          slot.innerHTML = '';
          Array.prototype.forEach.call(bank.children, function (c) { c.classList.remove('used'); });
        }
      } else if (act === 'check-order') {
        var q = P.qs[P.idx], slot = $('qSlot');
        if (!q || !slot || P.answered) return;
        var got = Array.prototype.map.call(slot.children, function (c) { return c.textContent; }).join('');
        var ok = norm(got) === norm(q.answer);
        P.answered = { ok: ok };
        if (ok) P.score++; else if (P.wrong.indexOf(q.word) < 0) P.wrong.push(q.word);
        recordAnswer(q.word, q.mode, ok); render();
      } else if (act === 'next-q') {
        if (P.idx === P.qs.length - 1) finishPractice();
        else { P.idx++; P.answered = null; render(); }
      } else if (act === 'again-practice') {
        startPractice(P.mode, P.scope, P.lesson, P.qs.length, null, P.homeworkId);
      } else if (act === 'quit-practice') {
        UI.practice = null; go('/home');
      } else if (act === 'review-wrong') {
        startPractice('mix', 'wrong', 1, 10);
      } else if (act === 'remove-wrong') {
        delete S.wrong[w]; save(); toast('已从错词本移除'); render();
      } else if (act === 'set-glesson') {
        UI.gameLesson = +$('gLesson').value; render();
      } else if (act === 'open-game') {
        var gk = a.getAttribute('data-g');
        var gm = GAMES.filter(function (x) { return x.k === gk; })[0];
        $('gmTitle').textContent = gm ? gm.n : '游戏';
        var ws = lessonWords(UI.gameLesson || 1).join(',');
        $('gameFrame').src = 'games.html?g=' + gk + '&w=' + encodeURIComponent(ws);
        $('gameModal').hidden = false;
        $('side').classList.remove('open');
        $('scrim').classList.remove('on');
      } else if (act === 'close-game') {
        $('gameModal').hidden = true;
        $('gameFrame').src = '';
      } else if (act === 'claim-hw') {
        if (claimCode($('hwCode').value)) render();
      } else if (act === 'start-hw') {
        var id = +a.getAttribute('data-id');
        var as = S.assignments.filter(function (x) { return x.id === id; })[0];
        if (as) startPractice('mix', 'lesson', as.lesson, as.count, lessonWords(as.lesson), id);
      }
      return;
    }
    if (t.closest && t.closest('#qBank [data-chip]')) {
      var chip = t.closest('#qBank [data-chip]');
      if (UI.practice && UI.practice.answered) return;
      chip.classList.add('used');
      $('qSlot').appendChild(chip.cloneNode(true));
      return;
    }
    if (t.closest && t.closest('#qSlot [data-chip]')) {
      var c2 = t.closest('#qSlot [data-chip]');
      if (UI.practice && UI.practice.answered) return;
      c2.remove();
      var bank = $('qBank');
      if (bank) {
        var orig = Array.prototype.filter.call(bank.children, function (b) { return b.textContent === c2.textContent && b.classList.contains('used'); })[0];
        if (orig) orig.classList.remove('used');
      }
      return;
    }
    if (t.closest && t.closest('#results a')) { $('results').hidden = true; return; }
    if (t.closest && t.closest('#listFilter button')) {
      UI.filter = t.closest('#listFilter button').getAttribute('data-f');
      var bs2 = document.querySelectorAll('#listFilter button');
      for (var j = 0; j < bs2.length; j++) bs2[j].classList.toggle('on', bs2[j] === t.closest('#listFilter button'));
      renderSide(route().view);
      return;
    }
    if (t.closest && t.closest('#menuBtn')) {
      $('side').classList.toggle('open'); $('scrim').classList.toggle('on'); return;
    }
    if (t.id === 'scrim') { $('side').classList.remove('open'); $('scrim').classList.remove('on'); return; }
    if (!t.closest || !t.closest('#searchBox')) $('results').hidden = true;
  });
  document.addEventListener('input', function (e) { if (e.target && e.target.id === 'q') doSearch(e.target.value); });
  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
      e.preventDefault(); $('q').focus();
    }
    if (e.key === 'Enter' && e.target && e.target.id === 'hwCode') { if (claimCode(e.target.value)) render(); return; }
    if (e.key === 'Escape') {
      $('results').hidden = true;
      $('side').classList.remove('open');
      $('scrim').classList.remove('on');
      if (!$('gameModal').hidden) { $('gameModal').hidden = true; $('gameFrame').src = ''; }
    }
  });
  window.addEventListener('hashchange', render);

  try { localStorage.setItem('h1-mode', 'student'); } catch (e) {}
  render();
})();

