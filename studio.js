/* HSK1 教学参考 · 词汇篮 → 课件（网页放映 / PPTX）+ 练习（本地快速生成 / AI 生成）
   依赖：data/*.js（H1_LIST, H1_WORDS, HSK_STROKES）、vendor/hanzi-writer.min.js、vendor/pptxgen.bundle.js、vendor/gifenc.js
   AI：Anthropic TypeScript SDK（浏览器直连，key 由老师自己填写，只保存在本浏览器）。 */
(function () {
  'use strict';
  var LIST = window.H1_LIST || [], WORDS = window.H1_WORDS || {}, STROKES = window.HSK_STROKES || {};
  var IDX = {}; LIST.forEach(function (r, i) { IDX[r[0]] = i; });
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var L = window.L || function (s, v) { return v ? s.replace(/\{(\w+)\}/g, function (m, k) { return v[k] != null ? v[k] : m; }) : s; };
  var gloss = function (r) { return L.gloss ? L.gloss(r) : r[3]; };
  var speak = function (t, r) { if (window.H1speak) window.H1speak(t, r); };
  var toast = function (m) { if (window.H1toast) window.H1toast(m); else alert(m); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(a, n) { return shuffle(a).slice(0, n); }
  var HSK1_CHARS = new Set(LIST.map(function (r) { return r[0]; }).join('').split(''));
  function badChars(s) { var out = []; (String(s).match(/[㐀-鿿]/g) || []).forEach(function (c) { if (!HSK1_CHARS.has(c) && out.indexOf(c) < 0) out.push(c); }); return out; }
  var POS = { '名': '名词 noun', '动': '动词 verb', '形': '形容词 adj.', '副': '副词 adv.', '数': '数词 numeral', '量': '量词 measure word', '代': '代词 pronoun', '助': '助词 particle', '介': '介词 prep.', '连': '连词 conj.', '叹': '叹词 interj.' };
  function posText(w) {
    var d = WORDS[w]; if (d && d.pos && d.pos.length) return d.pos.map(function (p) { return p[0] + ' ' + (p[1] || ''); }).join(' · ');
    var row = LIST[IDX[w]]; return row[2].replace(/[（）]/g, '').split('、').filter(Boolean).map(function (p) { return POS[p] || p; }).join(' · ') || '短语 phrase';
  }
  var ICON_PLAY = '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>';
  var ICON_BASKET = '<svg viewBox="0 0 24 24" width="19" height="19"><path d="M3 10h18l-1.8 9.2a2 2 0 01-2 1.6H6.8a2 2 0 01-2-1.6L3 10z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M8 10l3.2-6M16 10l-3.2-6M9 14v3M12 14v3M15 14v3" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>';

  /* =====================================================================
     1. 词汇篮
     ===================================================================== */
  var cart = store.get('h1ref-cart', []).filter(function (w) { return IDX[w] != null; });
  var current = null;
  function saveCart() { store.set('h1ref-cart', cart); paintCounts(); if (!$('studio').hidden) { renderCart(); if (tab === 'deck') renderThumbs(); } }
  function addWords(ws) { var n = 0; ws.forEach(function (w) { if (IDX[w] != null && cart.indexOf(w) < 0) { cart.push(w); n++; } }); saveCart(); return n; }
  function toggleWord(w) { var i = cart.indexOf(w); if (i >= 0) cart.splice(i, 1); else cart.push(w); saveCart(); return i < 0; }
  function parseInput(s) {
    var out = [], bad = [];
    s.split(/[\s,，、;；]+/).forEach(function (t) {
      if (!t) return;
      var m = t.match(/^(\d+)[-–~～到](\d+)$/);
      if (m) { var a = +m[1], b = +m[2]; if (a > b) { var x = a; a = b; b = x; } for (var i = Math.max(1, a); i <= Math.min(LIST.length, b); i++) out.push(LIST[i - 1][0]); }
      else if (/^\d+$/.test(t)) { if (LIST[+t - 1]) out.push(LIST[+t - 1][0]); else bad.push(t); }
      else if (IDX[t] != null) out.push(t);
      else bad.push(t);
    });
    return { words: out, bad: bad };
  }
  function paintCounts() {
    var n = cart.length;
    if ($('cartN')) $('cartN').textContent = n;
    document.querySelectorAll('.st-tabs .cnt').forEach(function (el) { el.textContent = n; });
    var b = document.querySelector('#main .cart-add');
    if (b) { var on = cart.indexOf(b.dataset.cartToggle) >= 0; b.classList.toggle('in', on); b.innerHTML = ICON_BASKET + ' ' + L(on ? '已在词汇篮' : '加入词汇篮'); }
  }

  /* 顶栏按钮 + 词页按钮 */
  (function () {
    var top = document.querySelector('.top'), prog = $('progress');
    var btn = document.createElement('button');
    btn.className = 'cart-btn'; btn.id = 'cartBtn'; btn.title = L('词汇篮：做课件、出练习');
    btn.innerHTML = ICON_BASKET + '<span class="lbl">' + L('词汇篮') + '</span><b id="cartN">0</b>';
    top.insertBefore(btn, prog);
    btn.addEventListener('click', function () { openStudio(cart.length ? 'deck' : 'cart'); });
  })();
  document.addEventListener('h1:render', function (e) {
    current = e.detail.word;
    var a = document.querySelector('#main .hero .audio');
    if (a) a.insertAdjacentHTML('beforeend', '<button class="play cart-add" data-cart-toggle="' + esc(current) + '"></button>');
    paintCounts();
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-cart-toggle]'); if (!b) return;
    var w = b.dataset.cartToggle, added = toggleWord(w);
    toast(added ? L('已加入词汇篮：{w}（共 {n} 个）', { w: w, n: cart.length }) : L('已从词汇篮移除：{w}', { w: w }));
  });

  /* =====================================================================
     2. 工作台（词汇篮 / 课件 / 练习）
     ===================================================================== */
  var tab = 'cart';
  var deck = Object.assign({ tpl: 'ink', accent: '', title: '', parts: {} }, store.get('h1ref-deck', {}));
  deck.parts = Object.assign({ cover: true, warm: true, word: true, stroke: true, use: true, gPic: true, gCloze: true, gTrans: true, review: true, dialog: false, reading: false, syn: true, flash: false, games: true }, deck.parts);
  var EXT = [
    ['blank', '选词填空', 'Fill in the blank', 5],
    ['listen', '听力选择', 'Listening', 5],
    ['translate', '翻译', 'Translation', 5],
    ['read', '阅读理解', 'Reading', 2],
    ['order', '连词成句', 'Word order', 5],
    ['match', '连线：词—拼音—意思', 'Matching', 8]
  ];
  var exCfg = Object.assign({ on: { blank: true, listen: true, translate: true, read: false, order: true, match: false }, n: {}, dir: 'mix', note: '' }, store.get('h1ref-excfg', {}));
  EXT.forEach(function (t) { if (!exCfg.n[t[0]]) exCfg.n[t[0]] = t[3]; });
  var saveDeck = function () { store.set('h1ref-deck', deck); };
  var saveEx = function () { store.set('h1ref-excfg', exCfg); };

  /* 小标题：中文界面副标题是英文；英文 / 越南语界面副标题显示中文 */
  function H3(zh, en) { return '<h3>' + L(zh) + ' <small' + (L.lang === 'zh' ? '' : ' lang="zh"') + '>' + (L.lang === 'zh' ? en : zh) + '</small></h3>'; }
  var studio = document.createElement('div');
  studio.className = 'studio'; studio.id = 'studio'; studio.hidden = true;
  studio.innerHTML =
    '<div class="st-panel">' +
    '<header class="st-head"><div class="st-tabs">' +
    '<button data-tab="cart">' + L('词汇篮') + ' <b class="cnt">0</b></button><button data-tab="deck">' + L('课件 · 放映 / PPT') + '</button><button data-tab="ex">' + L('练习 · 出题') + '</button></div>' +
    '<span class="sp"></span><button class="st-chat" data-act="chat">' + L('教学助手') + '</button><button class="st-ai" data-act="ai-open" title="' + L('选择 AI 服务，填写你自己的 API key') + '">' + L('AI 设置') + '<i class="dot"></i></button>' +
    '<button class="icon-btn st-x" data-act="close" aria-label="' + L('关闭') + '">✕</button></header>' +
    '<div class="st-body">' +
    /* 词汇篮 */
    '<section class="pane" data-pane="cart">' +
    '<div class="cart-tools"><input id="cartIn" type="text" autocomplete="off" placeholder="' + L('输入词语或序号添加，例：爱 爸爸 吃　或　1-20') + '"><button class="btn" data-act="cart-add">' + L('添加') + '</button>' +
    '<button class="btn ghost" data-act="cart-cur">' + L('+ 当前页的词') + '</button><span class="sp"></span><button class="btn ghost" data-act="cart-shuffle">' + L('打乱顺序') + '</button><button class="btn ghost" data-act="cart-clear">' + L('清空') + '</button></div>' +
    '<ol class="cart-list" id="cartList"></ol>' +
    '<div class="cart-next"><button class="btn big" data-tab="deck">' + L('用这些词做课件 →') + '</button><button class="btn big alt" data-tab="ex">' + L('用这些词出练习 →') + '</button></div>' +
    '</section>' +
    /* 课件 */
    '<section class="pane" data-pane="deck" hidden><div class="deck-grid"><aside class="opts">' +
    H3('模板', 'Template') + '<div class="tpls" id="tpls"></div>' +
    H3('主色', 'Accent colour') + '<div class="swatches" id="swatches"></div>' +
    H3('标题', 'Title') + '<input id="deckTitle" type="text" placeholder="' + L('例：第三课 生词') + '">' +
    H3('内容', 'Slides') + '<div class="checks" id="deckParts"></div>' +
    '<div class="go"><button class="btn big" data-act="present">' + L('▶ 网页放映') + '</button><button class="btn big alt" data-act="pptx">' + L('⬇ 下载 PPTX') + '</button><button class="btn big alt" data-act="games">' + L('🎮 游戏乐园') + '</button></div>' +
    '<p class="hint" id="deckHint"></p>' +
    '</aside><div class="thumbs-wrap"><div class="thumbs-head"><b id="deckCount"></b><span>' + L('点击任意一页，从这一页开始放映。') + '</span></div><div class="thumbs" id="thumbs"></div></div></div></section>' +
    /* 练习 */
    '<section class="pane" data-pane="ex" hidden><div class="ex-grid"><aside class="opts">' +
    H3('题型 · 数量', 'Types') + '<div class="extypes" id="exTypes"></div>' +
    '<h3>' + L('给 AI 的要求') + ' <small>' + L('可不填') + '</small></h3><textarea id="exNote" rows="3" placeholder="' + L('例：情境是在饭店点菜；句子再短一点；多练习“几”和“多少”。') + '"></textarea>' +
    '<div class="go"><button class="btn big" data-act="ex-local">' + L('⚡ 快速生成') + '</button><button class="btn big alt" data-act="ex-ai">' + L('✨ AI 生成') + '</button></div>' +
    '<p class="hint">' + L('<b>快速生成</b>：用本站的例句马上出题，不需要 API key。<br><b>AI 生成</b>：用「AI 设置」里选的服务（硅基流动或 Gemini）按你的要求写新题，只用 HSK1 词；几种题型同时生成，边写边显示。用到 HSK1 以外的字会标出来。') + '</p>' +
    '</aside><div class="ex-main"><div class="ex-bar"><label class="tog"><input type="checkbox" id="exAns"> ' + L('显示答案（教师版）') + '</label><span class="sp"></span><span class="stat" id="exStat"></span>' +
    '<button class="btn ghost" data-act="ex-copy">' + L('复制文字') + '</button><button class="btn ghost" data-act="ex-print">' + L('打印 / 存 PDF') + '</button></div>' +
    '<div class="ex-out" id="exOut"><p class="empty">' + L('在左边选好题型和数量，点“快速生成”或“AI 生成”。') + '</p></div></div></div></section>' +
    '</div></div>' +
    /* AI 设置 */
    '<dialog class="ai-dlg" id="aiDlg"><form method="dialog">' +
    '<h3>' + L('AI 设置') + ' <small>' + L('两步：选 AI 服务 → 粘贴 key，网页会马上检查能不能用。') + '</small></h3>' +
    '<div class="fld"><span><b class="stp">1</b>' + L('选 AI 服务') + '</span><div class="pvs" id="aiProv"></div></div>' +
    '<p class="getkey" id="aiGet"></p>' +
    '<label class="fld"><span><b class="stp">2</b>' + L('粘贴 API key') + '</span><span class="keyrow"><input id="aiKey" type="password" autocomplete="off" spellcheck="false" placeholder="' + L('在这里粘贴 API key') + '"><button type="button" class="eye" data-act="ai-eye" title="' + L('显示 / 隐藏') + '">👁</button></span></label>' +
    '<div class="detect" id="aiDetect"></div>' +
    '<label class="row"><input type="checkbox" id="aiRemember"> ' + L('在这台电脑上记住（不勾选：关掉网页就自动清除，更安全）') + '</label>' +
    '<p class="safe" id="aiHint"></p>' +
    '<details class="adv"><summary>' + L('高级：模型') + '</summary>' +
    '<label class="fld">' + L('模型（一般不用改）') + '<input id="aiModelIn" type="text" autocomplete="off" spellcheck="false"></label>' +
    '</details>' +
    '<div class="acts"><button type="button" class="btn ghost" data-act="ai-clear">' + L('删除 key') + '</button><span class="stat" id="aiStat"></span><span class="sp"></span><button type="button" class="btn ghost" data-act="ai-test">' + L('再测一次') + '</button><button class="btn" value="ok">' + L('完成') + '</button></div>' +
    '</form></dialog>';
  document.body.appendChild(studio);

  function openStudio(t) { studio.hidden = false; document.body.classList.add('st-open'); showTab(t || tab); }
  function closeStudio() { studio.hidden = true; document.body.classList.remove('st-open'); }
  function showTab(t) {
    tab = t;
    studio.querySelectorAll('.st-tabs [data-tab]').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === t); });
    studio.querySelectorAll('.pane').forEach(function (p) { p.hidden = p.dataset.pane !== t; });
    if (t === 'cart') renderCart();
    if (t === 'deck') renderDeckOpts();
    if (t === 'ex') renderExOpts();
    paintAi();
  }

  function renderCart() {
    var ol = $('cartList');
    if (!cart.length) { ol.innerHTML = '<li class="empty">' + L('词汇篮是空的。<br>在任意词页点 <b>加入词汇篮</b>，或在上面输入词语 / 序号（如 <b>1-20</b>）。') + '</li>'; return; }
    ol.innerHTML = cart.map(function (w, i) {
      var r = LIST[IDX[w]];
      return '<li><span class="n">' + (i + 1) + '</span><a class="hz" href="#/' + encodeURIComponent(w) + '" lang="zh">' + esc(w) + '</a><span class="py">' + esc(r[1]) + '</span><span class="en">' + esc(gloss(r)) + '</span><span class="no">No. ' + (IDX[w] + 1) + '</span>' +
        '<span class="ops"><button data-mv="-1" data-i="' + i + '" title="' + L('上移') + '">↑</button><button data-mv="1" data-i="' + i + '" title="' + L('下移') + '">↓</button><button data-rm="' + i + '" title="' + L('移除') + '">✕</button></span></li>';
    }).join('');
  }

  studio.addEventListener('click', function (e) {
    var t = e.target, el;
    if (t === studio) return closeStudio();
    if ((el = t.closest('[data-tab]'))) { if (el.dataset.tab !== 'cart' && !cart.length) { toast(L('词汇篮是空的，先加几个词吧。')); return showTab('cart'); } return showTab(el.dataset.tab); }
    if ((el = t.closest('[data-say]'))) return speak(el.dataset.say, parseFloat(el.dataset.rate) || 0);
    if ((el = t.closest('[data-mv]'))) { var i = +el.dataset.i, j = i + +el.dataset.mv; if (j < 0 || j >= cart.length) return; var x = cart[i]; cart[i] = cart[j]; cart[j] = x; return saveCart(); }
    if ((el = t.closest('[data-rm]'))) { cart.splice(+el.dataset.rm, 1); return saveCart(); }
    if ((el = t.closest('.cart-list a.hz'))) { closeStudio(); return; }
    if ((el = t.closest('[data-tpl]'))) { deck.tpl = el.dataset.tpl; deck.accent = ''; saveDeck(); return renderDeckOpts(); }
    if ((el = t.closest('[data-color]'))) { deck.accent = el.dataset.color; saveDeck(); return renderDeckOpts(); }
    if ((el = t.closest('.thumb'))) return present(+el.dataset.i);
    if ((el = t.closest('.eopt'))) { var box = el.parentNode; if (box.classList.contains('done')) return; box.classList.add('done'); el.classList.add(el.dataset.ok === '1' ? 'right' : 'wrong'); var r = box.querySelector('[data-ok="1"]'); if (r) r.classList.add('right'); return; }
    if (!(el = t.closest('[data-act]'))) return;
    switch (el.dataset.act) {
      case 'close': return closeStudio();
      case 'cart-add': return cartAddFromInput();
      case 'cart-cur': if (current) { var n = addWords([current]); toast(n ? L('已加入：{w}', { w: current }) : L('{w} 已经在词汇篮里了', { w: current })); } return;
      case 'cart-shuffle': cart = shuffle(cart); return saveCart();
      case 'cart-clear': if (cart.length && confirm(L('清空词汇篮里的 {n} 个词？', { n: cart.length }))) { cart = []; saveCart(); } return;
      case 'ai-open': return openAi();
      case 'chat': return openChat();
      case 'ai-test': return checkKey();
      case 'ai-redo': return ensureAi(el.dataset.k, true);
      case 'ai-clear': $('aiKey').value = ''; setKey('', false); $('aiRemember').checked = false; showDetect('', ''); return toast(L('已删除这台电脑上的 key'));
      case 'ai-eye': var ki = $('aiKey'); ki.type = ki.type === 'password' ? 'text' : 'password'; return;
      case 'present': return present(0);
      case 'pptx': return exportPptx(el);
      case 'games': return window.open(gameUrl('', true), '_blank');
      case 'ex-local': return makeExercises(false);
      case 'ex-ai': return makeExercises(true);
      case 'ex-copy': return copyEx();
      case 'ex-print': return printEx();
      case 'sec-retry': return retrySection(+el.dataset.s);
    }
  });
  function cartAddFromInput() {
    var inp = $('cartIn'), p = parseInput(inp.value);
    var n = addWords(p.words);
    toast((n ? L('加入了 {n} 个词。', { n: n }) : L('没有新词加入。')) + (p.bad.length ? L(' 找不到：{w}', { w: p.bad.join('、') }) : ''));
    if (!p.bad.length) inp.value = '';
  }
  $('cartIn').addEventListener('keydown', function (e) { if (e.key === 'Enter') cartAddFromInput(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !studio.hidden && !showEl && !$('aiDlg').open) closeStudio(); });

  /* =====================================================================
     3. 课件：风格、配色（全部由主色推导）、装饰、幻灯片模型（英寸，10 × 5.625）
     ===================================================================== */
  var STYLES = {
    ink: { name: '朴物 · 新中式', sub: '米色纸 · 墨色银杏 · 印章', accent: '#a8936b' },
    shop: { name: '复古小铺', sub: '格子纸 · 红票据 · 黑条幅', accent: '#c8382e' },
    panel: { name: '暖调面板', sub: '奶油卡片 · 侧边词表 · 进度环', accent: '#c0643f' },
    farm: { name: '秋日农场', sub: '木框 · 落叶 · 南瓜', accent: '#e8792b' },
    diner: { name: '小餐馆', sub: '红白格桌布 · 挂单卡', accent: '#d8402f' },
    board: { name: '黑板小课堂', sub: '黑板 · 彩色字块 · 小恐龙（小学）', accent: '#4f9a6b' },
    pop: { name: '绿野童趣', sub: '亮色块 · 圆角卡片 · 贴纸（小学 / 初中）', accent: '#8cc63f' },
    bubble: { name: '粉蓝泡泡', sub: '粉蓝配色 · 气球 · 胖胖小鸟（小学）', accent: '#6f9bea' }
  };
  if (deck.tpl === 'note') deck.tpl = 'pop'; if (deck.tpl === 'mag') deck.tpl = 'board';
  if (!STYLES[deck.tpl]) deck.tpl = 'ink';
  var SWATCHES = ['#6f9bea', '#f08fb0', '#4f9a6b', '#8cc63f', '#f5a340', '#a8936b', '#c0643f', '#c8382e', '#e08a3c', '#d08aa0', '#9b7bb0', '#5f87a8', '#6f9a7e', '#3f5d52'];

  /* --- 颜色工具 --- */
  function hexRgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  function rgbHex(a) { return '#' + a.map(function (v) { return ('0' + Math.round(Math.max(0, Math.min(255, v))).toString(16)).slice(-2); }).join(''); }
  function mix(a, b, t) { var x = hexRgb(a), y = hexRgb(b); return rgbHex(x.map(function (v, i) { return v + (y[i] - v) * t; })); }
  function toHsl(hex) {
    var c = hexRgb(hex).map(function (v) { return v / 255; }), mx = Math.max.apply(null, c), mn = Math.min.apply(null, c), l = (mx + mn) / 2, h = 0, s = 0;
    if (mx !== mn) { var d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === c[0] ? (c[1] - c[2]) / d + (c[1] < c[2] ? 6 : 0) : mx === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4; h *= 60; }
    return [h, s, l];
  }
  function fromHsl(h, s, l) { h = ((h % 360) + 360) % 360; var f = function (n) { var k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return rgbHex([f(0), f(8), f(4)].map(function (v) { return v * 255; })); }
  function lum(hex) { var c = hexRgb(hex).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
  function onColor(fill) { return lum(fill) > 0.4 ? '#2a2420' : '#ffffff'; }

  /* 主色 → 整套配色：背景是接近主色的浅色（pastel），卡片、图片框、文字都跟着变 */
  function themeNow(key, accent) {
    var k = key || deck.tpl, st = STYLES[k] || STYLES.ink;
    var a = accent || (key ? '' : deck.accent) || st.accent, hsl = toHsl(a);
    var t = { key: k, name: st.name, accent: a };
    t.at = lum(a) > 0.22 ? mix(a, '#1d1a17', Math.min(0.55, (lum(a) - 0.12) * 1.4)) : a;
    t.bg = mix(a, '#ffffff', 0.84); t.paper = mix(a, '#ffffff', 0.92); t.card = mix(a, '#ffffff', 0.965);
    t.tile = mix(a, '#ffffff', 0.58); t.tile2 = mix(a, '#ffffff', 0.74);
    t.frame = mix(a, '#2b2520', 0.32);
    t.ink = mix(a, '#1d1a17', 0.86); t.ink2 = mix(t.ink, '#ffffff', 0.4);
    t.soft = mix(a, '#ffffff', 0.8); t.grid = mix(a, '#ffffff', 0.55); t.outline = mix(t.ink, '#ffffff', 0.86);
    t.a2 = fromHsl(hsl[0] + 150, Math.min(0.32, hsl[1] * 0.55 + 0.1), 0.44); t.a2soft = mix(t.a2, '#ffffff', 0.8); t.a2dark = mix(t.a2, '#1d1a17', 0.45);
    t.seal = '#b23a2a';
    t.pop = fromHsl(hsl[0] + 180, 0.62, 0.5); t.popSoft = mix(t.pop, '#ffffff', 0.84);
    t.hot = fromHsl(hsl[0] - 70, 0.85, 0.58); t.sky = fromHsl(hsl[0] + 65, 0.55, 0.87); t.sun = '#f6c544'; t.sticky = '#ffe99b'; t.red = '#e8665a';
    t.pink = '#f4a6bd'; t.pinkSoft = '#fde4ec'; t.blueSoft = mix(a, '#ffffff', 0.82);
    t.kid = k === 'board' || k === 'pop' || k === 'bubble';
    if (t.kid) t.ink2 = mix(t.ink, '#ffffff', 0.25);
    t.tag = { ink: t.ink, shop: t.ink, panel: t.accent, farm: t.frame, diner: t.accent, board: '#fde7a6', pop: mix(t.hot, '#1d1a17', 0.2), bubble: mix(a, '#1d2a5a', 0.22) }[k];
    t.tagInk = onColor(t.tag);
    t.onA = onColor(a);
    return t;
  }

  /* --- 背景（canvas；网页和 PPT 共用） --- */
  var bgCache = {};
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; }
  function background(th) {
    var k = th.key + th.accent; if (bgCache[k]) return bgCache[k];
    var S = 160, W = 10 * S, H = 5.625 * S, cv = canvas(W, H), g = cv.getContext('2d'), i, k, x, y;
    g.fillStyle = th.bg; g.fillRect(0, 0, W, H);
    var rnd = seeded(7);
    if (th.key === 'ink') {
      blob(g, W * 0.75, H * 0.2, W * 0.5, th.paper);
      for (i = 0; i < 26000; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(40,30,20,.05)' : 'rgba(255,255,255,.35)'; g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 1.6, 1 + rnd() * 1.6); }
      g.strokeStyle = 'rgba(60,45,30,.06)'; g.lineWidth = 1;
      for (i = 0; i < 160; i++) { x = rnd() * W; y = rnd() * H; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + rnd() * 40 - 20, y + rnd() * 40 - 20, x + rnd() * 70 - 35, y + rnd() * 70 - 35); g.stroke(); }
    } else if (th.key === 'shop') {
      g.fillStyle = th.paper; g.fillRect(0, 0, W, H);
      g.strokeStyle = th.grid; g.globalAlpha = 0.45; g.lineWidth = 1;
      for (x = 0; x < W; x += S * 0.2) { g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, H); g.stroke(); }
      for (y = 0; y < H; y += S * 0.2) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); g.stroke(); }
      g.globalAlpha = 1;
      var cs = S * 0.1, y0 = H - S * 0.2;
      for (x = 0; x < W; x += cs) for (y = y0; y < H; y += cs) { g.fillStyle = (Math.round(x / cs) + Math.round((y - y0) / cs)) % 2 ? th.a2 : th.a2soft; g.fillRect(x, y, cs, cs); }
    } else if (th.key === 'panel') {
      var step = S * 0.42;
      for (y = 0; y < H + step; y += step) for (x = ((y / step) % 2) * step / 2; x < W + step; x += step) {
        diamond(g, x, y, step * 0.3, (Math.round(x / step + y / step) % 2) ? th.accent : th.a2, 0.16);
        g.fillStyle = 'rgba(80,50,30,.08)'; g.beginPath(); g.arc(x + step / 2, y, S * 0.025, 0, 7); g.fill();
      }
      g.strokeStyle = th.frame; g.globalAlpha = 0.25; g.lineWidth = S * 0.02; g.strokeRect(S * 0.12, S * 0.12, W - S * 0.24, H - S * 0.24); g.globalAlpha = 1;
      for (x = S * 0.3; x < W - S * 0.2; x += S * 0.3) { diamond(g, x, S * 0.12, S * 0.06, th.accent, 0.45); diamond(g, x, H - S * 0.12, S * 0.06, th.a2, 0.45); }
    } else if (th.key === 'farm') {
      blob(g, W * 0.1, -H * 0.15, W * 0.4, th.card);
      wave(g, H * 0.9, S * 0.08, th.soft, W, H, 0);
      wave(g, H * 0.94, S * 0.07, mix(th.a2, '#ffffff', 0.55), W, H, 1.7);
      leaf(g, S * 9.55, S * 0.42, S * 0.26, 0.6, th.accent); leaf(g, S * 9.2, S * 0.25, S * 0.18, -0.5, mix(th.accent, '#e0b040', 0.5)); leaf(g, S * 9.75, S * 0.9, S * 0.16, 1.4, th.frame);
      leaf(g, S * 0.3, S * 5.15, S * 0.2, -0.9, mix(th.accent, '#e0b040', 0.5)); leaf(g, S * 0.62, S * 5.35, S * 0.15, 0.4, th.accent);
      pumpkin(g, S * 9.35, S * 5.25, S * 0.26, th.accent, th.a2); pumpkin(g, S * 8.95, S * 5.36, S * 0.17, mix(th.accent, '#e0b040', 0.5), th.a2);
      g.lineWidth = S * 0.09; g.strokeStyle = th.frame; rrect(g, S * 0.07, S * 0.07, W - S * 0.14, H - S * 0.14, S * 0.22); g.stroke();
      g.lineWidth = S * 0.018; g.strokeStyle = mix(th.frame, '#ffffff', 0.45); rrect(g, S * 0.14, S * 0.14, W - S * 0.28, H - S * 0.28, S * 0.17); g.stroke();
    } else if (th.key === 'board') {
      /* 黑板小课堂：天蓝圆点底 + 圆角黑板框 + 奶油色板面 + 木头粉笔槽。图钉在框上，粉笔和板擦放在左下，不挡内容 */
      g.fillStyle = th.sky; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,255,255,.55)'; for (y = S * 0.1, k = 0; y < H; y += S * 0.28, k++) for (x = (k % 2) * S * 0.14 + S * 0.07; x < W; x += S * 0.28) { g.beginPath(); g.arc(x, y, S * 0.022, 0, 7); g.fill(); }
      var fx = S * 0.22, fy = S * 0.14, fw = W - S * 0.44, fh = S * 5.06, ln = '#4a4a4a';
      g.save(); g.shadowColor = 'rgba(30,40,30,.22)'; g.shadowBlur = S * 0.1; g.shadowOffsetY = S * 0.03; g.fillStyle = th.accent; rrect(g, fx, fy, fw, fh, S * 0.32); g.fill(); g.restore();
      g.lineWidth = S * 0.016; g.strokeStyle = ln; rrect(g, fx, fy, fw, fh, S * 0.32); g.stroke();
      g.fillStyle = '#fbf7ec'; rrect(g, fx + S * 0.14, fy + S * 0.14, fw - S * 0.28, fh - S * 0.28, S * 0.2); g.fill(); g.stroke();
      [fx + fw * 0.25, fx + fw * 0.75].forEach(function (px) { var py = fy + S * 0.07; g.fillStyle = '#f29a9a'; g.beginPath(); g.arc(px, py, S * 0.06, 0, 7); g.fill(); g.lineWidth = S * 0.012; g.stroke(); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(px - S * 0.018, py - S * 0.018, S * 0.016, 0, 7); g.fill(); });
      g.fillStyle = '#d9a066'; rrect(g, S * 0.08, S * 5.1, W - S * 0.16, S * 0.3, S * 0.12); g.fill(); g.lineWidth = S * 0.014; g.stroke();
      g.fillStyle = '#c48a52'; g.fillRect(S * 0.2, S * 5.31, W - S * 0.4, S * 0.05);
      g.fillStyle = mix(th.accent, '#ffffff', 0.45); rrect(g, S * 0.55, S * 4.97, S * 0.85, S * 0.14, S * 0.05); g.fill(); g.stroke();
      g.fillStyle = mix(th.accent, '#ffffff', 0.75); rrect(g, S * 0.55, S * 4.86, S * 0.85, S * 0.12, S * 0.05); g.fill(); g.stroke();
      [[S * 1.55, '#ffffff'], [S * 2.2, '#f7c6c6'], [S * 2.85, '#fde7a6']].forEach(function (c) { g.fillStyle = c[1]; rrect(g, c[0], S * 5.0, S * 0.55, S * 0.11, S * 0.055); g.fill(); g.lineWidth = S * 0.01; g.stroke(); });
    } else if (th.key === 'bubble') {
      /* 粉蓝泡泡：浅蓝圆点底 + 粉、蓝大色块 + 白色圆角大板 + 虚线弧 + 小气泡 */
      var pk = th.pink, bl = th.accent;
      g.fillStyle = mix(bl, '#ffffff', 0.78); g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,255,255,.6)'; for (y = S * 0.12, k = 0; y < H; y += S * 0.3, k++) for (x = (k % 2) * S * 0.15 + S * 0.08; x < W; x += S * 0.3) { g.beginPath(); g.arc(x, y, S * 0.02, 0, 7); g.fill(); }
      softBlob(g, W - S * 0.35, S * 0.25, S * 1.25, bl, 1.3);
      softBlob(g, S * 0.2, H - S * 0.15, S * 1.15, pk, 0.4);
      g.fillStyle = pk; g.beginPath(); g.arc(W - S * 1.55, S * 0.12, S * 0.28, 0, 7); g.fill();
      g.fillStyle = bl; g.beginPath(); g.arc(S * 1.45, H - S * 0.08, S * 0.22, 0, 7); g.fill();
      var px0 = S * 0.3, py0 = S * 0.28, pw = W - S * 0.6, ph = H - S * 0.56;
      g.save(); g.shadowColor = 'rgba(60,80,150,.22)'; g.shadowBlur = S * 0.14; g.shadowOffsetY = S * 0.04; g.fillStyle = '#ffffff'; rrect(g, px0, py0, pw, ph, S * 0.36); g.fill(); g.restore();
      g.save(); rrect(g, px0, py0, pw, ph, S * 0.36); g.clip();
      g.fillStyle = th.pinkSoft; g.beginPath(); g.ellipse(px0, py0, S * 0.85, S * 0.6, 0.25, 0, 7); g.fill();
      g.fillStyle = mix(bl, '#ffffff', 0.86); g.beginPath(); g.ellipse(px0 + pw, py0 + ph, S * 1.05, S * 0.62, -0.25, 0, 7); g.fill();
      g.setLineDash([S * 0.06, S * 0.06]); g.lineWidth = S * 0.012; g.strokeStyle = mix(bl, '#ffffff', 0.45);
      g.beginPath(); g.arc(px0 + pw + S * 0.1, py0 + ph + S * 0.15, S * 1.3, Math.PI * 1.02, Math.PI * 1.48); g.stroke();
      g.strokeStyle = mix(pk, '#ffffff', 0.2); g.beginPath(); g.arc(px0 - S * 0.15, py0 - S * 0.1, S * 1.05, Math.PI * 0.05, Math.PI * 0.45); g.stroke();
      g.setLineDash([]); g.restore();
      g.lineWidth = S * 0.012; g.strokeStyle = mix(bl, '#ffffff', 0.55); rrect(g, px0, py0, pw, ph, S * 0.36); g.stroke();
      [[0.12, 1.6, 0.07, bl], [0.15, 3.3, 0.05, pk], [9.86, 2.4, 0.07, pk], [9.84, 4.0, 0.05, bl], [5.6, 0.12, 0.05, pk], [3.2, 5.5, 0.05, bl]].forEach(function (b) { gloss(g, b[0] * S, b[1] * S, b[2] * S, b[3]); });
    } else if (th.key === 'pop') {
      /* 绿野童趣：亮色底 + 黄色色块 + 奶油大卡片 + 小圆点、星星、闪电 */
      g.fillStyle = th.accent; g.fillRect(0, 0, W, H);
      g.fillStyle = th.sun; [[0, 0, 1.35], [W / S, H / S, 1.2], [W / S - 0.2, -0.3, 0.75]].forEach(function (b) { g.beginPath(); g.arc(b[0] * S, b[1] * S, b[2] * S, 0, 7); g.fill(); });
      g.save(); g.shadowColor = 'rgba(40,60,20,.25)'; g.shadowBlur = S * 0.1; g.shadowOffsetY = S * 0.04; g.fillStyle = '#fffdf3'; rrect(g, S * 0.32, S * 0.3, W - S * 0.64, H - S * 0.6, S * 0.32); g.fill(); g.restore();
      g.save(); rrect(g, S * 0.32, S * 0.3, W - S * 0.64, H - S * 0.6, S * 0.32); g.clip(); g.fillStyle = mix(th.sun, '#ffffff', 0.55);
      g.beginPath(); g.ellipse(S * 0.32, S * 0.3, S * 0.75, S * 0.55, 0.3, 0, 7); g.fill(); g.beginPath(); g.ellipse(W - S * 0.32, H - S * 0.3, S * 0.9, S * 0.5, -0.3, 0, 7); g.fill(); g.restore();
      [[0.16, 2.6, th.hot], [9.84, 1.6, '#ffffff'], [9.82, 3.9, th.hot], [0.18, 4.5, '#ffffff']].forEach(function (d) { g.fillStyle = d[2]; g.beginPath(); g.arc(d[0] * S, d[1] * S, S * 0.07, 0, 7); g.fill(); });
      g.fillStyle = th.hot; g.beginPath(); g.arc(S * 9.84, S * 0.17, S * 0.08, 0, 7); g.fill(); g.strokeStyle = th.sun; g.lineWidth = S * 0.03; g.beginPath(); g.arc(S * 9.84, S * 0.17, S * 0.13, 0, 7); g.stroke();
      g.fillStyle = '#ffffff'; starPath(g, S * 4.6, S * 0.16, S * 0.12, S * 0.05, 4); g.fill(); starPath(g, S * 0.22, S * 1.2, S * 0.1, S * 0.04, 4); g.fill(); starPath(g, S * 6.3, H - S * 0.14, S * 0.1, S * 0.04, 4); g.fill();
      g.fillStyle = th.hot; g.beginPath(); g.moveTo(S * 9.78, S * 2.55); g.lineTo(S * 9.66, S * 2.8); g.lineTo(S * 9.76, S * 2.8); g.lineTo(S * 9.68, S * 3.05); g.lineTo(S * 9.86, S * 2.74); g.lineTo(S * 9.76, S * 2.74); g.closePath(); g.fill();
    } else {
      g.fillStyle = th.paper; for (x = 0; x < W; x += S * 0.5) g.fillRect(x, 0, S * 0.25, H);
      var c2 = S * 0.28, y1 = S * 5.0;
      g.fillStyle = th.card; g.fillRect(0, y1, W, H - y1);
      g.globalAlpha = 0.5; g.fillStyle = th.accent;
      for (x = 0; x < W; x += c2 * 2) g.fillRect(x, y1, c2, H - y1);
      for (y = y1; y < H; y += c2 * 2) g.fillRect(0, y, W, c2);
      g.globalAlpha = 1; g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, y1, W, S * 0.03);
      var sw = S * 0.5, ah = S * 0.34;
      for (var n = 0; n * sw < W; n++) { g.fillStyle = n % 2 ? th.card : th.accent; g.fillRect(n * sw, 0, sw, ah); g.beginPath(); g.arc(n * sw + sw / 2, ah, sw / 2, 0, Math.PI); g.fill(); }
      g.strokeStyle = th.frame; g.lineWidth = S * 0.02; g.beginPath(); g.moveTo(0, S * 1.06); g.quadraticCurveTo(W / 2, S * 1.26, W, S * 1.06); g.stroke();
    }
    return (bgCache[k] = cv.toDataURL('image/jpeg', 0.9));
  }
  var bgSheet = null, bgDone = {};
  function bgClass(th) {
    var c = 'bg-' + th.key + '-' + th.accent.replace('#', '');
    if (!bgDone[c]) {
      if (!bgSheet) { bgSheet = document.createElement('style'); document.head.appendChild(bgSheet); }
      bgSheet.appendChild(document.createTextNode('.' + c + '{background-image:url(' + background(th) + ')}\n'));
      bgDone[c] = 1;
    }
    return c;
  }
  function tornRect(g, x, y, w, h, j, rnd) {
    var st = j * 3, k; g.beginPath(); g.moveTo(x, y);
    for (k = x; k <= x + w; k += st) g.lineTo(k, y + (rnd() - 0.5) * j);
    for (k = y; k <= y + h; k += st) g.lineTo(x + w + (rnd() - 0.5) * j, k);
    for (k = x + w; k >= x; k -= st) g.lineTo(k, y + h + (rnd() - 0.5) * j);
    for (k = y + h; k >= y; k -= st) g.lineTo(x + (rnd() - 0.5) * j, k);
    g.closePath();
  }
  function seeded(s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function stringY(x) { var u = (x - 5) / 5; return 1.06 + 0.1 * (1 - u * u); }
  function blob(g, x, y, r, c) { var gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, g.canvas.width, g.canvas.height); }
  /* 圆润色块（几段贝塞尔曲线） + 带高光的小泡泡（有立体感） */
  function softBlob(g, cx, cy, r, c, rot) {
    g.save(); g.translate(cx, cy); g.rotate(rot || 0); g.fillStyle = c; g.beginPath();
    var P = [[1, 0], [0.62, 0.82], [-0.35, 0.95], [-1.05, 0.2], [-0.7, -0.8], [0.3, -1.0]];
    g.moveTo(P[0][0] * r, P[0][1] * r);
    for (var i = 0; i < P.length; i++) { var a = P[i], b = P[(i + 1) % P.length]; g.quadraticCurveTo(a[0] * r * 1.08, a[1] * r * 1.08, (a[0] + b[0]) / 2 * r, (a[1] + b[1]) / 2 * r); }
    g.closePath(); g.fill(); g.restore();
  }
  function gloss(g, x, y, r, c) {
    var gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, mix(c, '#ffffff', 0.45)); gr.addColorStop(1, mix(c, '#000000', 0.08));
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function wave(g, y, amp, c, W, H, ph) { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (var x = 0; x <= W; x += 10) g.lineTo(x, y + Math.sin(x / W * 6.3 + ph) * amp); g.lineTo(W, H); g.closePath(); g.fill(); }
  function diamond(g, x, y, r, c, a) { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); g.fill(); g.globalAlpha = 1; }
  function leaf(g, x, y, s, rot, c) {
    g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = c; g.beginPath(); g.moveTo(0, -s);
    g.bezierCurveTo(s * 0.75, -s * 0.6, s * 0.7, s * 0.45, 0, s); g.bezierCurveTo(-s * 0.7, s * 0.45, -s * 0.75, -s * 0.6, 0, -s); g.fill();
    g.strokeStyle = 'rgba(80,40,10,.28)'; g.lineWidth = s * 0.07; g.beginPath(); g.moveTo(0, -s * 0.75); g.lineTo(0, s * 1.3); g.stroke(); g.restore();
  }
  function pumpkin(g, x, y, r, c, lc) {
    g.fillStyle = mix(c, '#000000', 0.12); [-0.5, 0.5].forEach(function (k) { g.beginPath(); g.ellipse(x + k * r * 0.62, y, r * 0.6, r * 0.72, 0, 0, 7); g.fill(); });
    g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r * 0.58, r * 0.76, 0, 0, 7); g.fill();
    g.fillStyle = '#6b4a2a'; g.fillRect(x - r * 0.07, y - r * 0.98, r * 0.14, r * 0.3);
    leaf(g, x + r * 0.28, y - r * 0.86, r * 0.2, 1.2, lc);
  }

  /* --- 装饰小图（透明 PNG：银杏、印章、进度环、箭头、星芒） --- */
  var decoCache = {};
  function dataToBlob(d) { var p = d.split(','), bin = atob(p[1]), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: p[0].split(':')[1].split(';')[0] }); }
  function D(x, y, w, h, key, paint) {
    if (!decoCache[key]) {
      var cv = canvas(w * 150, h * 150); paint(cv.getContext('2d'), cv.width, cv.height);
      var data = cv.toDataURL('image/png'); decoCache[key] = { data: data, url: URL.createObjectURL(dataToBlob(data)) };
    }
    return { t: 'img', x: x, y: y, w: w, h: h, data: decoCache[key].data, url: decoCache[key].url, deco: true };
  }
  function ginkgoLeaf(g, x, y, r, rot, col) {
    g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = col; g.strokeStyle = col;
    g.lineWidth = r * 0.06; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(r * 0.12, r * 0.5, r * 0.02, r * 0.95); g.stroke();
    var a0 = -Math.PI / 2 - 1.0, a1 = -Math.PI / 2 + 1.0;
    g.beginPath(); g.moveTo(0, 0);
    for (var k = 0; k <= 24; k++) {
      var a = a0 + (a1 - a0) * k / 24, rr = r * (1 + 0.045 * Math.sin(k * 1.9));
      if (k === 12) g.lineTo(Math.cos(a) * r * 0.68, Math.sin(a) * r * 0.68);
      g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath(); g.fill();
    g.globalCompositeOperation = 'destination-out'; g.lineWidth = Math.max(1, r * 0.02);
    for (var v = 1; v < 11; v++) { var b = a0 + (a1 - a0) * v / 11; g.beginPath(); g.moveTo(Math.cos(b) * r * 0.18, Math.sin(b) * r * 0.18); g.lineTo(Math.cos(b) * r * 0.9, Math.sin(b) * r * 0.9); g.stroke(); }
    g.globalCompositeOperation = 'source-over'; g.restore();
  }
  function paintGinkgo(col, flip) {
    return function (g, W, H) {
      if (flip) { g.translate(W, 0); g.scale(-1, 1); }
      var R = Math.min(W, H) * 0.3, L = [[0.16, 0.5, 0.95, -0.7], [0.34, 0.3, 1.05, -0.05], [0.52, 0.45, 0.85, 0.65], [0.2, 0.18, 0.7, -1.3], [0.68, 0.24, 0.72, 1.15], [0.43, 0.74, 0.62, 2.7], [0.84, 0.55, 0.55, 1.9], [0.07, 0.82, 0.5, -2.2]];
      L.forEach(function (l) { ginkgoLeaf(g, l[0] * W, l[1] * H, R * l[2], l[3], col); });
      var rnd = seeded(11); g.globalCompositeOperation = 'destination-out';
      for (var i = 0; i < W * H / 60; i++) { g.fillStyle = 'rgba(0,0,0,' + (rnd() * 0.7) + ')'; g.fillRect(rnd() * W, rnd() * H, 1.6, 1.6); }
      g.globalCompositeOperation = 'source-over';
    };
  }
  function paintSeal(col, txt) {
    return function (g, W, H) {
      g.fillStyle = col; rrect(g, W * 0.05, H * 0.05, W * 0.9, H * 0.9, W * 0.1); g.fill();
      g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      var cs = txt.split('');
      if (cs.length === 1) { g.font = 'bold ' + (W * 0.6) + 'px KaiTi, STKaiti, serif'; g.fillText(cs[0], W / 2, H * 0.53); }
      else { g.font = 'bold ' + (W * 0.36) + 'px KaiTi, STKaiti, serif'; g.fillText(cs[0], W / 2, H * 0.3); g.fillText(cs[1], W / 2, H * 0.72); }
      var rnd = seeded(5); g.globalCompositeOperation = 'destination-out';
      for (var i = 0; i < W * H / 40; i++) { g.fillStyle = 'rgba(0,0,0,' + (rnd() * 0.5) + ')'; g.fillRect(rnd() * W, rnd() * H, 2, 2); }
      g.globalCompositeOperation = 'source-over';
    };
  }
  function paintRing(frac, col, track) {
    return function (g, W) {
      var r = W * 0.4, c = W / 2; g.lineWidth = W * 0.12; g.lineCap = 'round';
      g.strokeStyle = track; g.beginPath(); g.arc(c, c, r, 0, 7); g.stroke();
      g.strokeStyle = col; g.beginPath(); g.arc(c, c, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.02, frac)); g.stroke();
    };
  }
  function paintChevrons(col, left) {
    return function (g, W, H) {
      if (left) { g.translate(W, 0); g.scale(-1, 1); }
      g.fillStyle = col;
      [[0.05, 0.55], [0.42, 0.75]].forEach(function (p) {
        var x = p[0] * W, s = p[1];
        g.beginPath(); g.moveTo(x, H * (0.5 - 0.42 * s)); g.lineTo(x + W * 0.34 * s, H * 0.5); g.lineTo(x, H * (0.5 + 0.42 * s)); g.lineTo(x + W * 0.1 * s, H * 0.5); g.closePath(); g.fill();
      });
    };
  }
  function paintSpark(col) {
    return function (g, W, H) {
      g.fillStyle = col; g.beginPath(); var c = W / 2, m = H / 2;
      g.moveTo(c, 0); g.quadraticCurveTo(c, m, W, m); g.quadraticCurveTo(c, m, c, H); g.quadraticCurveTo(c, m, 0, m); g.quadraticCurveTo(c, m, c, 0); g.fill();
    };
  }

  /* --- 元素 --- */
  function R(x, y, w, h, o) { return Object.assign({ t: 'rect', x: x, y: y, w: w, h: h }, o); }
  function T(x, y, w, h, runs, o) { return Object.assign({ t: 'text', x: x, y: y, w: w, h: h, runs: typeof runs === 'string' ? [{ text: runs }] : runs }, o); }
  var FONT = { kai: ["'Noto Serif','Cambria',var(--kai)", 'KaiTi'], zh: ["'Noto Serif','Cambria','SimSun','Songti SC','STSong',serif", 'SimSun'], py: ['var(--pinyin)', 'Cambria'], pyb: ["'Segoe UI Black','Arial Black','Segoe UI',var(--sans)", 'Segoe UI Black'], emo: ["'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif", 'Segoe UI Emoji'] };
  function textW(s, pt, ls) { var w = 0; for (var i = 0; i < s.length; i++) w += /[　-鿿＀-￯]/.test(s[i]) ? 1 : 0.58; return w * pt / 72 + (ls || 0) * s.length / 72; }
  /* 意思块：中文解释 + 英文，自动缩小字号、按行数分配高度，保证放得下 */
  function nLines(s, pt, w, en) { if (!s) return 0; return Math.max(1, Math.ceil(textW(s, pt) / (w * (en ? 0.84 : 0.95)))); }
  function meanFit(I, w, zMax, eMax, hMax) {
    var f, zs, es, zl, el, need;
    for (f = 1; f >= 0.5; f -= 0.05) {
      zs = zMax * f; es = eMax * f; zl = I.zh ? nLines(I.zh, zs, w) : 0; el = nLines(I.en, es, w, true);
      need = (zl * zs + el * es) * 1.22 / 72 + (I.zh ? 0.06 : 0);
      if (need <= hMax) break;
    }
    return { zs: +zs.toFixed(1), es: +es.toFixed(1), zh: zl * zs * 1.22 / 72 + 0.03, eh: el * es * 1.22 / 72 + 0.03, need: need };
  }
  function meanBlock(e, I, x, y, w, h, zo, eo, align) {
    var m = meanFit(I, w, zo.size, eo.size, h), top = y + Math.max(0, (h - m.need) / 2) * (align === 'top' ? 0 : 1);
    if (I.zh) { e.push(T(x, top, w, m.zh, I.zh, Object.assign({}, zo, { size: m.zs, valign: 'middle' }))); top += m.zh + 0.03; }
    e.push(T(x, top, w, m.eh, I.en, Object.assign({}, eo, { size: m.es, valign: 'middle' })));
    return m;
  }
  function caps(x, y, w, h, text, th, o) { return T(x, y, w, h, text, Object.assign({ size: th.kid ? 10 : 8, bold: true, color: th.kid ? th.at : th.ink2, font: 'py', ls: 1.6, valign: 'middle' }, o)); }
  /* 小学风格的版心比默认（0.5–9.5 × 0.55–5.2 英寸）小：共用页面整体等比缩进版心，避免压到黑板框、粉笔槽和装饰 */
  var AREA = { board: [0.62, 0.46, 9.38, 4.86], pop: [0.6, 0.5, 9.4, 5.05], bubble: [0.58, 0.46, 9.42, 5.1] };
  function fitArea(sl, th) {
    var a = AREA[th.key]; if (!sl || !a) return sl;
    var k = Math.min((a[2] - a[0]) / 9, (a[3] - a[1]) / 4.65), ox = a[0] + ((a[2] - a[0]) - 9 * k) / 2;
    sl.els.forEach(function (e) {
      e.x = ox + (e.x - 0.5) * k; e.y = a[1] + (e.y - 0.55) * k; e.w *= k; e.h *= k;
      if (e.t === 'text') { if (e.size) e.size *= k; if (e.ls) e.ls *= k; e.runs.forEach(function (r) { if (r.size) r.size *= k; }); }
      if (e.lw) e.lw *= k;
    });
    return sl;
  }
  function Z(th, n, kid) { return th.kid ? kid : n; }
  function pill(els, x, y, text, o) {
    var size = o.size || 11, h = o.h || 0.34, w = o.w || textW(text, size) + 0.4;
    if (o.right) x -= w;
    if (o.drop) els.push(R(x + 0.04, y + 0.045, w, h, { fill: o.drop, r: h / 2, hide: o.hide }));
    els.push(R(x, y, w, h, { fill: o.fill, line: o.line, lw: o.lw || 1, r: o.r != null ? o.r : h / 2, hide: o.hide }));
    els.push(T(x, y, w, h, text, { size: size, color: o.color, bold: o.bold !== false, align: 'center', valign: 'middle', font: o.font || 'zh', hide: o.hide }));
    return o.right ? x : x + w;
  }
  function say(x, y, s, text, fill) { return { t: 'say', x: x, y: y, w: s, h: s, text: text, fill: fill }; }
  function info(w) {
    var r = LIST[IDX[w]], d = WORDS[w], strokes = 0;
    w.split('').forEach(function (c) { if (STROKES[c]) strokes += STROKES[c].strokes.length; });
    var p0 = d && d.pos && d.pos[0];
    return {
      w: w, r: r, d: d, py: r[1], no: IDX[w] + 1, strokes: strokes, img: d && d.img,
      zh: d ? d.zh.slice(0, 2).map(function (z) { return z.replace(/[。.]+$/, ''); }).join('；') + '。' : '', en: d ? d.en.slice(0, 2).join('; ') : r[3],
      pos: p0 ? p0[0] + ' ' + String(p0[1] || '').toUpperCase() : posText(w).split(' · ')[0],
      ex: d && d.ex ? d.ex : [], use: d && d.use && d.use.length ? d.use : (d && d.rel || []).map(function (x) { return x + '  ' + (LIST[IDX[x]] || ['', ''])[1]; })
    };
  }
  function hzSize(w, base) { return w.length === 1 ? base : w.length === 2 ? base * 0.86 : w.length === 3 ? base * 0.68 : base * 0.54; }
  function uniqChars(w) { return w.split('').filter(function (c, i, a) { return STROKES[c] && a.indexOf(c) === i; }); }
  function charLabel(I, c) {
    var hz = I.d && I.d.hz ? I.d.hz.filter(function (z) { return z.c === c; })[0] : null;
    return c + ' · ' + STROKES[c].strokes.length + ' 画' + (hz ? ' · 部首 ' + hz.rad + (hz.struct ? ' · ' + hz.struct : '') : '');
  }
  function tokensRuns(zh, word, size, th) {
    return zh.split(' ').map(function (t) { var hit = t === word || (word.length > 1 && t.indexOf(word) >= 0); return { text: t, size: size, color: hit ? th.at : th.ink, bold: hit }; });
  }
  function imgBox(els, I, x, y, w, h, th, o) {
    o = o || {};
    if (!I.img) { els.push(R(x, y, w, h, { fill: th.tile2, r: 0.1 })); els.push(T(x, y, w, h, I.w, { size: 60, color: th.card, font: 'kai', align: 'center', valign: 'middle' })); return; }
    if (o.frame !== false) els.push(R(x - 0.05, y - 0.05, w + 0.1, h + 0.1, { fill: o.frameFill || th.card, line: o.frameLine || th.frame, lw: o.lw || 1.5, r: o.r != null ? o.r : 0.1, dash: o.dash }));
    els.push({ t: 'img', x: x, y: y, w: w, h: h, src: I.img.src });
  }
  /* 词卡上的笔顺格：每个字一个田字格（网页实时演示，PPT 里是 GIF）；关掉“笔顺动画”时直接显示大字 */
  function strokeRow(e, th, I, x, y, w, maxS, o) {
    o = o || {};
    var chars = I.w.split(''), n = chars.length, gap = 0.12, s = Math.min(maxS, (w - (n - 1) * gap) / n), tot = n * s + (n - 1) * gap, x0 = o.center ? x + (w - tot) / 2 : x;
    if (!deck.parts.stroke) { e.push(T(x, y, w, s, I.w, { size: Math.min(s * 72 * 0.85, hzSize(I.w, 100)), color: o.color || th.ink, font: 'kai', align: o.center ? 'center' : 'left', valign: 'middle', lh: 1 })); return s; }
    chars.forEach(function (c, k) {
      var bx = x0 + k * (s + gap), bg = o.bg || th.card, r = o.r != null ? o.r : 0.14;
      if (o.drop) e.push(R(bx + 0.04, y + 0.045, s, s, { fill: o.drop, r: r }));
      e.push(R(bx, y, s, s, { fill: bg, line: o.line || th.tile, lw: 1.2, r: r }));
      if (STROKES[c]) e.push({ t: 'stroke', x: bx + s * 0.05, y: y + s * 0.05, w: s * 0.9, h: s * 0.9, ch: c, bg: bg });
      else e.push(T(bx, y, s, s, c, { size: s * 72 * 0.7, font: 'kai', align: 'center', valign: 'middle', color: th.ink }));
    });
    return s;
  }
  /* 图片说明 + 拼音 + 图片来源 */
  function capBlock(e, I, th, x, y, w, o) {
    if (!I.img) return;
    o = o || {}; var h = o.h || 0.36;
    e.push(T(x, y, w, h, I.img.cap, { size: o.size || 13, color: th.ink, font: o.font || 'zh', align: 'center', valign: 'middle' }));
    e.push(T(x, y + h, w, h * 0.8, pinyinOf(I.img.cap), { size: o.pySize || 10, color: th.at, font: 'py', align: 'center', valign: 'middle' }));
    if (!o.noCredit) e.push(T(x, y + h * 1.85, w, 0.3, '图：' + I.img.by + ' · ' + I.img.lic, { size: 6.5, color: th.ink2, font: 'py', align: 'center', valign: 'middle' }));
  }
  /* 用 HSK1 词表给句子注拼音（最长匹配；图片说明只用 HSK1 词） */
  var PMARK = { '。': '.', '，': ',', '？': '?', '！': '!', '、': ',', '：': ':', '；': ';' };
  function pinyinOf(str) {
    var out = [], i = 0;
    while (i < str.length) {
      var ch = str.charAt(i);
      if (PMARK[ch]) { if (out.length) out[out.length - 1] += PMARK[ch]; i++; continue; }
      var hit = null;
      for (var L = Math.min(4, str.length - i); L >= 1; L--) { var sub = str.substr(i, L); if (IDX[sub] != null) { hit = sub; break; } }
      if (!hit) { i++; continue; }
      out.push(LIST[IDX[hit]][1].split('/')[0]); i += hit.length;
    }
    var t = out.join(' ');
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function fit4x3(x, y, w, h) { var iw = Math.min(w, h * 4 / 3), ih = iw * 3 / 4; return [x + (w - iw) / 2, y + (h - ih) / 2, iw, ih]; }
  function wordNotes(I) { var tips = strokeNotes(I, uniqChars(I.w)); return I.w + '  ' + I.py + '\n' + (I.zh ? I.zh + '\n' : '') + I.en + (I.d && I.d.bop ? '\n\n导入：' + I.d.bop.b : '') + (tips ? '\n\n汉字：\n' + tips : ''); }

  /* --- 通用卡片 / 标签（复习页、对话页和旧模板使用） --- */
  function card(els, th, x, y, w, h, o) {
    o = o || {};
    if (th.key === 'farm' && !o.plain) {
      els.push(R(x, y, w, h, { fill: th.frame, r: 0.2 }));
      els.push(R(x + 0.07, y + 0.07, w - 0.14, h - 0.14, { fill: o.fill || th.card, r: 0.15 }));
      var nail = mix(th.frame, '#000000', 0.3);
      [[x + 0.035, y + 0.035], [x + w - 0.105, y + 0.035], [x + 0.035, y + h - 0.105], [x + w - 0.105, y + h - 0.105]].forEach(function (p) { els.push(R(p[0] + 0.01, p[1] + 0.01, 0.05, 0.05, { fill: nail, ellipse: true })); });
    } else if (th.key === 'diner' && !o.plain) {
      if (o.hang) [x + Math.min(0.45, w / 4), x + w - Math.min(0.45, w / 4)].forEach(function (hx) {
        var sy = stringY(hx); els.push(R(hx - 0.006, sy, 0.012, y - sy, { fill: th.frame })); els.push(R(hx - 0.04, sy - 0.07, 0.08, 0.2, { fill: mix(th.frame, '#ffffff', 0.3), r: 0.02 }));
      });
      els.push(R(x, y, w, h, { fill: o.fill || th.card, line: th.grid, lw: 1.5, r: 0.1 }));
      if (!o.noband) els.push(R(x, y, w, 0.09, { fill: th.accent, r: 0.03 }));
    } else if (th.key === 'ink') {
      els.push(R(x, y, w, h, { fill: o.fill || th.tile2, r: 0.22 }));
    } else if (th.key === 'board') {
      els.push(R(x, y, w, h, { fill: o.fill || '#ffffff', line: LINE, lw: 1.3, r: 0.14 }));
    } else if (th.key === 'pop') {
      els.push(R(x, y, w, h, { fill: o.fill || '#ffffff', line: th.accent, lw: 2, r: 0.22 }));
    } else if (th.key === 'bubble') {
      els.push(R(x, y, w, h, { fill: o.fill || '#ffffff', line: mix(th.accent, '#ffffff', 0.4), lw: 2, r: 0.24, shadow: true }));
    } else if (th.key === 'shop') {
      els.push(R(x, y, w, h, { fill: o.fill || th.card, line: th.a2, lw: 1.5, r: 0.06 }));
    } else {
      els.push(R(x, y, w, h, { fill: o.fill || th.paper, r: 0.2, shadow: true }));
    }
  }
  function tagEl(els, th, text, x, y) {
    x = x == null ? 0.5 : x; y = y == null ? 0.58 : y;
    var fs = th.kid ? 18 : 15, h = th.kid ? 0.5 : 0.42, w = textW(text, fs - 1) + (th.kid ? 0.7 : 0.5);
    els.push(R(x, y, w, h, { fill: th.tag, line: th.key === 'board' ? LINE : null, lw: 1.3, r: th.key === 'shop' ? 0.04 : th.key === 'farm' || th.key === 'diner' ? 0.1 : h / 2 }));
    els.push(T(x, y, w, h, text, { size: fs, color: th.tagInk, bold: true, align: 'center', valign: 'middle', font: 'kai' }));
    return x + w;
  }

  /* =====================================================================
     各风格的版式
     ===================================================================== */
  var LAY = {};

  /* ---------- 朴物 · 新中式：米色纸、墨色银杏、竖排、印章、圆角色块 ---------- */
  LAY.ink = {
    cover: function (th) {
      var e = [], title = deck.title || 'HSK 1 · 生词';
      e.push(D(0, 0, 3.0, 1.75, 'gk' + th.ink, paintGinkgo(th.ink)));
      e.push(D(8.85, 0.55, 0.62, 0.62, 'seal汉语', paintSeal(th.seal, '汉语')));
      e.push(T(3.2, 0.5, 5.5, 1.2, title, { size: title.length > 8 ? 32 : 40, color: th.ink, font: 'kai', align: 'right', valign: 'middle' }));
      e.push(caps(3.2, 1.72, 6.25, 0.3, 'CHINESE VOCABULARY  ·  HSK 1', th, { align: 'right', ls: 3 }));
      e.push(T(3.2, 2.02, 6.25, 0.4, 'HSK 3.0 一级 · 共 ' + cart.length + ' 个生词　｜　听 · 说 · 读 · 写', { size: 12, color: th.ink2, align: 'right', valign: 'middle' }));
      e.push(R(0.55, 2.65, 8.9, 2.5, { fill: th.tile, r: 0.3 }));
      var show = cart.length > 12 ? cart.slice(0, 11) : cart, cw = (8.9 - 0.4 - 5 * 0.15) / 6, ch = 0.98;
      show.forEach(function (w, k) {
        var x = 0.75 + (k % 6) * (cw + 0.15), y = 2.85 + Math.floor(k / 6) * (ch + 0.15);
        e.push(R(x, y, cw, ch, { fill: th.card, r: 0.18 }));
        e.push(T(x, y + 0.06, cw, 0.6, w, { size: w.length > 2 ? 18 : 24, color: th.ink, font: 'kai', align: 'center', valign: 'middle' }));
        e.push(T(x, y + 0.64, cw, 0.28, LIST[IDX[w]][1], { size: 9, color: th.at, font: 'py', align: 'center', valign: 'middle' }));
      });
      if (cart.length > 12) { var x = 0.75 + 5 * (cw + 0.15), y = 2.85 + ch + 0.15; e.push(R(x, y, cw, ch, { fill: th.ink, r: 0.18 })); e.push(T(x, y, cw, ch, '+' + (cart.length - 11), { size: 20, bold: true, color: th.paper, align: 'center', valign: 'middle', font: 'py' })); }
      return { kind: 'cover', els: e, notes: '本课生词：' + cart.join('、') };
    },
    word: function (I, i, th) {
      var e = [];
      e.push(R(0.55, 0.75, 4.35, 4.4, { fill: th.tile, r: 0.3 }));
      var b = fit4x3(0.8, 1.15, 3.85, 2.8); imgBox(e, I, b[0], b[1], b[2], b[3], th, { frameFill: th.card, frameLine: th.card, r: 0.14 });
      e.push(D(0, 0, 2.1, 1.25, 'gk' + th.ink, paintGinkgo(th.ink)));
      capBlock(e, I, th, 0.8, 4.04, 3.85, { size: 14, font: 'kai' });
      e.push(caps(5.25, 0.68, 3.5, 0.3, 'VOCABULARY  ·  ' + (i + 1) + ' / ' + cart.length, th, { ls: 2.5 }));
      e.push(D(8.95, 0.6, 0.55, 0.55, 'seal生词', paintSeal(th.seal, '生词')));
      var sz = strokeRow(e, th, I, 5.25, 1.05, 3.6, 1.75, {}), y = 1.05 + sz + 0.12;
      e.push(T(5.25, y, 3.6, 0.55, I.py, { size: 26, color: th.at, font: 'py', valign: 'middle' }));
      e.push(say(8.98, y + 0.04, 0.46, I.w, th.ink));
      e.push(R(5.25, y + 0.66, 4.25, 0.016, { fill: th.ink }));
      pill(e, 5.25, y + 0.8, I.pos, { fill: th.ink, color: th.paper, size: 9.5, h: 0.3, font: 'py' });
      meanBlock(e, I, 5.25, y + 1.18, 4.25, Math.max(0.8, 5.3 - y - 1.18), { size: 15, color: th.ink }, { size: 11.5, color: th.ink2, italic: true, font: 'py' }, 'top');
      return { kind: 'word', els: e, notes: wordNotes(I) };
    },
    use: function (I, th) {
      if (!I.ex.length) return null;
      var e = [];
      e.push(T(0.6, 0.5, 5, 0.6, [{ text: I.w + '  ', size: 26, color: th.ink, font: 'kai' }, { text: I.py, size: 14, color: th.at, font: 'py' }], { valign: 'middle' }));
      e.push(caps(5.0, 0.62, 3.8, 0.3, 'COLLOCATIONS  ·  EXAMPLES', th, { align: 'right', ls: 2.5 }));
      e.push(D(8.95, 0.55, 0.55, 0.55, 'seal例句', paintSeal(th.seal, '例句')));
      var U = I.use.slice(0, 4), n = Math.max(1, U.length), th1 = Math.min(0.9, (3.85 - (n - 1) * 0.15) / n);
      U.forEach(function (u, k) {
        var y = 1.3 + k * (th1 + 0.15);
        e.push(R(0.55, y, 3.6, th1, { fill: th.tile2, r: 0.2 }));
        e.push(caps(0.75, y + 0.06, 3.2, 0.22, '搭配 0' + (k + 1), th, { size: 7 }));
        e.push(T(0.75, y + 0.27, 3.2, th1 - 0.32, u, { size: u.length > 20 ? 11 : 12.5, color: th.ink, valign: 'middle' }));
      });
      e.push(R(4.4, 1.3, 5.1, 3.85, { fill: th.card, r: 0.28, shadow: true }));
      var X = I.ex.slice(0, 3), bh = 3.55 / X.length;
      X.forEach(function (x, k) {
        var y = 1.48 + k * bh;
        if (k) e.push(R(4.7, y - 0.08, 4.55, 0.012, { fill: th.tile }));
        e.push(R(4.6, y + 0.07, 0.36, 0.36, { fill: th.ink, ellipse: true }));
        e.push(T(4.6, y + 0.07, 0.36, 0.36, String(k + 1), { size: 11, bold: true, color: th.paper, align: 'center', valign: 'middle', font: 'py' }));
        e.push(T(5.1, y, 3.65, 0.5, tokensRuns(x.zh, I.w, 18, th), { valign: 'middle' }));
        e.push(say(8.85, y + 0.05, 0.4, x.zh, th.ink));
        e.push(T(5.1, y + 0.5, 4.2, 0.28, x.py, { size: 10.5, color: th.ink2, font: 'py', valign: 'middle' }));
        e.push(T(5.1, y + 0.76, 4.2, 0.28, x.en, { size: 10, color: th.ink2, font: 'py', italic: true, valign: 'middle' }));
      });
      return { kind: 'use', els: e, notes: exNotes(X) };
    }
  };

  /* ---------- 复古小铺：格子纸、黑条幅、红色票据、虚线框、投影按钮 ---------- */
  function shopChrome(e, th, label) {
    e.push(caps(0.35, 0.04, 4, 0.24, 'HSK 1 · VOCABULARY GOODS', th, { color: th.ink, size: 7 }));
    e.push(caps(5.65, 0.04, 4, 0.24, "TEACHER'S DECK", th, { color: th.ink, size: 7, align: 'right' }));
    e.push(R(0, 0.29, 10, 0.03, { fill: th.ink })); e.push(R(0, 0.35, 10, 0.012, { fill: th.ink }));
    e.push(R(0.35, 0.44, 9.3, 0.42, { fill: th.ink, r: 0.04 }));
    e.push(T(0.35, 0.44, 9.3, 0.42, '•  •  •     ' + label + '     •  •  •', { size: 13, bold: true, color: th.paper, align: 'center', valign: 'middle', ls: 1 }));
    e.push(R(0.35, 0.98, 9.3, 4.3, { fill: th.paper, line: th.a2, lw: 2, r: 0.1 }));
    e.push(R(0.48, 1.1, 9.04, 4.06, { line: th.a2, lw: 1, dash: true, r: 0.06 }));
  }
  LAY.shop = {
    cover: function (th) {
      var e = [], title = deck.title || '生词';
      e.push(T(2.5, 0.12, 5, 0.36, 'V O C A B U L A R Y', { size: 13, bold: true, color: th.at, align: 'center', valign: 'middle', font: 'py' }));
      e.push(D(3.0, 0.2, 0.22, 0.22, 'sp' + th.at, paintSpark(th.at))); e.push(D(6.78, 0.2, 0.22, 0.22, 'sp' + th.at, paintSpark(th.at)));
      e.push(T(2.2, 0.5, 5.6, 0.95, title, { size: title.length > 6 ? 32 : 44, bold: true, color: th.at, align: 'center', valign: 'middle' }));
      e.push(D(1.35, 0.72, 0.75, 0.5, 'chL' + th.at, paintChevrons(th.at, true))); e.push(D(7.9, 0.72, 0.75, 0.5, 'chR' + th.at, paintChevrons(th.at)));
      e.push(R(0.35, 0.92, 0.95, 0.03, { fill: th.ink })); e.push(R(0.35, 1.0, 0.95, 0.012, { fill: th.ink }));
      e.push(R(8.7, 0.92, 0.95, 0.03, { fill: th.ink })); e.push(R(8.7, 1.0, 0.95, 0.012, { fill: th.ink }));
      e.push(caps(0.35, 1.08, 3, 0.22, 'HSK 1 GOODS', th, { color: th.ink, size: 6.5 })); e.push(caps(6.65, 1.08, 3, 0.22, 'CHINESE TALES', th, { color: th.ink, size: 6.5, align: 'right' }));
      e.push(R(0.35, 1.38, 9.3, 0.44, { fill: th.ink, r: 0.04 }));
      e.push(T(0.35, 1.38, 9.3, 0.44, '•  •  •     HSK 3.0 一级 · 共 ' + cart.length + ' 个生词     •  •  •', { size: 13, bold: true, color: th.paper, align: 'center', valign: 'middle' }));
      e.push(R(0.35, 1.95, 9.3, 3.33, { fill: th.paper, line: th.a2, lw: 2, r: 0.1 }));
      e.push(R(0.48, 2.07, 9.04, 3.09, { line: th.a2, lw: 1, dash: true, r: 0.06 }));
      var show = cart.slice(0, 12), cw = (8.6 - 5 * 0.16) / 6, ch = 1.32, rows = Math.ceil(show.length / 6), y0 = 2.12 + (3.0 - rows * ch - (rows - 1) * 0.15) / 2;
      show.forEach(function (w, k) {
        var x = 0.7 + (k % 6) * (cw + 0.16), y = y0 + Math.floor(k / 6) * (ch + 0.15);
        e.push(R(x + 0.04, y + 0.045, cw, ch, { fill: th.ink, r: 0.05 }));
        e.push(R(x, y, cw, ch, { fill: th.card, line: th.ink, lw: 1, r: 0.05 }));
        e.push(R(x, y, cw, 0.3, { fill: th.accent, r: 0.05 }));
        e.push(T(x, y, cw, 0.3, LIST[IDX[w]][1], { size: 9, bold: true, color: th.onA, align: 'center', valign: 'middle', font: 'py' }));
        e.push(T(x, y + 0.34, cw, 0.9, w, { size: w.length > 2 ? 19 : 26, bold: true, color: th.ink, align: 'center', valign: 'middle' }));
      });
      if (cart.length > 12) e.push(caps(0.7, 4.95, 8.6, 0.2, '… + ' + (cart.length - 12) + ' MORE', th, { align: 'right' }));
      return { kind: 'cover', els: e, notes: '本课生词：' + cart.join('、') };
    },
    word: function (I, i, th) {
      var e = []; shopChrome(e, th, '生词  VOCABULARY   ' + (i + 1) + ' / ' + cart.length);
      e.push(R(0.7, 1.3, 3.2, 3.62, { fill: th.card, line: th.a2, lw: 1.5, r: 0.06 }));
      e.push(caps(0.7, 1.36, 3.2, 0.26, 'W E L C O M E', th, { align: 'center', color: th.a2, size: 8 }));
      var b = fit4x3(0.88, 1.68, 2.84, 2.0); imgBox(e, I, b[0], b[1], b[2], b[3], th, { frameFill: th.card, frameLine: th.at, lw: 1.2, dash: true, r: 0.03 });
      if (I.img) {
        e.push(R(0.85, 3.8, 2.9, 0.38, { fill: th.ink, r: 0.04 }));
        e.push(T(0.85, 3.8, 2.9, 0.38, I.img.cap, { size: 11, bold: true, color: th.paper, align: 'center', valign: 'middle' }));
        e.push(T(0.85, 4.2, 2.9, 0.3, pinyinOf(I.img.cap), { size: 9.5, color: th.at, align: 'center', valign: 'middle', font: 'py' }));
        e.push(T(0.85, 4.52, 2.9, 0.34, '图：' + I.img.by + ' · ' + I.img.lic, { size: 6.5, color: th.ink2, align: 'center', valign: 'middle', font: 'py' }));
      }
      e.push(R(4.15, 1.3, 5.15, 1.25, { fill: th.accent, r: 0.08 }));
      e.push(R(4.15, 1.3, 0.13, 1.25, { fill: th.ink }));
      e.push(caps(4.42, 1.35, 3, 0.24, "TODAY'S WORD  ·  今日生词", th, { color: th.onA, size: 7 }));
      pill(e, 9.12, 1.38, I.pos, { right: true, fill: th.card, color: th.ink, size: 8.5, h: 0.28, font: 'py' });
      e.push(T(4.42, 1.56, 3.6, 0.6, I.w, { size: hzSize(I.w, 40), bold: true, color: th.onA, valign: 'middle' }));
      e.push(T(4.42, 2.12, 3.6, 0.36, I.py, { size: 15, color: th.onA, font: 'py', valign: 'middle' }));
      e.push(say(8.72, 1.98, 0.42, I.w, th.ink));
      e.push(caps(4.15, 2.66, 3, 0.24, '笔顺  STROKE ORDER', th, { color: th.a2 }));
      strokeRow(e, th, I, 4.15, 2.94, 5.15, 1.22, { line: th.ink, drop: th.ink, r: 0.04 });
      e.push(R(4.15, 4.3, 5.15, 0.8, { line: th.a2, lw: 1.2, dash: true, r: 0.06 }));
      meanBlock(e, I, 4.32, 4.33, 4.85, 0.74, { size: 13, color: th.ink }, { size: 10.5, color: th.ink2, italic: true, font: 'py' });
      return { kind: 'word', els: e, notes: wordNotes(I) };
    },
    use: function (I, th) {
      if (!I.ex.length) return null;
      var e = []; shopChrome(e, th, '搭配 · 例句   ' + I.w + '  ' + I.py);
      e.push(caps(0.7, 1.28, 3, 0.28, '搭配  PATTERNS', th, { color: th.a2 }));
      var U = I.use.slice(0, 4), n = Math.max(1, U.length), h = Math.min(0.78, (3.3 - (n - 1) * 0.14) / n);
      U.forEach(function (u, k) {
        var y = 1.6 + k * (h + 0.14);
        e.push(R(0.7, y, 3.2, h, { fill: th.card, line: th.a2, lw: 1, dash: true, r: 0.05 }));
        e.push(T(0.88, y, 2.9, h, u, { size: u.length > 20 ? 11 : 12.5, color: th.ink, valign: 'middle' }));
      });
      var X = I.ex.slice(0, 3), bh = 1.05, gap = (3.6 - X.length * bh) / Math.max(1, X.length - 1);
      X.forEach(function (x, k) {
        var y = 1.3 + k * (bh + Math.min(gap, 0.18));
        e.push(R(4.19, y + 0.05, 5.1, bh, { fill: th.ink, r: 0.05 }));
        e.push(R(4.15, y, 5.1, bh, { fill: th.card, line: th.ink, lw: 1, r: 0.05 }));
        e.push(R(4.15, y, 0.55, bh, { fill: th.accent, r: 0.05 }));
        e.push(T(4.15, y, 0.55, bh, '例' + (k + 1), { size: 12, bold: true, color: th.onA, align: 'center', valign: 'middle', vert: true }));
        e.push(T(4.85, y + 0.05, 3.75, 0.46, tokensRuns(x.zh, I.w, 17, th), { valign: 'middle' }));
        e.push(T(4.85, y + 0.5, 4.25, 0.25, x.py, { size: 9.5, color: th.ink2, font: 'py', valign: 'middle' }));
        e.push(T(4.85, y + 0.74, 4.25, 0.25, x.en, { size: 9.5, color: th.ink2, italic: true, font: 'py', valign: 'middle' }));
        e.push(say(8.72, y + 0.1, 0.4, x.zh, th.ink));
      });
      return { kind: 'use', els: e, notes: exNotes(X) };
    }
  };

  /* ---------- 暖调面板：地毯纹背景、奶油大面板、侧边词表、统计卡、进度环 ---------- */
  function panelChrome(e, th, cur, head, sub) {
    e.push(R(0.35, 0.3, 9.3, 5.0, { fill: th.card, r: 0.3, shadow: true }));
    e.push(R(0.35, 0.3, 1.9, 5.0, { fill: th.a2dark, r: 0.3 })); e.push(R(1.95, 0.3, 0.3, 5.0, { fill: th.a2dark }));
    e.push(R(0.55, 0.52, 0.38, 0.38, { fill: th.accent, r: 0.09 }));
    e.push(T(0.55, 0.52, 0.38, 0.38, '汉', { size: 14, bold: true, color: th.onA, align: 'center', valign: 'middle', font: 'kai' }));
    var light = mix(th.a2dark, '#ffffff', 0.6);
    e.push(T(1.02, 0.48, 1.2, 0.46, [{ text: 'HSK 1', size: 12, bold: true, color: '#ffffff', font: 'py', br: true }, { text: '生词表 · Words', size: 7.5, color: light }], { valign: 'middle', lh: 1.15 }));
    e.push(caps(0.55, 1.08, 1.6, 0.22, 'WORDS  ' + cart.length, th, { color: light, size: 7 }));
    var i = cart.indexOf(cur), max = 12, s = Math.max(0, Math.min(i - 5, cart.length - max)); if (s < 0 || i < 0) s = 0;
    cart.slice(s, s + max).forEach(function (w, k) {
      var y = 1.36 + k * 0.31, on = w === cur;
      if (on) e.push(R(0.47, y, 1.68, 0.28, { fill: mix(th.a2dark, '#ffffff', 0.2), r: 0.14 }));
      e.push(T(0.64, y, 1.5, 0.28, [{ text: w, size: 11.5, color: on ? '#ffffff' : light, font: 'kai' }, { text: '  ' + LIST[IDX[w]][1], size: 7, color: light, font: 'py' }], { valign: 'middle' }));
    });
    if (cart.length > max) e.push(caps(0.55, 5.05, 1.6, 0.2, (s + 1) + '–' + Math.min(cart.length, s + max) + ' / ' + cart.length, th, { color: light, size: 6.5 }));
    e.push(T(2.5, 0.46, 4.2, 0.46, head, { size: 20, bold: true, color: th.ink, valign: 'middle' }));
    e.push(caps(2.5, 0.9, 4.5, 0.26, sub, th, { ls: 1.5 }));
  }
  LAY.panel = {
    cover: function (th) {
      var e = []; panelChrome(e, th, null, deck.title || 'HSK 1 · 生词', 'OVERVIEW  ·  HSK 3.0 一级');
      var chars = {}, exs = 0; cart.forEach(function (w) { w.split('').forEach(function (c) { chars[c] = 1; }); exs += Math.min(3, info(w).ex.length); });
      [['生词', 'WORDS', cart.length, th.paper], ['汉字', 'CHARACTERS', Object.keys(chars).length, th.a2soft], ['例句', 'EXAMPLES', exs, th.paper]].forEach(function (s, k) {
        var x = 2.5 + k * 2.35;
        e.push(R(x, 1.3, 2.2, 1.55, { fill: s[3], r: 0.22, shadow: k !== 1 }));
        e.push(caps(x + 0.2, 1.4, 1.9, 0.26, s[1] + '  ' + s[0], th));
        e.push(T(x + 0.2, 1.66, 1.9, 1.0, String(s[2]), { size: 48, bold: true, color: k === 1 ? th.a2dark : th.at, valign: 'middle', font: 'py' }));
      });
      e.push(R(2.5, 3.0, 6.9, 2.15, { fill: th.paper, r: 0.22 }));
      e.push(caps(2.7, 3.08, 4, 0.28, 'THIS LESSON  本课生词', th));
      var x = 2.7, y = 3.42;
      cart.slice(0, 24).forEach(function (w) {
        var t = w + ' ' + LIST[IDX[w]][1], wd = textW(t, 10.5) + 0.3;
        if (x + wd > 9.25) { x = 2.7; y += 0.4; }
        if (y > 4.85) return;
        x = pill(e, x, y, t, { fill: th.card, color: th.ink, line: th.tile, size: 10.5, h: 0.32, bold: false }) + 0.1;
      });
      return { kind: 'cover', els: e, notes: '本课生词：' + cart.join('、') };
    },
    word: function (I, i, th) {
      var e = []; panelChrome(e, th, I.w, '生词 · Vocabulary', 'WORD ' + (i + 1) + ' OF ' + cart.length);
      pill(e, 9.4, 0.52, I.pos, { right: true, fill: th.accent, color: th.onA, size: 9.5, h: 0.34, font: 'py' });
      e.push(R(2.5, 1.3, 4.15, 1.62, { fill: th.paper, r: 0.22, shadow: true }));
      e.push(caps(2.68, 1.36, 3.5, 0.24, 'WORD  ·  笔顺', th));
      strokeRow(e, th, I, 2.6, 1.6, 3.95, 1.22, { center: true, bg: th.card, line: th.tile2, r: 0.12, color: th.at });
      e.push(R(6.8, 1.3, 2.6, 1.62, { fill: th.a2soft, r: 0.22 }));
      e.push(caps(6.98, 1.36, 2.3, 0.24, 'PINYIN  拼音', th, { color: th.a2dark }));
      e.push(T(6.9, 1.62, 2.4, 0.6, I.py, { size: I.py.length > 9 ? 15 : I.py.length > 6 ? 19 : 24, color: th.a2dark, font: 'py', align: 'center', valign: 'middle' }));
      e.push(say(7.88, 2.3, 0.44, I.w, th.a2));
      e.push(R(2.5, 3.05, 2.75, 2.1, { fill: th.paper, r: 0.22, shadow: true }));
      var b = fit4x3(2.62, 3.14, 2.51, 1.5); imgBox(e, I, b[0], b[1], b[2], b[3], th, { frameFill: th.frame, frameLine: th.frame, r: 0.1 });
      capBlock(e, I, th, 2.55, 4.68, 2.65, { size: 9.5, pySize: 7.5, h: 0.22, noCredit: true });
      e.push(R(5.4, 3.05, 4.0, 2.1, { fill: th.paper, r: 0.22 }));
      e.push(caps(5.58, 3.12, 3, 0.24, 'MEANING  意思', th));
      meanBlock(e, I, 5.58, 3.36, 3.7, I.ex[0] ? 0.78 : 1.7, { size: 14, color: th.ink }, { size: 10.5, color: th.ink2, italic: true, font: 'py' }, 'top');
      if (I.ex[0]) {
        e.push(R(5.55, 4.22, 3.7, 0.78, { fill: th.card, r: 0.2 }));
        e.push(T(5.72, 4.26, 3.0, 0.4, tokensRuns(I.ex[0].zh, I.w, 12.5, th), { valign: 'middle' }));
        e.push(T(5.72, 4.64, 3.0, 0.3, I.ex[0].py, { size: 8.5, color: th.ink2, font: 'py', valign: 'middle' }));
        e.push(say(8.75, 4.4, 0.42, I.ex[0].zh, th.accent));
      }
      if (I.img) e.push(T(2.5, 5.16, 2.75, 0.14, '图：' + I.img.by + ' · ' + I.img.lic, { size: 5.5, color: th.ink2, align: 'center', valign: 'middle', font: 'py' }));
      return { kind: 'word', els: e, notes: wordNotes(I) };
    },
    use: function (I, th) {
      if (!I.ex.length) return null;
      var e = []; panelChrome(e, th, I.w, '搭配 · 例句', 'PATTERNS & EXAMPLES  ·  ' + I.w + ' ' + I.py);
      e.push(R(2.5, 1.3, 2.7, 3.85, { fill: th.paper, r: 0.22 }));
      e.push(caps(2.68, 1.38, 2.4, 0.26, 'PATTERNS  搭配', th));
      var U = I.use.slice(0, 4), n = Math.max(1, U.length), h = Math.min(0.72, (3.3 - (n - 1) * 0.12) / n);
      U.forEach(function (u, k) {
        var y = 1.7 + k * (h + 0.12);
        e.push(R(2.65, y, 2.4, h, { fill: k % 2 ? th.a2soft : th.card, r: 0.16 }));
        e.push(T(2.8, y, 2.15, h, u, { size: u.length > 18 ? 10.5 : 12, color: th.ink, valign: 'middle' }));
      });
      e.push(R(5.35, 1.3, 4.05, 3.85, { fill: th.paper, r: 0.22, shadow: true }));
      e.push(caps(5.53, 1.38, 3, 0.26, 'EXAMPLES  例句', th));
      var X = I.ex.slice(0, 3), bh = 3.35 / X.length;
      X.forEach(function (x, k) {
        var y = 1.72 + k * bh;
        e.push(R(5.5, y + 0.06, 0.38, 0.38, { fill: k % 2 ? th.a2 : th.accent, ellipse: true }));
        e.push(T(5.5, y + 0.06, 0.38, 0.38, String(k + 1), { size: 11, bold: true, color: '#ffffff', align: 'center', valign: 'middle', font: 'py' }));
        e.push(T(6.0, y, 2.85, 0.5, tokensRuns(x.zh, I.w, 15, th), { valign: 'middle' }));
        e.push(T(6.0, y + 0.48, 3.3, 0.26, x.py, { size: 9, color: th.ink2, font: 'py', valign: 'middle' }));
        e.push(T(6.0, y + 0.72, 3.3, 0.26, x.en, { size: 9, color: th.ink2, italic: true, font: 'py', valign: 'middle' }));
        e.push(say(8.92, y + 0.06, 0.38, x.zh, th.a2));
      });
      return { kind: 'use', els: e, notes: exNotes(X) };
    }
  };

  /* ---------- 贴纸：自己画的星星、太阳、星球、郁金香、草莓、彩虹、爱心和小动物；白边 + 投影，像剪下来的贴纸 ---------- */
  function stickerize(paint) {
    return function (g, W, H) {
      var o = canvas(W, H), og = o.getContext('2d'), m = Math.min(W, H) * 0.1;
      og.translate(m, m); paint(og, W - 2 * m, H - 2 * m);
      var b = canvas(W, H), bg = b.getContext('2d'), r = Math.min(W, H) * 0.045;
      for (var a = 0; a < 16; a++) bg.drawImage(o, Math.cos(a / 8 * Math.PI) * r, Math.sin(a / 8 * Math.PI) * r);
      bg.globalCompositeOperation = 'source-in'; bg.fillStyle = '#ffffff'; bg.fillRect(0, 0, W, H);
      g.save(); g.shadowColor = 'rgba(70,45,20,.3)'; g.shadowBlur = r * 1.3; g.shadowOffsetY = r * 0.5; g.drawImage(b, 0, 0); g.restore();
      g.drawImage(o, 0, 0);
    };
  }
  function kawaii(g, cx, cy, r, kind) {
    g.fillStyle = '#3a2a22';
    [-1, 1].forEach(function (k) { g.beginPath(); g.ellipse(cx + k * r * 0.36, cy - r * 0.02, r * 0.09, r * 0.11, 0, 0, 7); g.fill(); });
    g.fillStyle = '#ffffff'; [-1, 1].forEach(function (k) { g.beginPath(); g.arc(cx + k * r * 0.36 + r * 0.03, cy - r * 0.07, r * 0.035, 0, 7); g.fill(); });
    g.fillStyle = 'rgba(255,110,110,.5)'; [-1, 1].forEach(function (k) { g.beginPath(); g.ellipse(cx + k * r * 0.6, cy + r * 0.2, r * 0.14, r * 0.085, 0, 0, 7); g.fill(); });
    g.strokeStyle = '#3a2a22'; g.lineWidth = r * 0.06; g.lineCap = 'round';
    if (kind === 'chick') return;
    if (kind === 'cat') { [-1, 1].forEach(function (k) { g.beginPath(); g.arc(cx + k * r * 0.09, cy + r * 0.14, r * 0.09, 0.15, Math.PI - 0.15); g.stroke(); }); return; }
    if (kind === 'bear') { g.beginPath(); g.moveTo(cx, cy + r * 0.28); g.lineTo(cx, cy + r * 0.38); g.stroke(); return; }
    g.beginPath(); g.arc(cx, cy + r * 0.1, r * 0.15, 0.25, Math.PI - 0.25); g.stroke();
  }
  function paintAnimal(kind, col) {
    return stickerize(function (g, W, H) {
      var r = Math.min(W, H) * 0.34, cx = W / 2, cy = H * 0.6, inner = '#f7b7b5';
      g.fillStyle = col;
      if (kind === 'cat') [-1, 1].forEach(function (k) { g.beginPath(); g.moveTo(cx + k * r * 0.95, cy - r * 0.15); g.lineTo(cx + k * r * 0.78, cy - r * 1.3); g.lineTo(cx + k * r * 0.12, cy - r * 0.85); g.closePath(); g.fill(); });
      if (kind === 'bear') [-1, 1].forEach(function (k) { g.fillStyle = col; g.beginPath(); g.arc(cx + k * r * 0.72, cy - r * 0.72, r * 0.32, 0, 7); g.fill(); g.fillStyle = inner; g.beginPath(); g.arc(cx + k * r * 0.72, cy - r * 0.72, r * 0.15, 0, 7); g.fill(); });
      if (kind === 'bunny') [-1, 1].forEach(function (k) { g.fillStyle = col; g.beginPath(); g.ellipse(cx + k * r * 0.42, cy - r * 1.12, r * 0.22, r * 0.62, k * 0.15, 0, 7); g.fill(); g.fillStyle = inner; g.beginPath(); g.ellipse(cx + k * r * 0.42, cy - r * 1.08, r * 0.1, r * 0.42, k * 0.15, 0, 7); g.fill(); });
      if (kind === 'chick') { g.strokeStyle = mix(col, '#7a4a10', 0.4); g.lineWidth = r * 0.08; g.lineCap = 'round'; [-0.18, 0.12].forEach(function (k) { g.beginPath(); g.moveTo(cx, cy - r * 0.95); g.quadraticCurveTo(cx + k * r * 1.6, cy - r * 1.45, cx + k * r * 2.2, cy - r * 1.25); g.stroke(); }); }
      g.fillStyle = col; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
      if (kind === 'bear') { g.fillStyle = mix(col, '#ffffff', 0.55); g.beginPath(); g.ellipse(cx, cy + r * 0.3, r * 0.32, r * 0.22, 0, 0, 7); g.fill(); g.fillStyle = '#3a2a22'; g.beginPath(); g.ellipse(cx, cy + r * 0.22, r * 0.1, r * 0.065, 0, 0, 7); g.fill(); }
      kawaii(g, cx, cy, r, kind);
      if (kind === 'chick') { g.fillStyle = '#f08a3c'; g.beginPath(); g.moveTo(cx - r * 0.13, cy + r * 0.12); g.lineTo(cx + r * 0.13, cy + r * 0.12); g.lineTo(cx, cy + r * 0.3); g.closePath(); g.fill(); }
    });
  }
  function starPath(g, cx, cy, R, r, n) { g.beginPath(); for (var i = 0; i < n * 2; i++) { var a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? r : R; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.closePath(); }
  function paintStar(col, face) {
    return stickerize(function (g, W, H) {
      var R = Math.min(W, H) * 0.5; g.fillStyle = col; g.strokeStyle = col; g.lineJoin = 'round'; g.lineWidth = R * 0.16;
      starPath(g, W / 2, H / 2 + R * 0.08, R * 0.88, R * 0.42, 5); g.fill(); g.stroke();
      if (face) kawaii(g, W / 2, H / 2 + R * 0.14, R * 0.4, 'smile');
    });
  }
  function paintSun(col) {
    return stickerize(function (g, W, H) {
      var c = W / 2, m = H / 2, R = Math.min(W, H) * 0.5; g.fillStyle = mix(col, '#f08a3c', 0.4);
      for (var i = 0; i < 12; i++) { var a = i * Math.PI / 6; g.beginPath(); g.moveTo(c + Math.cos(a - 0.17) * R * 0.6, m + Math.sin(a - 0.17) * R * 0.6); g.lineTo(c + Math.cos(a) * R * 0.98, m + Math.sin(a) * R * 0.98); g.lineTo(c + Math.cos(a + 0.17) * R * 0.6, m + Math.sin(a + 0.17) * R * 0.6); g.fill(); }
      g.fillStyle = col; g.beginPath(); g.arc(c, m, R * 0.64, 0, 7); g.fill(); kawaii(g, c, m, R * 0.55, 'smile');
    });
  }
  function paintPlanet(col, ring) {
    return stickerize(function (g, W, H) {
      var R = Math.min(W, H) * 0.29; g.translate(W / 2, H / 2); g.rotate(-0.35); g.strokeStyle = ring; g.lineWidth = R * 0.17; g.lineCap = 'round';
      g.beginPath(); g.ellipse(0, 0, R * 1.65, R * 0.45, 0, Math.PI, 2 * Math.PI); g.stroke();
      g.fillStyle = col; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(-R * 0.35, -R * 0.35, R * 0.22, 0, 7); g.fill();
      g.beginPath(); g.ellipse(0, 0, R * 1.65, R * 0.45, 0, 0, Math.PI); g.stroke();
    });
  }
  function paintTulips(cols) {
    return stickerize(function (g, W, H) {
      [0.2, 0.5, 0.8].forEach(function (fx, k) {
        var x = W * fx, r = W * 0.11, top = H * (k === 1 ? 0.06 : 0.2);
        g.strokeStyle = '#4f9a55'; g.lineWidth = W * 0.03; g.beginPath(); g.moveTo(x, top + r); g.lineTo(x, H); g.stroke();
        g.fillStyle = '#5fae62'; g.beginPath(); g.ellipse(x + r * 0.6, H * 0.78, r * 0.32, r * 0.85, 0.5, 0, 7); g.fill();
        g.fillStyle = cols[k % cols.length]; g.beginPath(); g.moveTo(x - r, top); g.lineTo(x - r * 0.5, top + r * 0.45); g.lineTo(x, top - r * 0.1); g.lineTo(x + r * 0.5, top + r * 0.45); g.lineTo(x + r, top);
        g.quadraticCurveTo(x + r * 1.05, top + r * 1.5, x, top + r * 1.5); g.quadraticCurveTo(x - r * 1.05, top + r * 1.5, x - r, top); g.fill();
      });
    });
  }
  function paintBerry() {
    return stickerize(function (g, W, H) {
      var c = W / 2, R = Math.min(W, H) * 0.42;
      g.fillStyle = '#e8484a'; g.beginPath(); g.moveTo(c, H * 0.95); g.bezierCurveTo(c - R * 1.3, H * 0.6, c - R * 1.0, H * 0.18, c, H * 0.25); g.bezierCurveTo(c + R * 1.0, H * 0.18, c + R * 1.3, H * 0.6, c, H * 0.95); g.fill();
      g.fillStyle = '#ffe79a'; [[-0.4, 0.42], [0, 0.4], [0.4, 0.42], [-0.25, 0.58], [0.25, 0.58], [-0.45, 0.6], [0.45, 0.6], [0, 0.72], [-0.15, 0.84], [0.15, 0.84]].forEach(function (p) { g.beginPath(); g.ellipse(c + p[0] * R, H * p[1], R * 0.045, R * 0.075, 0, 0, 7); g.fill(); });
      g.fillStyle = '#4f9a55'; for (var k = 0; k < 5; k++) { var a = -Math.PI / 2 + (k - 2) * 0.62; g.beginPath(); g.ellipse(c + Math.cos(a) * R * 0.28, H * 0.24 + Math.sin(a) * R * 0.1, R * 0.28, R * 0.09, a, 0, 7); g.fill(); }
    });
  }
  function paintRainbow() {
    return stickerize(function (g, W, H) {
      var c = W / 2, b = H * 0.8, R = Math.min(W / 2, H * 0.78);
      ['#ef6b6b', '#f6a04d', '#f6d55c', '#6cc08b', '#5aa9e6'].forEach(function (col, k) { g.strokeStyle = col; g.lineWidth = R * 0.13; g.beginPath(); g.arc(c, b, R * (0.9 - k * 0.12), Math.PI, 2 * Math.PI); g.stroke(); });
      g.fillStyle = '#eaf2fb'; [c - R * 0.66, c + R * 0.66].forEach(function (x) { [[-0.15, 0.02], [0, -0.08], [0.15, 0.02]].forEach(function (d) { g.beginPath(); g.arc(x + d[0] * R, b + d[1] * R, R * 0.15, 0, 7); g.fill(); }); });
    });
  }
  function paintHeart(col) {
    return stickerize(function (g, W, H) {
      var c = W / 2; g.fillStyle = col; g.beginPath(); g.moveTo(c, H * 0.92);
      g.bezierCurveTo(-W * 0.12, H * 0.45, W * 0.15, -H * 0.08, c, H * 0.26); g.bezierCurveTo(W * 0.85, -H * 0.08, W * 1.12, H * 0.45, c, H * 0.92); g.fill();
      g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(W * 0.3, H * 0.33, W * 0.08, H * 0.05, -0.6, 0, 7); g.fill();
    });
  }
  function paintBurst(col, txt, sub) {
    return function (g, W, H) {
      var c = W / 2, m = H / 2, R = Math.min(W, H) * 0.46;
      g.save(); g.shadowColor = 'rgba(70,45,20,.25)'; g.shadowBlur = R * 0.1; g.shadowOffsetY = R * 0.05; g.fillStyle = col; starPath(g, c, m, R, R * 0.84, 18); g.fill(); g.restore();
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = R * 0.035; g.setLineDash([R * 0.07, R * 0.05]); g.beginPath(); g.arc(c, m, R * 0.7, 0, 7); g.stroke(); g.setLineDash([]);
      g.fillStyle = onColor(col); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '900 ' + (R * 0.5) + 'px "Segoe UI Black","Arial Black",sans-serif'; g.fillText(txt, c, m - R * 0.08);
      if (sub) { g.font = '700 ' + (R * 0.19) + 'px "Segoe UI",sans-serif'; g.fillText(sub, c, m + R * 0.36); }
    };
  }
  function rotD(d, deg) { d.rot = deg; return d; }
  /* 照片贴纸：白边（可再加一圈彩色粗描边，像杂志里的剪贴画），可以斜放 */
  function photoSticker(e, I, x, y, w, h, th, o) {
    o = o || {}; var b = o.border || 0.08, rot = o.rot || 0, ow = o.outerW || 0;
    if (o.outer) e.push(R(x - b - ow, y - b - ow, w + 2 * (b + ow), h + 2 * (b + ow), { fill: o.outer, r: 0.14, rot: rot, shadow: true }));
    e.push(R(x - b, y - b, w + 2 * b, h + 2 * b, { fill: '#ffffff', r: o.outer ? 0.08 : 0.04, rot: rot, shadow: !o.outer }));
    if (I.img) e.push({ t: 'img', x: x, y: y, w: w, h: h, src: I.img.src, rot: rot });
    else { e.push(R(x, y, w, h, { fill: th.tile2, rot: rot })); e.push(T(x, y, w, h, I.w, { size: Math.min(60, h * 40), color: '#ffffff', font: 'kai', align: 'center', valign: 'middle', rot: rot })); }
  }
  function credit(e, I, th, x, y, w) { if (I.img) e.push(T(x, y, w, 0.18, '图：' + I.img.by + ' · ' + I.img.lic, { size: 5.5, color: th.ink2, align: 'center', valign: 'middle', font: 'py' })); }
  function spacedCaps(s, n) { s = String(s || '').split(/[;,(（]/)[0].trim().toUpperCase().slice(0, n || 18); return s.split(' ').map(function (w) { return w.split('').join(' '); }).join('   '); }
  var ANIMALS = [['cat', '#f6c544'], ['bear', '#c98b5b'], ['bunny', '#f3eee8'], ['chick', '#ffd84d']];
  function animal(i, x, y, s) { var a = ANIMALS[((i % 4) + 4) % 4]; return D(x, y, s, s, 'an-' + a[0], paintAnimal(a[0], a[1])); }

  /* ---------- 小学 / 初中风格共用：字块、贴纸人物（img/stickers，透明 PNG） ---------- */
  var LINE = '#3c3c3c', TILES = ['#f9c9c9', '#fde7a6', '#bfe0f5', '#cfe9c7'];
  var STK = { dino: ['dino', 600, 640], hanfu: ['kids-hanfu', 900, 707], highfive: ['kids-highfive', 900, 724], walk: ['kids-walk', 1000, 622] };
  function stk(name, x, y, w, rot) { var a = STK[name]; return { t: 'img', sticker: true, x: x, y: y, w: w, h: w * a[2] / a[1], src: 'img/stickers/' + a[0] + '.png', rot: rot || 0 }; }
  /* 一个字一块彩色方块（像黑板上的字卡），方块里是笔顺动画；cx = 中心 */
  function charTiles(e, th, chars, cx, y, maxS, o) {
    o = o || {}; var n = chars.length, gap = o.gap || 0.18, s = Math.min(maxS, ((o.w || 8) - (n - 1) * gap) / n), tot = n * s + (n - 1) * gap, x0 = cx - tot / 2, rots = [-4, 3, -2, 4, -3, 2, -4];
    chars.forEach(function (c, k) {
      var x = x0 + k * (s + gap), r = o.flat ? 0 : rots[k % 7], fill = o.fill || TILES[(k + (o.off || 0)) % 4];
      e.push(R(x, y, s, s, { fill: fill, line: o.line || LINE, lw: o.lw || 1.6, r: o.r || 0.12, rot: r, shadow: !!o.shadow }));
      if (o.stroke && STROKES[c] && deck.parts.stroke) e.push({ t: 'stroke', x: x + s * 0.07, y: y + s * 0.07, w: s * 0.86, h: s * 0.86, ch: c, bg: fill, rot: r });
      else e.push(T(x, y, s, s, c, { size: s * 72 * 0.66, font: 'kai', bold: true, color: o.color || LINE, align: 'center', valign: 'middle', rot: r, lh: 1 }));
    });
    return s;
  }
  /* 一排排居中的词语小胶囊 */
  function wordPills(e, th, words, x0, x1, y, maxY, o) {
    var rows = [[]], W = x1 - x0, used = 0;
    words.forEach(function (w) { var t = w + '  ' + LIST[IDX[w]][1], wd = textW(t, 14) + 0.44; if (used + wd > W && rows[rows.length - 1].length) { rows.push([]); used = 0; } rows[rows.length - 1].push([t, wd]); used += wd + 0.12; });
    rows.forEach(function (r, k) {
      var yy = y + k * 0.54; if (yy + 0.44 > maxY) return;
      var tot = r.reduce(function (a, b) { return a + b[1]; }, 0) + (r.length - 1) * 0.12, x = o.left ? x0 : x0 + (W - tot) / 2;
      r.forEach(function (p, j) { x = pill(e, x, yy, p[0], { w: p[1], fill: o.fills ? o.fills[(k + j) % o.fills.length] : '#ffffff', line: o.line, lw: o.lw || 1.2, color: o.color || LINE, size: 14, h: 0.44, font: 'kai', bold: true }) + 0.12; });
    });
  }
  function photo(e, I, x, y, w, h, th) {
    if (I.img) e.push({ t: 'img', x: x, y: y, w: w, h: h, src: I.img.src });
    else { e.push(R(x, y, w, h, { fill: TILES[2] })); e.push(T(x, y, w, h, I.w, { size: Math.min(60, h * 40), color: '#ffffff', font: 'kai', align: 'center', valign: 'middle' })); }
  }

  /* ---------- 黑板小课堂（小学）：天蓝底、绿色黑板框、奶油色板面、木头粉笔槽、彩色字块 ---------- */
  LAY.board = {
    cover: function (th) {
      var e = [], title = deck.title || '汉语生词', ch = title.replace(/[\s·・]/g, '').split('');
      if (ch.length <= 7 && /^[㐀-鿿]+$/.test(ch.join(''))) charTiles(e, th, ch, 5, 0.72, 1.2, { w: 7.2, shadow: true });
      else e.push(T(1, 0.75, 8, 1.2, title, { size: 40, bold: true, font: 'kai', color: LINE, align: 'center', valign: 'middle' }));
      e.push(T(1.5, 2.12, 7, 0.5, 'HSK 1 · 今天学 ' + cart.length + ' 个新词', { size: 20, font: 'kai', bold: true, color: LINE, align: 'center', valign: 'middle' }));
      e.push(R(2.7, 2.66, 4.6, 0.025, { fill: LINE }));
      wordPills(e, th, cart.slice(0, 24), 1.95, 7.35, 2.92, 4.8, { line: LINE, fills: ['#ffffff', TILES[1], TILES[2]] });
      e.push(stk('hanfu', 7.45, 3.02, 2.15));
      e.push(stk('dino', 0.5, 3.45, 1.25, -6));
      return { kind: 'cover', els: e, notes: '本课生词：' + cart.join('、') };
    },
    word: function (I, i, th) {
      var e = [], chars = I.w.split(''), cx = 2.85;
      pill(e, 0.75, 0.52, I.pos, { fill: '#ffffff', line: LINE, lw: 1.2, color: LINE, size: 12, h: 0.38, font: 'py' });
      var s = charTiles(e, th, chars, cx, 1.02, chars.length === 1 ? 1.6 : 1.4, { w: 4.0, stroke: true, shadow: true }), y = 1.02 + s + 0.16, pz = I.py.length > 10 ? 28 : 36;
      e.push(T(0.75, y, 4.2, 0.62, I.py, { size: pz, bold: true, color: th.at, font: 'py', align: 'center', valign: 'middle' }));
      e.push(say(Math.min(4.6, cx + textW(I.py, pz) * 0.55 + 0.12), y + 0.08, 0.46, I.w, th.accent));
      var y0 = y + 0.72, mf = meanFit(I, 3.8, 19, 13, Math.min(1.9, 5.42 - y0 - 0.14)), mh = Math.max(I.zh ? 1.02 : 0.6, mf.need + 0.16);
      e.push(R(0.85, y0, 4.0, mh, { fill: '#ffffff', line: LINE, lw: 1.3, r: 0.2 }));
      meanBlock(e, I, 0.95, y0 + 0.06, 3.8, mh - 0.12, { size: 19, color: LINE, bold: true, align: 'center' }, { size: 13, color: '#4a4a4a', italic: true, font: 'py', align: 'center' });
      e.push(R(5.4, 0.66, 3.75, 2.85, { fill: '#ffffff', line: LINE, lw: 1.6, r: 0.18, shadow: true }));
      photo(e, I, 5.52, 0.78, 3.51, 2.61, th);
      if (I.img) {
        e.push(R(5.55, 3.66, 3.45, 0.8, { fill: TILES[1], line: LINE, lw: 1.3, r: 0.4 }));
        e.push(T(5.55, 3.68, 3.45, 0.44, I.img.cap, { size: 19, font: 'kai', bold: true, color: LINE, align: 'center', valign: 'middle' }));
        e.push(T(5.55, 4.1, 3.45, 0.3, pinyinOf(I.img.cap), { size: 12, color: '#3f3f3f', font: 'py', align: 'center', valign: 'middle' }));
        credit(e, I, th, 5.4, 4.54, 3.75);
      }
      return { kind: 'word', els: e, notes: wordNotes(I) };
    },
    use: function (I, th) {
      if (!I.ex.length) return null;
      var e = [];
      e.push(T(0.75, 0.5, 5.6, 0.66, [{ text: I.w + '  ', size: 30, font: 'kai', bold: true, color: LINE }, { text: I.py, size: 18, font: 'py', bold: true, color: th.at }], { valign: 'middle' }));
      pill(e, 9.25, 0.6, '搭配 · 例句', { right: true, fill: TILES[1], line: LINE, lw: 1.2, color: LINE, size: 15, h: 0.46, font: 'kai' });
      var U = I.use.slice(0, 4), n = Math.max(1, U.length), h = Math.min(0.72, (3.4 - (n - 1) * 0.14) / n);
      U.forEach(function (u, k) {
        var y = 1.34 + k * (h + 0.14);
        e.push(R(0.75, y, 3.4, h, { fill: TILES[k % 4], line: LINE, lw: 1.3, r: h / 2 }));
        e.push(T(0.98, y, 3.0, h, u, { size: u.length > 16 ? 14 : 17, bold: true, color: LINE, valign: 'middle' }));
      });
      e.push(R(4.4, 1.3, 4.95, 3.45, { fill: '#ffffff', line: LINE, lw: 1.3, r: 0.2 }));
      var X = I.ex.slice(0, 3), bh = 3.3 / X.length;
      X.forEach(function (x, k) {
        var y = 1.38 + k * bh;
        if (k) e.push(R(4.6, y - 0.04, 4.55, 0.015, { fill: '#cfcfcf' }));
        e.push(R(4.55, y + 0.1, 0.4, 0.4, { fill: TILES[(k + 2) % 4], line: LINE, lw: 1.1, ellipse: true }));
        e.push(T(4.55, y + 0.1, 0.4, 0.4, String(k + 1), { size: 13, bold: true, color: LINE, align: 'center', valign: 'middle', font: 'py' }));
        e.push(T(5.08, y + 0.02, 3.6, 0.56, tokensRuns(x.zh, I.w, 20, th), { valign: 'middle' }));
        e.push(say(8.78, y + 0.1, 0.4, x.zh, th.accent));
        e.push(T(5.08, y + 0.56, 4.15, 0.26, x.py, { size: 12, color: '#3f3f3f', font: 'py', valign: 'middle' }));
        if (X.length < 3 || bh > 1.05) e.push(T(5.08, y + 0.8, 4.15, 0.26, x.en, { size: 11, color: '#5a5a5a', italic: true, font: 'py', valign: 'middle' }));
      });
      return { kind: 'use', els: e, notes: exNotes(X) };
    }
  };

  /* ---------- 绿野童趣（小学 / 初中）：亮色底、黄色色块、奶油大卡片、橙色标题、粗边框 ---------- */
  LAY.pop = {
    cover: function (th) {
      var e = [], title = deck.title || 'HSK 1 · 生词';
      e.push(T(1.3, 0.72, 7.4, 0.4, 'CHINESE  CLASS', { size: 13, ls: 6, bold: true, color: th.hot, font: 'py', align: 'center', valign: 'middle' }));
      e.push(T(1.3, 1.08, 7.4, 1.1, title, { size: title.length > 8 ? 40 : 54, bold: true, font: 'kai', color: th.hot, align: 'center', valign: 'middle' }));
      var bt = '今天学 ' + cart.length + ' 个新词', bw = textW(bt, 15) + 0.9;
      e.push(R(5 - bw / 2, 2.3, bw, 0.44, { fill: th.accent, r: 0.22 }));
      e.push(T(5 - bw / 2, 2.3, bw, 0.44, bt, { size: 15, bold: true, font: 'kai', color: th.onA, align: 'center', valign: 'middle' }));
      wordPills(e, th, cart.slice(0, 24), 2.4, 7.6, 3.0, 5.0, { line: th.accent, lw: 1.6, fills: ['#ffffff', mix(th.sun, '#ffffff', 0.55)] });
      e.push(stk('dino', 0.55, 2.75, 1.65, -4));
      e.push(stk('highfive', 7.55, 2.95, 2.0));
      return { kind: 'cover', els: e, notes: '本课生词：' + cart.join('、') };
    },
    word: function (I, i, th) {
      var e = [], chars = I.w.split(''), n = chars.length, dark = mix(th.hot, '#1d1a17', 0.25);
      var x = pill(e, 0.75, 0.58, '生词 · NEW WORD', { fill: dark, color: '#ffffff', size: 13, h: 0.42 });
      pill(e, x + 0.12, 0.58, I.pos, { fill: '#ffffff', line: th.accent, lw: 1.6, color: th.at, size: 12, h: 0.42, font: 'py' });
      var s = Math.min(n === 1 ? 1.7 : 1.45, (4.2 - (n - 1) * 0.16) / n), tot = n * s + (n - 1) * 0.16, x0 = 0.75 + (4.2 - tot) / 2, y = 1.18;
      chars.forEach(function (c, k) {
        var bx = x0 + k * (s + 0.16), bg = '#fff6dc';
        e.push(R(bx, y, s, s, { fill: bg, line: th.accent, lw: 3, r: 0.24 }));
        if (STROKES[c] && deck.parts.stroke) e.push({ t: 'stroke', x: bx + s * 0.08, y: y + s * 0.08, w: s * 0.84, h: s * 0.84, ch: c, bg: bg });
        else e.push(T(bx, y, s, s, c, { size: s * 72 * 0.66, font: 'kai', bold: true, color: LINE, align: 'center', valign: 'middle', lh: 1 }));
      });
      var py = y + s + 0.1, pz = I.py.length > 10 ? 28 : 36;
      e.push(T(0.75, py, 4.2, 0.62, I.py, { size: pz, bold: true, color: dark, font: 'py', align: 'center', valign: 'middle' }));
      e.push(say(Math.min(4.6, 2.85 + textW(I.py, pz) * 0.55 + 0.12), py + 0.08, 0.46, I.w, dark));
      var y0 = py + 0.7, mf = meanFit(I, 3.6, 19, 13, Math.min(1.9, 5.42 - y0 - 0.14)), mh = Math.max(I.zh ? 1.02 : 0.6, mf.need + 0.16);
      e.push(R(0.95, y0, 3.8, mh, { fill: '#ffffff', line: th.accent, lw: 2, r: 0.24 }));
      meanBlock(e, I, 1.05, y0 + 0.06, 3.6, mh - 0.12, { size: 19, color: LINE, bold: true, align: 'center' }, { size: 13, color: '#4a4a4a', italic: true, font: 'py', align: 'center' });
      e.push(R(5.3, 0.62, 4.0, 3.06, { fill: th.hot, r: 0.28, shadow: true }));
      photo(e, I, 5.45, 0.77, 3.7, 2.76, th);
      if (I.img) {
        e.push(R(5.5, 3.84, 3.6, 0.82, { fill: '#ffffff', line: th.accent, lw: 2, r: 0.41 }));
        e.push(T(5.5, 3.86, 3.6, 0.46, I.img.cap, { size: 19, font: 'kai', bold: true, color: LINE, align: 'center', valign: 'middle' }));
        e.push(T(5.5, 4.29, 3.6, 0.3, pinyinOf(I.img.cap), { size: 12, color: '#3f3f3f', font: 'py', align: 'center', valign: 'middle' }));
        credit(e, I, th, 5.3, 4.74, 4.0);
      }
      return { kind: 'word', els: e, notes: wordNotes(I) };
    },
    use: function (I, th) {
      if (!I.ex.length) return null;
      var e = [], dark = mix(th.hot, '#1d1a17', 0.25), soft = [mix(th.hot, '#ffffff', 0.82), mix(th.accent, '#ffffff', 0.75)], edge = [th.hot, th.accent];
      e.push(T(0.75, 0.5, 5.6, 0.72, [{ text: I.w + '  ', size: 34, font: 'kai', bold: true, color: dark }, { text: I.py, size: 18, font: 'py', bold: true, color: th.at }], { valign: 'middle' }));
      pill(e, 9.25, 0.64, '搭配 · 例句', { right: true, fill: dark, color: '#ffffff', size: 15, h: 0.46, font: 'kai' });
      var U = I.use.slice(0, 4), n = Math.max(1, U.length), h = Math.min(0.74, (3.55 - (n - 1) * 0.15) / n);
      U.forEach(function (u, k) {
        var y = 1.38 + k * (h + 0.15);
        e.push(R(0.75, y, 3.4, h, { fill: soft[k % 2], line: edge[k % 2], lw: 2.5, r: h / 2 }));
        e.push(R(0.92, y + h / 2 - 0.1, 0.2, 0.2, { fill: edge[k % 2], ellipse: true }));
        e.push(T(1.24, y, 2.8, h, u, { size: u.length > 16 ? 14 : 17, color: LINE, bold: true, valign: 'middle' }));
      });
      e.push(R(4.4, 1.32, 4.95, 3.62, { fill: '#ffffff', line: th.accent, lw: 2.5, r: 0.26 }));
      var X = I.ex.slice(0, 3), bh = 3.45 / X.length;
      X.forEach(function (x, k) {
        var y = 1.42 + k * bh;
        if (k) e.push(R(4.65, y - 0.04, 4.45, 0.015, { fill: mix(th.accent, '#ffffff', 0.5) }));
        e.push(R(4.58, y + 0.1, 0.42, 0.42, { fill: k % 2 ? th.sun : soft[0], line: k % 2 ? null : th.hot, lw: 1.5, ellipse: true }));
        e.push(T(4.58, y + 0.1, 0.42, 0.42, String(k + 1), { size: 14, bold: true, color: LINE, align: 'center', valign: 'middle', font: 'py' }));
        e.push(T(5.12, y + 0.02, 3.55, 0.58, tokensRuns(x.zh, I.w, 20, th), { valign: 'middle' }));
        e.push(say(8.78, y + 0.1, 0.42, x.zh, dark));
        e.push(T(5.12, y + 0.58, 4.1, 0.27, x.py, { size: 12, color: '#3f3f3f', font: 'py', valign: 'middle' }));
        e.push(T(5.12, y + 0.84, 4.1, 0.27, x.en, { size: 11, color: '#5a5a5a', italic: true, font: 'py', valign: 'middle' }));
      });
      return { kind: 'use', els: e, notes: exNotes(X) };
    }
  };

  /* ---------- 粉蓝泡泡（小学）：粉蓝配色、白色大板、立体气球 / 胖胖小鸟 / 笑脸云（canvas 原创绘制，带渐变高光） ---------- */
  function paintPuff(bl, pk) {
    return function (g, W, H) {
      var r = Math.min(W, H) * 0.34, cx = W / 2, cy = H * 0.56;
      g.fillStyle = 'rgba(70,90,160,.16)'; g.beginPath(); g.ellipse(cx, cy + r * 1.02, r * 0.78, r * 0.12, 0, 0, 7); g.fill();
      g.fillStyle = pk; [-1, 1].forEach(function (k) { g.beginPath(); g.ellipse(cx + k * r * 0.3, cy + r * 0.94, r * 0.17, r * 0.09, 0, 0, 7); g.fill(); });
      [-1, 1].forEach(function (k) {
        g.save(); g.translate(cx + k * r * 0.93, cy + r * 0.12); g.rotate(k * 0.55);
        var gr = g.createLinearGradient(0, -r * 0.45, 0, r * 0.45); gr.addColorStop(0, mix(bl, '#ffffff', 0.4)); gr.addColorStop(1, mix(bl, '#1d2a5a', 0.1));
        g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, r * 0.26, r * 0.44, 0, 0, 7); g.fill();
        g.fillStyle = mix(pk, '#ffffff', 0.15); g.beginPath(); g.ellipse(0, r * 0.26, r * 0.17, r * 0.15, 0, 0, 7); g.fill(); g.restore();
      });
      [[-0.2, -1.0, -0.45, pk], [0.02, -1.08, 0.05, bl], [0.22, -0.99, 0.5, pk]].forEach(function (t) {
        g.save(); g.translate(cx + t[0] * r, cy + t[1] * r); g.rotate(t[2]); g.fillStyle = t[3]; g.beginPath(); g.ellipse(0, 0, r * 0.085, r * 0.2, 0, 0, 7); g.fill(); g.restore();
      });
      var gb = g.createRadialGradient(cx - r * 0.35, cy - r * 0.45, r * 0.1, cx, cy, r * 1.08);
      gb.addColorStop(0, '#ffffff'); gb.addColorStop(0.62, '#f3f5fb'); gb.addColorStop(1, '#d3dbee');
      g.fillStyle = gb; g.beginPath(); g.ellipse(cx, cy, r, r * 0.96, 0, 0, 7); g.fill();
      [-1, 1].forEach(function (k) {
        var ex = cx + k * r * 0.36, ey = cy - r * 0.06, eg = g.createRadialGradient(ex - r * 0.04, ey - r * 0.06, r * 0.02, ex, ey, r * 0.25);
        eg.addColorStop(0, '#4d4262'); eg.addColorStop(1, '#1b1526'); g.fillStyle = eg; g.beginPath(); g.ellipse(ex, ey, r * 0.19, r * 0.23, 0, 0, 7); g.fill();
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(ex - r * 0.05, ey - r * 0.09, r * 0.075, 0, 7); g.fill(); g.beginPath(); g.arc(ex + r * 0.06, ey + r * 0.08, r * 0.035, 0, 7); g.fill();
      });
      g.fillStyle = 'rgba(246,140,170,.55)'; [-1, 1].forEach(function (k) { g.beginPath(); g.ellipse(cx + k * r * 0.63, cy + r * 0.22, r * 0.15, r * 0.09, 0, 0, 7); g.fill(); });
      var gk = g.createLinearGradient(0, cy + r * 0.06, 0, cy + r * 0.38); gk.addColorStop(0, mix(pk, '#ffffff', 0.2)); gk.addColorStop(1, mix(pk, '#c0406a', 0.35));
      g.fillStyle = gk; g.beginPath(); g.moveTo(cx - r * 0.14, cy + r * 0.12); g.quadraticCurveTo(cx, cy + r * 0.04, cx + r * 0.14, cy + r * 0.12);
      g.quadraticCurveTo(cx + r * 0.07, cy + r * 0.38, cx, cy + r * 0.36); g.quadraticCurveTo(cx - r * 0.07, cy + r * 0.38, cx - r * 0.14, cy + r * 0.12); g.fill();
    };
  }
  function paintBalloons(cols) {
    return function (g, W, H) {
      var B = [[0.3, 0.25, 0.2, cols[0]], [0.7, 0.2, 0.22, cols[1]], [0.5, 0.4, 0.19, cols[2]]];
      g.strokeStyle = 'rgba(110,125,170,.7)'; g.lineWidth = W * 0.01;
      B.forEach(function (b) { var x = b[0] * W, y = b[1] * H + b[2] * W * 1.2; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + W * 0.06, y + H * 0.15, W * 0.45, H * 0.8, W * 0.5, H * 0.98); g.stroke(); });
      B.forEach(function (b) {
        var x = b[0] * W, y = b[1] * H, r = b[2] * W, gr = g.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.05, x, y, r * 1.25);
        gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.3, mix(b[3], '#ffffff', 0.35)); gr.addColorStop(1, mix(b[3], '#2a3060', 0.16));
        g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * 1.16, 0, 0, 7); g.fill();
        g.fillStyle = mix(b[3], '#2a3060', 0.12); g.beginPath(); g.moveTo(x - r * 0.12, y + r * 1.24); g.lineTo(x + r * 0.12, y + r * 1.24); g.lineTo(x, y + r * 1.1); g.closePath(); g.fill();
      });
    };
  }
  function paintCloudFace(bl) {
    return function (g, W, H) {
      var r = Math.min(H * 0.3, W * 0.2), cx = W / 2, cy = H * 0.58;
      g.fillStyle = 'rgba(80,100,170,.14)'; g.beginPath(); g.ellipse(cx, cy + r * 0.95, r * 1.5, r * 0.14, 0, 0, 7); g.fill();
      var gr = g.createLinearGradient(0, cy - r * 1.2, 0, cy + r * 0.9); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, mix(bl, '#ffffff', 0.68));
      g.fillStyle = gr; g.beginPath();
      [[-0.95, 0.15, 0.6], [-0.35, -0.35, 0.78], [0.42, -0.25, 0.68], [0.98, 0.2, 0.54], [0, 0.25, 0.72]].forEach(function (c) { g.moveTo(cx + c[0] * r + c[2] * r, cy + c[1] * r); g.arc(cx + c[0] * r, cy + c[1] * r, c[2] * r, 0, 7); });
      g.fill(); kawaii(g, cx, cy + r * 0.05, r * 0.7, 'smile');
    };
  }
  function puff(th, x, y, s) { return D(x, y, s, s, 'puff' + th.accent, paintPuff(th.accent, th.pink)); }
  function balloons(th, x, y, w) { return D(x, y, w, w * 1.45, 'bln' + th.accent, paintBalloons([th.pink, th.accent, '#ffffff'])); }
  LAY.bubble = {
    cover: function (th) {
      var e = [], title = deck.title || 'HSK 1 · 生词', dk = th.tag;
      pill(e, 0.8, 0.72, 'CHINESE CLASS · 汉语课', { fill: th.pink, color: dk, size: 13, h: 0.42, font: 'pyb' });
      e.push(T(0.8, 1.2, 5.8, 1.15, title, { size: title.length > 8 ? 40 : 52, bold: true, font: 'kai', color: dk, valign: 'middle' }));
      e.push(T(0.8, 2.3, 5.8, 0.5, '今天学 ' + cart.length + ' 个新词', { size: 21, bold: true, font: 'kai', color: th.ink, valign: 'middle' }));
      e.push(R(0.85, 2.86, 1.2, 0.07, { fill: th.pink, r: 0.035 }));
      wordPills(e, th, cart.slice(0, 18), 0.8, 6.3, 3.12, 4.98, { left: true, line: th.accent, lw: 1.6, color: th.ink, fills: ['#ffffff', th.pinkSoft, th.blueSoft] });
      e.push(D(6.75, 0.62, 1.6, 1.2, 'cld' + th.accent, paintCloudFace(th.accent)));
      e.push(balloons(th, 8.45, 0.5, 1.0));
      e.push(puff(th, 6.75, 1.95, 2.95));
      return { kind: 'cover', els: e, notes: '本课生词：' + cart.join('、') };
    },
    word: function (I, i, th) {
      var e = [], chars = I.w.split(''), n = chars.length, dk = th.tag;
      e.push(R(0.78, 0.6, 0.46, 0.46, { fill: th.pink, ellipse: true }));
      e.push(T(0.78, 0.6, 0.46, 0.46, String(i + 1), { size: 15, font: 'pyb', color: dk, align: 'center', valign: 'middle' }));
      pill(e, 1.36, 0.62, I.pos, { fill: th.blueSoft, color: dk, size: 12, h: 0.42, font: 'py' });
      var s = Math.min(n === 1 ? 1.65 : 1.42, (4.1 - (n - 1) * 0.2) / n), tot = n * s + (n - 1) * 0.2, x0 = 0.8 + (4.1 - tot) / 2, y = 1.22;
      chars.forEach(function (c, k) {
        var bx = x0 + k * (s + 0.2), bg = '#ffffff';
        e.push(R(bx + 0.07, y + 0.08, s, s, { fill: k % 2 ? th.accent : th.pink, r: 0.26 }));
        e.push(R(bx, y, s, s, { fill: bg, line: k % 2 ? th.accent : th.pink, lw: 3, r: 0.26 }));
        if (STROKES[c] && deck.parts.stroke) e.push({ t: 'stroke', x: bx + s * 0.08, y: y + s * 0.08, w: s * 0.84, h: s * 0.84, ch: c, bg: bg });
        else e.push(T(bx, y, s, s, c, { size: s * 72 * 0.66, font: 'kai', bold: true, color: th.ink, align: 'center', valign: 'middle', lh: 1 }));
      });
      var py = y + s + 0.14, pz = I.py.length > 10 ? 28 : 36;
      e.push(T(0.8, py, 4.1, 0.62, I.py, { size: pz, bold: true, color: dk, font: 'py', align: 'center', valign: 'middle' }));
      e.push(say(Math.min(4.55, 2.85 + textW(I.py, pz) * 0.55 + 0.12), py + 0.08, 0.46, I.w, th.accent));
      var y0 = py + 0.7, mf = meanFit(I, 3.6, 19, 13, Math.min(1.9, 5.42 - y0 - 0.14)), mh = Math.max(I.zh ? 1.02 : 0.6, mf.need + 0.16);
      e.push(R(0.95, y0, 3.8, mh, { fill: th.pinkSoft, r: 0.28 }));
      meanBlock(e, I, 1.05, y0 + 0.06, 3.6, mh - 0.12, { size: 19, color: th.ink, bold: true, align: 'center' }, { size: 13, color: th.ink2, italic: true, font: 'py', align: 'center' });
      e.push(R(5.3, 0.62, 4.0, 3.06, { fill: '#ffffff', line: th.accent, lw: 3, r: 0.3, shadow: true }));
      photo(e, I, 5.45, 0.77, 3.7, 2.76, th);
      if (I.img) {
        e.push(R(5.3, 3.86, 3.0, 0.82, { fill: th.blueSoft, r: 0.41 }));
        e.push(T(5.3, 3.88, 3.0, 0.46, I.img.cap, { size: I.img.cap.length > 9 ? 16 : 19, font: 'kai', bold: true, color: th.ink, align: 'center', valign: 'middle' }));
        e.push(T(5.3, 4.31, 3.0, 0.3, pinyinOf(I.img.cap), { size: 12, color: th.ink2, font: 'py', align: 'center', valign: 'middle' }));
        credit(e, I, th, 5.3, 4.74, 3.0);
      }
      e.push(puff(th, 8.3, 3.62, 1.15));
      return { kind: 'word', els: e, notes: wordNotes(I) };
    },
    use: function (I, th) {
      if (!I.ex.length) return null;
      var e = [], dk = th.tag, soft = [th.blueSoft, th.pinkSoft], edge = [th.accent, th.pink];
      e.push(T(0.8, 0.5, 5.6, 0.72, [{ text: I.w + '  ', size: 34, font: 'kai', bold: true, color: dk }, { text: I.py, size: 18, font: 'py', bold: true, color: th.at }], { valign: 'middle' }));
      pill(e, 9.2, 0.64, '搭配 · 例句', { right: true, fill: th.pink, color: dk, size: 15, h: 0.46, font: 'kai' });
      e.push(balloons(th, 6.75, 0.36, 0.62));
      var U = I.use.slice(0, 4), n = Math.max(1, U.length), h = Math.min(0.74, (3.5 - (n - 1) * 0.15) / n);
      U.forEach(function (u, k) {
        var y = 1.4 + k * (h + 0.15);
        e.push(R(0.8, y, 3.35, h, { fill: soft[k % 2], line: edge[k % 2], lw: 2.5, r: h / 2 }));
        e.push(R(0.97, y + h / 2 - 0.1, 0.2, 0.2, { fill: edge[k % 2], ellipse: true }));
        e.push(T(1.28, y, 2.75, h, u, { size: u.length > 16 ? 14 : 17, color: th.ink, bold: true, valign: 'middle' }));
      });
      e.push(R(4.4, 1.34, 4.9, 3.58, { fill: '#ffffff', line: mix(th.accent, '#ffffff', 0.3), lw: 2.5, r: 0.28, shadow: true }));
      var X = I.ex.slice(0, 3), bh = 3.42 / X.length;
      X.forEach(function (x, k) {
        var y = 1.42 + k * bh;
        if (k) e.push(R(4.65, y - 0.04, 4.4, 0.015, { fill: mix(th.accent, '#ffffff', 0.6) }));
        e.push(R(4.58, y + 0.1, 0.42, 0.42, { fill: soft[k % 2], line: edge[k % 2], lw: 1.5, ellipse: true }));
        e.push(T(4.58, y + 0.1, 0.42, 0.42, String(k + 1), { size: 14, color: dk, align: 'center', valign: 'middle', font: 'pyb' }));
        e.push(T(5.12, y + 0.02, 3.5, 0.58, tokensRuns(x.zh, I.w, 20, th), { valign: 'middle' }));
        e.push(say(8.72, y + 0.1, 0.42, x.zh, th.accent));
        e.push(T(5.12, y + 0.58, 4.05, 0.27, x.py, { size: 12, color: th.ink2, font: 'py', valign: 'middle' }));
        e.push(T(5.12, y + 0.84, 4.05, 0.27, x.en, { size: 11, color: th.ink2, italic: true, font: 'py', valign: 'middle' }));
      });
      return { kind: 'use', els: e, notes: exNotes(X) };
    }
  };

  /* ---------- 秋日农场 / 小餐馆（原有版式，颜色改为由主色推导） ---------- */
  var LAY_OLD = {
    cover: function (th) {
      var els = [], title = deck.title || 'HSK 1 · 生词';
      tagEl(els, th, '汉语课 · Chinese class');
      card(els, th, 1.1, 1.3, 7.8, 3.6, { hang: true });
      els.push(T(1.4, 1.55, 7.2, 1.0, title, { size: 40, bold: true, color: th.ink, align: 'center', valign: 'middle' }));
      els.push(T(1.4, 2.55, 7.2, 0.45, 'HSK 3.0 一级 · 共 ' + cart.length + ' 个生词', { size: 16, color: th.ink2, align: 'center', valign: 'middle' }));
      els.push(R(3.9, 3.1, 2.2, 0.03, { fill: th.accent }));
      els.push(T(1.5, 3.25, 7.0, 1.5, cart.slice(0, 24).join('　') + (cart.length > 24 ? '　…' : ''), { size: cart.length > 12 ? 20 : 26, color: th.at, align: 'center', valign: 'top', font: 'kai', lh: 1.35 }));
      return { kind: 'cover', els: els, notes: '本课生词：' + cart.join('、') };
    },
    word: function (I, i, th) {
      var els = [];
      tagEl(els, th, '生词 ' + (i + 1) + ' / ' + cart.length);
      card(els, th, 0.5, 1.25, 5.15, 3.9, { hang: true });
      els.push(T(0.75, 1.38, 4.65, 0.3, posText(I.w), { size: 11, color: th.ink2, valign: 'middle' }));
      strokeRow(els, th, I, 0.75, 1.72, 4.65, 1.45, { center: true, bg: th.card, line: th.grid, r: 0.1 });
      els.push(T(0.75, 3.24, 4.65, 0.52, I.py, { size: 28, color: th.at, font: 'py', align: 'center', valign: 'middle' }));
      els.push(say(4.85, 3.27, 0.46, I.w, th.accent));
      els.push(R(0.85, 3.84, 4.45, 0.02, { fill: th.outline }));
      meanBlock(els, I, 0.8, 3.92, 4.55, 1.2, { size: 15, color: th.ink }, { size: 12.5, color: th.ink2, font: 'py', italic: true }, 'top');
      card(els, th, 5.9, 1.25, 3.6, 3.9, { hang: true });
      imgBox(els, I, 6.07, 1.42, 3.26, 2.445, th, { frameFill: th.frame, frameLine: th.frame, r: 0.06 });
      capBlock(els, I, th, 6.07, 3.95, 3.26, { size: 13 });
      return { kind: 'word', els: els, notes: wordNotes(I) };
    },
    use: function (I, th) {
      if (!I.ex.length) return null;
      var els = [], tx = tagEl(els, th, '搭配 · 例句');
      els.push(T(tx + 0.2, 0.55, 4, 0.48, [{ text: I.w + '  ', size: 22, color: th.ink, font: 'kai' }, { text: I.py, size: 15, color: th.at, font: 'py' }], { valign: 'middle' }));
      card(els, th, 0.5, 1.25, 3.45, 3.9, { hang: true });
      els.push(T(0.75, 1.42, 3.0, 0.4, '常用搭配', { size: 15, bold: true, color: th.at, valign: 'middle' }));
      var lines = I.use.slice(0, 4), runs = lines.map(function (u, k) { return { text: '• ' + u, br: k < lines.length - 1 }; });
      els.push(T(0.75, 1.9, 3.0, 3.1, runs, { size: lines.join('').length > 70 ? 12 : 13.5, color: th.ink, valign: 'top', lh: 1.45, gap: 6 }));
      card(els, th, 4.2, 1.25, 5.3, 3.9, { hang: true });
      var X = I.ex.slice(0, 3), bh = 3.6 / X.length;
      X.forEach(function (x, k) {
        var y = 1.42 + k * bh;
        if (k) els.push(R(4.45, y - 0.06, 4.8, 0.015, { fill: th.outline }));
        els.push(T(4.45, y, 4.25, 0.5, tokensRuns(x.zh, I.w, 19, th), { valign: 'middle' }));
        els.push(say(8.85, y + 0.05, 0.4, x.zh, th.accent));
        els.push(T(4.45, y + 0.5, 4.8, 0.3, x.py, { size: 11.5, color: th.ink2, font: 'py', valign: 'middle' }));
        els.push(T(4.45, y + 0.8, 4.8, 0.3, x.en, { size: 11, color: th.ink2, font: 'py', italic: true, valign: 'middle' }));
      });
      return { kind: 'use', els: els, notes: exNotes(X) };
    }
  };
  LAY.farm = LAY_OLD; LAY.diner = LAY_OLD;
  function strokeNotes(I, chars) { return I.d && I.d.hz ? I.d.hz.filter(function (z) { return chars.indexOf(z.c) >= 0; }).map(function (z) { return z.c + '：' + z.tip; }).join('\n') : ''; }
  function exNotes(X) { return X.map(function (e) { return e.zh.replace(/ /g, '') + '  ' + e.py + '  ' + e.en; }).join('\n'); }

  /* --- 复习页 / 对话页（各风格共用，卡片样式随风格） --- */
  /* 课堂导入：用每个词的 BOPPPS“导入”和第一个趣味活动 */
  function warmSlide(th) {
    var ws = cart.filter(function (w) { return WORDS[w] && WORDS[w].bop; }).slice(0, 4); if (!ws.length) return null;
    var e = []; tagEl(e, th, '课堂导入 · Warm-up');
    e.push(caps(5.0, 0.64, 4.5, 0.3, 'LEAD-IN ACTIVITIES', th, { align: 'right', ls: 2 }));
    var n = ws.length, cols = n <= 2 ? n : 2, rows = Math.ceil(n / cols), gw = 0.25, cw = (9 - (cols - 1) * gw) / cols, ch = (3.85 - (rows - 1) * 0.2) / rows;
    ws.forEach(function (w, k) {
      var d = WORDS[w], x = 0.5 + (k % cols) * (cw + gw), y = 1.3 + Math.floor(k / cols) * (ch + 0.2), a = d.act && d.act[0];
      card(e, th, x, y, cw, ch, {});
      if (th.kid) { var tf = th.key === 'bubble' ? (k % 2 ? th.pinkSoft : th.blueSoft) : TILES[k % 4]; e.push(R(x + 0.2, y + 0.16, 0.62, 0.62, { fill: tf, line: th.key === 'board' ? LINE : null, lw: 1.2, r: 0.16 })); e.push(T(x + 0.2, y + 0.16, 0.62, 0.62, String(k + 1), { size: 22, font: 'pyb', color: th.ink, align: 'center', valign: 'middle', lh: 1 })); }
      var hx = th.kid ? x + 0.95 : x + 0.25;
      e.push(T(hx, y + (th.kid ? 0.2 : 0.14), cw - (hx - x) - 0.25, th.kid ? 0.56 : 0.5, [{ text: w + '  ', size: Z(th, 20, 26), color: th.ink, font: 'kai', bold: th.kid }, { text: LIST[IDX[w]][1], size: Z(th, 11, 15), color: th.at, font: 'py' }], { valign: 'middle' }));
      var by = y + (th.kid ? 0.88 : 0.66), at = a ? (a.tag ? a.tag + ' · ' : '') + a.name : '';
      /* 小学风格：活动标签放到标题行右边，正文有足够的高度 */
      e.push(T(x + 0.25, by, cw - 0.5, ch - (by - y) - (a && !th.kid ? 0.55 : 0.1), d.bop.b, { size: rows > 1 ? (th.kid ? (d.bop.b.length > 56 ? 13.5 : 15) : 11.5) : Z(th, 14, 17), color: th.ink, valign: 'top', lh: 1.32 }));
      if (a && th.kid) pill(e, x + cw - 0.22, y - 0.17, at, { right: true, fill: th.tag, color: th.tagInk, line: th.key === 'board' ? LINE : null, size: 11, h: 0.36 });
      else if (a) pill(e, x + 0.25, y + ch - 0.44, at, { fill: th.accent, color: th.onA, size: 9.5, h: 0.3 });
    });
    return { kind: 'warm', els: e, notes: ws.map(function (w) { var d = WORDS[w]; return w + '：' + d.bop.b + (d.act ? '\n  ' + d.act.map(function (a) { return '【' + (a.tag || '') + '】' + a.name + '：' + a.how; }).join('\n  ') : ''); }).join('\n\n') };
  }
  /* 复习游戏：题目先显示，点击（或 PPT 下一页）再出答案 */
  function revealHint(e, th) { e.push(Object.assign(caps(5.2, 5.24, 4.3, 0.24, '点击显示答案  ·  CLICK TO REVEAL  ▶', th, { align: 'right', size: 7 }), { onlyQ: true })); }
  function gameHead(e, th, zh, en, part, parts) { var x = tagEl(e, th, zh + (parts > 1 ? ' ' + part + '/' + parts : '')); e.push(caps(x + 0.2, 0.64, 9.5 - x - 0.2, 0.3, en, th, { align: 'right', ls: 2 })); }
  function chunks(a, n) { var out = []; for (var i = 0; i < a.length; i += n) out.push(a.slice(i, i + n)); return out; }
  function picGame(words, th, part, parts) {
    var e = []; gameHead(e, th, '游戏 · 看图说词', 'LOOK AND SAY', part, parts);
    var n = words.length, cols = n <= 3 ? n : 3, rows = Math.ceil(n / cols), gap = 0.25;
    var ch = Math.min((3.75 - (rows - 1) * gap) / rows, ((9 - (cols - 1) * gap) / cols) * 0.75), cw = ch * 4 / 3, x0 = (10 - (cols * cw + (cols - 1) * gap)) / 2;
    words.forEach(function (w, k) {
      var I = info(w), x = x0 + (k % cols) * (cw + gap), y = 1.3 + Math.floor(k / cols) * (ch + gap);
      imgBox(e, I, x, y, cw, ch, th, { frameFill: th.card, frameLine: th.frame, r: 0.08 });
      e.push(R(x + 0.08, y + 0.08, 0.36, 0.36, { fill: th.accent, ellipse: true }));
      e.push(T(x + 0.08, y + 0.08, 0.36, 0.36, String(k + 1), { size: 11, bold: true, color: th.onA, align: 'center', valign: 'middle', font: 'py' }));
      var lh = Z(th, 0.42, 0.52), lw = Math.min(cw - 0.3, textW(w + '  ' + I.py, Z(th, 13, 16)) + 0.5), lx = x + (cw - lw) / 2, ly = y + ch - lh - 0.1;
      e.push(R(lx, ly, lw, lh, { fill: th.kid ? '#ffffff' : th.card, line: th.accent, lw: Z(th, 1.2, 2), r: lh / 2, hide: true }));
      e.push(T(lx, ly, lw, lh, [{ text: w + '  ', size: Z(th, 15, 19), color: th.ink, font: 'kai', bold: th.kid }, { text: I.py, size: Z(th, 10, 13), color: th.at, font: 'py' }], { align: 'center', valign: 'middle', hide: true }));
    });
    revealHint(e, th);
    return { kind: 'game', els: e, notes: '看图说词：请学生看图说出词语。\n答案：' + words.map(function (w, k) { return (k + 1) + '. ' + w; }).join('  ') };
  }
  function exFor(w, last) { var a = exOf(w); return a.length ? a[last ? a.length - 1 : 0] : null; }
  function clozeGame(words, th, part, parts) {
    var items = words.map(function (w) { return { w: w, ex: exFor(w) }; }).filter(function (x) { return x.ex; });
    if (!items.length) return null;
    var e = []; gameHead(e, th, '游戏 · 选词填空', 'FILL IN THE BLANKS', part, parts);
    card(e, th, 0.5, 1.25, 9, 3.9, {});
    var x = 0.75;
    shuffle(items.map(function (it) { return it.w; })).forEach(function (w) { x = pill(e, x, 1.42, w, { fill: th.kid ? (th.key === 'bubble' ? th.pinkSoft : TILES[1]) : th.soft, line: th.key === 'board' ? LINE : null, color: th.ink, size: Z(th, 13, 17), h: Z(th, 0.38, 0.46), font: 'kai' }) + 0.14; });
    var rh = Math.min(0.66, 3.0 / items.length);
    items.forEach(function (it, k) {
      var y = 2.0 + k * rh;
      e.push(R(0.75, y + rh / 2 - 0.16, 0.32, 0.32, { fill: th.accent, ellipse: true }));
      e.push(T(0.75, y + rh / 2 - 0.16, 0.32, 0.32, String(k + 1), { size: 10, bold: true, color: th.onA, align: 'center', valign: 'middle', font: 'py' }));
      var q = it.ex.zh.split(' ').map(function (t) { return t === it.w ? '＿＿＿' : t; }).join('');
      e.push(T(1.2, y, 4.9, rh, q, { size: Z(th, 16, 20), color: th.ink, valign: 'middle' }));
      e.push(T(6.15, y, 2.2, rh, it.ex.en, { size: Z(th, 9, 11), color: th.ink2, italic: true, font: 'py', valign: 'middle' }));
      pill(e, 9.25, y + rh / 2 - Z(th, 0.17, 0.2), it.w, { right: true, fill: th.kid ? th.tag : th.accent, color: th.kid ? th.tagInk : th.onA, line: th.key === 'board' ? LINE : null, size: Z(th, 12, 16), h: Z(th, 0.34, 0.4), font: 'kai', hide: true });
    });
    revealHint(e, th);
    return { kind: 'game', els: e, notes: items.map(function (it, k) { return (k + 1) + '. ' + it.ex.zh.replace(/ /g, '') + '  ' + it.ex.py; }).join('\n') };
  }
  function transGame(words, th, part, parts) {
    var items = words.map(function (w) { return { w: w, ex: exFor(w, true) }; }).filter(function (x) { return x.ex; });
    if (!items.length) return null;
    var e = []; gameHead(e, th, '游戏 · 翻译挑战', 'SAY IT IN CHINESE', part, parts);
    card(e, th, 0.5, 1.25, 9, 3.9, {});
    var rh = Math.min(0.72, 3.6 / items.length);
    items.forEach(function (it, k) {
      var y = 1.42 + k * rh;
      if (k) e.push(R(0.75, y - 0.02, 8.5, 0.012, { fill: th.outline }));
      e.push(R(0.75, y + rh / 2 - 0.16, 0.32, 0.32, { fill: th.accent, ellipse: true }));
      e.push(T(0.75, y + rh / 2 - 0.16, 0.32, 0.32, String(k + 1), { size: 10, bold: true, color: th.onA, align: 'center', valign: 'middle', font: 'py' }));
      e.push(T(1.2, y, 3.7, rh, it.ex.en, { size: Z(th, 13, 15), color: th.ink, font: 'py', valign: 'middle' }));
      e.push(T(5.0, y + 0.02, 4.25, rh * 0.58, tokensRuns(it.ex.zh, it.w, Z(th, 15, 18), th), { valign: 'middle', hide: true }));
      e.push(T(5.0, y + rh * 0.58, 4.25, rh * 0.38, it.ex.py, { size: Z(th, 9, 11), color: th.ink2, font: 'py', valign: 'middle', hide: true }));
    });
    revealHint(e, th);
    return { kind: 'game', els: e, notes: items.map(function (it, k) { return (k + 1) + '. ' + it.ex.en + ' → ' + it.ex.zh.replace(/ /g, ''); }).join('\n') };
  }
  function reviewSlide(words, th, off) {
    var els = [];
    tagEl(els, th, '游戏 · 读一读' + (cart.length > 20 ? '（' + (off + 1) + '–' + (off + words.length) + '）' : ''));
    els.push(caps(5.0, 0.64, 4.5, 0.3, 'READ ALOUD', th, { align: 'right', ls: 2 }));
    /* 词少时卡片放大、整体居中 */
    var n = words.length, cols = n <= 4 ? Math.max(n, 1) : n <= 6 ? 3 : n <= 8 ? 4 : 5, gx = 0.2, gy = 0.16, cw = Math.min(2.6, (9 - (cols - 1) * gx) / cols), rows = Math.ceil(n / cols), ch = Math.min(n <= 8 ? 1.6 : 0.9, (3.85 - (rows - 1) * gy) / Math.max(rows, 1));
    var gxw = cols * cw + (cols - 1) * gx, gyh = rows * ch + (rows - 1) * gy, ox = 0.5 + (9 - gxw) / 2, oy = 1.28 + (3.85 - gyh) / 2, big = ch >= 1.2;
    words.forEach(function (w, k) {
      var x = ox + (k % cols) * (cw + gx), y = oy + Math.floor(k / cols) * (ch + gy);
      if (th.key === 'farm' || th.key === 'diner') els.push(R(x, y, cw, ch, { fill: th.card, line: th.key === 'farm' ? th.frame : th.grid, lw: 1.5, r: 0.1 }));
      else card(els, th, x, y, cw, ch, { fill: k % 2 && th.key === 'panel' ? th.a2soft : null });
      els.push(T(x, y + 0.04, cw, ch * 0.6, w, { size: (w.length > 2 ? Z(th, 21, 24) : Z(th, 26, 30)) * (big ? 1.5 : 1), color: th.ink, font: 'kai', bold: th.kid, align: 'center', valign: 'middle' }));
      els.push(T(x, y + ch * 0.6, cw, ch * 0.36, LIST[IDX[w]][1], { size: Z(th, 11, 14) * (big ? 1.3 : 1), color: th.at, font: 'py', align: 'center', valign: 'middle', hide: true }));
    });
    revealHint(els, th);
    return { kind: 'review', els: els, notes: '请学生读出每个词（先不看拼音），再说一个用这个词的句子。' };
  }
  /* 情境对话页：气泡宽度按内容算，汉字 + 拼音都放在气泡里；超过 5 句分成两页 */
  function dialogSlides(dl, th) {
    var lines = (dl.lines || []).filter(function (l) { return l && l.zh; }).slice(0, 10), first = (lines[0] || {}).who;
    if (!lines.length) return [];
    /* 每页最多 4 句，句数平均分 */
    var np = Math.ceil(lines.length / 4), per = Math.ceil(lines.length / np), pages = [];
    for (var pi0 = 0; pi0 < lines.length; pi0 += per) pages.push(lines.slice(pi0, pi0 + per));
    var zs = Z(th, 21, 23), ps = Z(th, 12, 13), bh = 0.88, av = 0.68, sb = 0.46;
    return pages.map(function (pg, pi) {
      var els = [], tx = tagEl(els, th, '情境对话 · Dialogue'), off = pi ? pages[0].length : 0;
      var head = (dl.title || '') + (pages.length > 1 ? '  ' + (pi + 1) + '/' + pages.length : '');
      if (head) els.push(T(tx + 0.22, dl.scene ? 0.46 : 0.58, 9.45 - tx - 0.22, 0.36, head, { size: 17, color: th.ink, valign: 'middle', bold: true }));
      if (dl.scene) els.push(T(tx + 0.22, 0.84, 9.45 - tx - 0.22, 0.26, '场景：' + dl.scene, { size: Z(th, 10.5, 11.5), color: th.ink2, valign: 'middle' }));
      var top = 1.3, step = Math.min(1.0, (5.28 - top) / Math.max(pg.length, 3));
      pg.forEach(function (l, k) {
        var A = first ? l.who === first : (k + off) % 2 === 0, y = top + k * step + (step - bh) / 2;
        var tw = Math.max(textW(l.zh, zs), textW(l.py || '', ps) * 1.08), w = Math.max(2.6, Math.min(7.0, tw + 0.32 + sb + 0.3));
        var x = A ? 1.45 : 8.55 - w, ax = A ? 0.55 : 8.77, col = A ? th.accent : th.a2;
        var who = String(l.who || (A ? 'A' : 'B')).slice(0, 2);
        els.push(R(ax, y + (bh - av) / 2, av, av, { fill: col, ellipse: true }));
        els.push(T(ax, y + (bh - av) / 2, av, av, who, { size: who.length > 1 ? 12 : 17, bold: true, color: A ? th.onA : onColor(th.a2), align: 'center', valign: 'middle' }));
        els.push(R(x, y, w, bh, { fill: th.kid ? (A ? '#ffffff' : (th.key === 'bubble' ? th.pinkSoft : th.soft)) : A ? th.card : th.soft, line: th.kid ? (th.key === 'board' ? LINE : col) : th.outline, lw: th.kid ? 1.5 : 1, r: th.kid ? 0.32 : 0.14 }));
        els.push(T(x + 0.26, y + 0.08, w - sb - 0.5, 0.46, l.zh, { size: zs, color: th.ink, valign: 'middle' }));
        if (l.py) els.push(T(x + 0.26, y + 0.54, w - sb - 0.5, 0.26, l.py, { size: ps, color: th.ink2, font: 'py', valign: 'middle' }));
        els.push(say(x + w - sb - 0.16, y + (bh - sb) / 2, sb, l.zh, col));
      });
      return { kind: 'dialog', els: els, notes: (pi ? '' : (dl.scene ? '场景：' + dl.scene + '\n' : '')) + pg.map(function (l) { return (l.who || '') + '：' + l.zh + '  ' + (l.py || ''); }).join('\n') };
    });
  }
  /* 阅读短文页：短文（生词高亮，点击出拼音）+ 理解题（点击出答案） */
  function hlRuns(text, words, size, th) {
    var ws = words.slice().sort(function (a, b) { return b.length - a.length; }), out = [], i = 0, plain = '';
    while (i < text.length) {
      var hit = null; for (var k = 0; k < ws.length; k++) if (ws[k] && text.substr(i, ws[k].length) === ws[k]) { hit = ws[k]; break; }
      if (hit) { if (plain) out.push({ text: plain, size: size, color: th.ink }); plain = ''; out.push({ text: hit, size: size, color: th.at, bold: true, u: true }); i += hit.length; }
      else plain += text[i++];
    }
    if (plain) out.push({ text: plain, size: size, color: th.ink });
    return out;
  }
  function readingSlides(rd, th) {
    var psg = String(rd.passage || '').replace(/\s+/g, ''), out = [];
    var e = [], tx = tagEl(e, th, '阅读短文 · Reading');
    if (rd.title) e.push(T(tx + 0.2, 0.55, 5, 0.48, rd.title, { size: 18, color: th.ink, valign: 'middle', bold: true }));
    card(e, th, 0.5, 1.2, 9, 3.95, {});
    var sz = Z(th, 28, 32); while (sz > 14 && nLines(psg, sz, 8.1) * sz * 1.75 / 72 > 2.4) sz -= 1;
    e.push(T(0.85, 1.35, 8.1, 2.5, hlRuns(psg, cart, sz, th), { valign: 'middle', lh: 1.7 }));
    var pz = 12; while (pz > 8 && nLines(rd.py || '', pz, 8.1, true) * pz * 1.3 / 72 > 1.0) pz -= 0.5;
    if (rd.py) e.push(T(0.85, 3.9, 8.1, 1.1, rd.py, { size: pz, color: th.ink2, font: 'py', valign: 'top', hide: true, lh: 1.3 }));
    e.push(say(9.0, 1.35, 0.4, psg, th.accent));
    e.push(Object.assign(caps(5.2, 5.24, 4.3, 0.24, '点击显示拼音  ·  CLICK FOR PINYIN  ▶', th, { align: 'right', size: 7 }), { onlyQ: true }));
    out.push({ kind: 'game', els: e, notes: '阅读短文：先让学生默读，再点读。\n' + psg + '\n' + (rd.py || '') + '\n' + (rd.en || '') });
    var qs = (rd.qs || []).filter(function (q) { return q && q.q && q.options && q.options.length; }).slice(0, 3);
    if (!qs.length) return out;
    var f = [], fx = tagEl(f, th, '阅读理解 · Questions');
    card(f, th, 0.5, 1.2, 9, 3.95, {});
    var rh = 3.6 / qs.length;
    qs.forEach(function (q, k) {
      var y = 1.38 + k * rh;
      f.push(R(0.75, y + 0.06, 0.34, 0.34, { fill: th.accent, ellipse: true }));
      f.push(T(0.75, y + 0.06, 0.34, 0.34, String(k + 1), { size: 11, bold: true, color: th.onA, align: 'center', valign: 'middle', font: 'py' }));
      f.push(T(1.25, y, 8.0, 0.46, q.q, { size: Z(th, 16, 19), color: th.ink, valign: 'middle', bold: th.kid }));
      var x = 1.25, ans = String(q.answer);
      q.options.slice(0, 4).forEach(function (o, j) {
        var lab = 'ABCD'[j] + '. ' + o, ok = String(o) === ans;
        var nx = pill(f, x, y + 0.52, lab, { fill: th.kid ? '#ffffff' : th.soft, line: th.kid ? (th.key === 'board' ? LINE : th.accent) : null, lw: 1.2, color: th.ink, size: Z(th, 13, 15), h: Z(th, 0.36, 0.42) });
        if (ok) f.push(Object.assign(R(x - 0.05, y + 0.47, nx - x + 0.1, Z(th, 0.46, 0.52), { line: th.at, lw: 3, r: 0.24 }), { hide: true }));
        x = nx + 0.2;
      });
    });
    revealHint(f, th);
    out.push({ kind: 'game', els: f, notes: qs.map(function (q, k) { return (k + 1) + '. ' + q.q + '  答案：' + q.answer; }).join('\n') });
    return out;
  }
  /* 近义词辨析页：用法对比 + 例句（可朗读）+ 易错句（点击出正确说法） */
  function synGroupsFor(words) {
    var G = window.H1_SYN || [], out = [];
    words.forEach(function (w) { ((WORDS[w] || {}).syn || []).forEach(function (s) { G.forEach(function (g) { if (g.ws.indexOf(w) >= 0 && g.ws.indexOf(s.w) >= 0 && out.indexOf(g) < 0) out.push(g); }); }); });
    return out;
  }
  function synSlide(g, th) {
    var e = [], names = g.rows.map(function (r) { return r.w; }), nm = names.join('  ·  ');
    var tx = tagEl(e, th, '近义词辨析');
    e.push(T(tx + 0.2, 0.5, 9.5 - tx - 0.2, 0.52, nm, { size: nm.length > 16 ? 14 : 20, bold: true, color: th.ink, font: 'kai', valign: 'middle', align: 'right' }));
    card(e, th, 0.5, 1.2, 9, 2.78, { notape: true });
    e.push(T(0.75, 1.27, 8.5, 0.38, g.en, { size: g.en.length > 110 ? 9 : Z(th, 10.5, 12), italic: true, color: th.ink2, font: 'py', valign: 'middle' }));
    var n = g.rows.length, few = n <= 2, rh = Math.min(few ? 1.0 : 0.62, 2.22 / n);
    g.rows.forEach(function (r, k) {
      var y = 1.7 + k * rh, big = rh >= 0.5;
      if (k) e.push(R(0.75, y, 8.5, 0.012, { fill: th.outline }));
      e.push(T(0.75, y, 1.55, rh, r.w, { size: r.w.length > 4 ? 12 : few ? 26 : 18, color: th.at, font: 'kai', bold: true, valign: 'middle' }));
      e.push(T(2.35, y, 2.35, rh, r.use, { size: few ? Z(th, 11.5, 13.5) : Z(th, 9.5, 11), color: th.ink2, valign: 'middle' }));
      var runs = r.ex.split(' ').map(function (t) { var hit = g.ws.indexOf(t) >= 0; return { text: t, color: hit ? th.at : th.ink, bold: hit }; });
      e.push(T(4.8, y + 0.02, 3.95, big ? rh * 0.6 : rh, runs, { size: few ? 19 : big ? 14 : 12.5, valign: 'middle' }));
      if (big) e.push(T(4.8, y + rh * 0.58, 3.95, rh * 0.38, r.py, { size: few ? Z(th, 10.5, 12) : Z(th, 8, 9.5), color: th.ink2, font: 'py', valign: 'middle' }));
      e.push(say(8.88, y + rh / 2 - 0.17, 0.34, r.ex, th.accent));
    });
    var E = g.errs.slice(0, 2);
    if (E.length) {
      card(e, th, 0.5, 4.1, 9, 1.08, { notape: true });
      var eh = 1.0 / E.length, fs = E.length > 1 ? Z(th, 12, 14) : Z(th, 14, 16);
      E.forEach(function (x, k) {
        var y = 4.14 + k * eh;
        e.push(T(0.75, y, 4.2, eh, [{ text: '✗  ', color: th.red, bold: true }, { text: x.x, color: th.ink }], { size: fs, valign: 'middle' }));
        e.push(T(5.05, y, 4.25, eh, [{ text: '✓  ', color: '#2f7d5b', bold: true }, { text: x.v, color: th.ink }], { size: fs, valign: 'middle', hide: true }));
      });
    }
    revealHint(e, th);
    var NL = String.fromCharCode(10);
    return { kind: 'syn', els: e, notes: g.key + NL + NL + g.rows.map(function (r) { return r.w + '：' + r.use + '  例：' + r.ex.replace(/ /g, '') + '  ' + r.py; }).join(NL) + (g.errs.length ? NL + NL + '易错：' + NL + g.errs.map(function (x) { return '✗ ' + x.x + '  →  ✓ ' + x.v + '（' + x.why + '）'; }).join(NL) : '') + (g.tip ? NL + NL + '课堂：' + g.tip : '') };
  }
  /* --- 互动游戏：网页游戏（games.html）的链接。网页放映用相对地址；PPT 里用公开网址（本地预览时退回到 GitHub Pages） --- */
  var PAGES = 'https://callmenanh-26.github.io/hskjiaoxuejiaocai/';
  function gameUrl(g, rel) {
    var q = 'games.html?' + (g ? 'g=' + g + '&' : '') + 'w=' + encodeURIComponent(cart.join(',')) + '&t=2';
    if (rel) return q;
    var here = location.href.split('#')[0].split('?')[0].replace(/[^\/]*$/, '');
    return (/^https?:/.test(here) && !/localhost|127\.0\.0\.1/.test(location.hostname) ? here : PAGES) + q;
  }
  var GAME_CARDS = [['flash', '🃏', '闪卡', '看图、看字、听音'], ['quest', '🗺️', '闯关寻宝', '答对开宝箱，解锁下一关'], ['tug', '🪢', '拔河大赛', '两队同屏抢答，限时'], ['memory', '🎴', '翻牌配对', '汉字配图片'], ['mole', '🐭', '听音打地鼠', '听音找词，30 秒']];
  function gamesSlide(th) {
    var e = []; tagEl(e, th, '游戏时间 · Game time');
    e.push(caps(5.0, 0.64, 4.5, 0.3, 'CLICK A GAME TO OPEN', th, { align: 'right', ls: 2 }));
    var cw = 2.8, ch = 1.78, gx = 0.3, fills = th.key === 'bubble' ? [th.blueSoft, th.pinkSoft] : th.kid ? TILES : [th.soft, th.a2soft];
    GAME_CARDS.forEach(function (g, k) {
      var row = k < 3 ? 0 : 1, n = row ? 2 : 3, col = row ? k - 3 : k, x = 0.5 + (9 - (n * cw + (n - 1) * gx)) / 2 + col * (cw + gx), y = 1.3 + row * (ch + 0.22);
      card(e, th, x, y, cw, ch, {});
      e.push(R(x + 0.18, y + 0.2, 0.95, 0.95, { fill: fills[k % fills.length], line: th.key === 'board' ? LINE : null, lw: 1.2, r: 0.24 }));
      e.push(T(x + 0.18, y + 0.2, 0.95, 0.95, g[1], { size: 34, font: 'emo', align: 'center', valign: 'middle', lh: 1 }));
      e.push(T(x + 1.25, y + 0.22, cw - 1.35, 0.5, g[2], { size: g[2].length > 4 ? Z(th, 15, 16) : Z(th, 18, 21), bold: true, font: 'kai', color: th.ink, valign: 'middle' }));
      e.push(T(x + 1.25, y + 0.7, cw - 1.35, 0.5, g[3], { size: Z(th, 10.5, 12), color: th.ink2, valign: 'top', lh: 1.25 }));
      pill(e, x + 0.18, y + ch - 0.46, '▶ 点击打开游戏', { fill: th.kid ? th.tag : th.accent, color: th.kid ? th.tagInk : th.onA, line: th.key === 'board' ? LINE : null, size: Z(th, 10, 11.5), h: 0.32 });
      e.push({ t: 'link', x: x, y: y, w: cw, h: ch, url: gameUrl(g[0]), href: gameUrl(g[0], true), tip: g[2] });
    });
    e.push(T(0.5, 5.0, 9, 0.22, '所有游戏：' + gameUrl('').split('?')[0] + '（链接里已带上本课的 ' + cart.length + ' 个词）', { size: 8, color: th.ink2, font: 'py', align: 'center', valign: 'middle' }));
    return { kind: 'games', els: e, notes: '点击卡片在浏览器里打开游戏（需要联网）。\n闪卡：热身 / 复习；闯关寻宝：分队答题开宝箱；拔河大赛：两队同屏答题（题目从易到难、两边难度一样、每题和全场限时）；翻牌配对：汉字配图片；听音打地鼠：听力。\n游戏首页：' + gameUrl('') };
  }
  /* 闪卡（PPT 里直接用）：先看图（没有图就看英文意思），点击 / 下一页出汉字、拼音 */
  function flashSlide(I, k, n, th) {
    var e = []; tagEl(e, th, '闪卡 · Flashcard ' + (k + 1) + '/' + n);
    e.push(caps(5.0, 0.64, 4.5, 0.3, 'WHAT IS IT?', th, { align: 'right', ls: 2 }));
    var x = 0.75, y = 1.35, w = 4.9, h = 3.68;
    if (I.img) { e.push(R(x - 0.1, y - 0.1, w + 0.2, h + 0.2, { fill: '#ffffff', line: th.kid ? (th.key === 'board' ? LINE : th.accent) : th.frame, lw: 2, r: 0.2, shadow: true })); e.push({ t: 'img', x: x, y: y, w: w, h: h, src: I.img.src }); }
    else { card(e, th, x - 0.1, y - 0.1, w + 0.2, h + 0.2, {}); e.push(T(x, y, w, h, I.en, { size: 30, color: th.ink, font: 'py', align: 'center', valign: 'middle', italic: true })); }
    card(e, th, 6.0, 1.25, 3.5, 3.88, {});
    e.push(Object.assign(T(6.0, 1.25, 3.5, 3.88, '？', { size: 110, bold: true, color: th.key === 'bubble' ? '#dd7896' : th.at, font: 'kai', align: 'center', valign: 'middle' }), { onlyQ: true }));
    e.push(T(6.0, 1.45, 3.5, 1.9, I.w, { size: hzSize(I.w, 96), bold: true, color: th.ink, font: 'kai', align: 'center', valign: 'middle', hide: true, lh: 1 }));
    e.push(T(6.0, 3.35, 3.5, 0.6, I.py, { size: 28, bold: true, color: th.at, font: 'py', align: 'center', valign: 'middle', hide: true }));
    e.push(T(6.1, 3.95, 3.3, 0.5, I.en, { size: 12, color: th.ink2, font: 'py', italic: true, align: 'center', valign: 'middle', hide: true }));
    e.push(Object.assign(say(7.53, 4.5, 0.44, I.w, th.accent), { hide: true }));
    revealHint(e, th);
    return { kind: 'flash', els: e, notes: '闪卡：先让学生看图说出词语，再点击出答案。\n' + I.w + '  ' + I.py + '  ' + I.en };
  }
  function buildSlides(th, ai) {
    ai = ai || {}; var S = [], P = deck.parts, L = LAY[th.key] || LAY.ink, dlg = ai.dialog;
    if (P.cover) S.push(L.cover(th));
    if (P.warm) { var wm = warmSlide(th); if (wm) S.push(fitArea(wm, th)); }
    cart.forEach(function (w, i) {
      var I = info(w);
      if (P.word) S.push(L.word(I, i, th));
      if (P.use) { var u = L.use(I, th); if (u) S.push(u); }
    });
    if (P.flash) cart.forEach(function (w, k) { S.push(fitArea(flashSlide(info(w), k, cart.length, th), th)); });
    if (P.syn) synGroupsFor(cart).slice(0, 10).forEach(function (g) { S.push(fitArea(synSlide(g, th), th)); });
    if (P.dialog && dlg) dialogSlides(dlg, th).forEach(function (sl) { S.push(fitArea(sl, th)); });
    if (P.reading && ai.reading) readingSlides(ai.reading, th).forEach(function (sl) { S.push(fitArea(sl, th)); });
    var add = function (list, n, fn) { var c = chunks(list, n); c.forEach(function (ws, k) { var g = fn(ws, th, k + 1, c.length); if (g) S.push(fitArea(g, th)); }); };
    if (P.gPic) add(cart.filter(function (w) { return WORDS[w] && WORDS[w].img; }), 6, picGame);
    if (P.gCloze) add(cart.filter(function (w) { return exFor(w); }), 5, clozeGame);
    if (P.gTrans) add(cart.filter(function (w) { return exFor(w); }), 5, transGame);
    if (P.review) for (var k = 0; k < cart.length; k += 20) S.push(fitArea(reviewSlide(cart.slice(k, k + 20), th, k), th));
    if (P.games) S.push(fitArea(gamesSlide(th), th));
    return S;
  }

  /* --- HTML 渲染（缩略图 + 放映共用；字号用 cqw 与 PPT 的 pt 对应） --- */
  var pc = function (v, t) { return (v / t * 100).toFixed(3) + '%'; };
  var cq = function (pt) { return (pt * 10 / 72).toFixed(3) + 'cqw'; };
  function gridSvg(c) { return "url('data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none"><g stroke="' + c + '" stroke-width="0.6" stroke-dasharray="2.5 2.5" fill="none"><path d="M0 0L100 100M100 0L0 100M50 0V100M0 50H100"/></g></svg>') + "')"; }
  function slideHTML(s, th, cls) {
    return '<div class="sl ' + bgClass(th) + ' ' + (cls || '') + '">' + s.els.map(function (e) {
      var h = elHTML(e); return e.hide ? h.replace('class="se', 'class="hid se') : e.onlyQ ? h.replace('class="se', 'class="onlyq se') : h;
    }).join('') + '</div>';
    function elHTML(e) {
      var pos = 'left:' + pc(e.x, 10) + ';top:' + pc(e.y, 5.625) + ';width:' + pc(e.w, 10) + ';height:' + pc(e.h, 5.625) + ';' + (e.rot ? 'transform:rotate(' + e.rot + 'deg);' : '') + (e.alpha != null ? 'opacity:' + e.alpha + ';' : '');
      if (e.t === 'rect') return '<div class="se" style="' + pos + 'background:' + (e.fill || 'transparent') + ';' + (e.line ? 'border:' + cq(e.lw || 1) + ' ' + (e.dash ? 'dashed' : 'solid') + ' ' + e.line + ';' : '') + (e.shadow ? 'box-shadow:0 .5cqw 1.4cqw -.5cqw rgba(60,40,20,.35);' : '') + 'border-radius:' + (e.ellipse ? '50%' : ((e.r || 0) * 10).toFixed(3) + 'cqw') + '"></div>';
      if (e.t === 'text') {
        var inner = e.runs.map(function (r) {
          var st = (r.size ? 'font-size:' + cq(r.size) + ';' : '') + (r.color ? 'color:' + r.color + ';' : '') + (r.bold ? 'font-weight:700;' : '') + (r.font ? 'font-family:' + FONT[r.font][0] + ';' : '') + (r.u ? 'text-decoration:underline;text-underline-offset:.22em;text-decoration-thickness:.07em;' : '');
          return '<span style="' + st + '">' + esc(r.text) + '</span>' + (r.br ? '<br>' + (e.gap ? '<span class="gap" style="height:' + cq(e.gap) + '"></span>' : '') : '');
        }).join('');
        var just = { top: 'flex-start', bottom: 'flex-end' }[e.valign] || 'center';
        return '<div class="se st' + (e.vert ? ' vt' : '') + '" style="' + pos + (e.vert ? 'align-items:center;justify-content:' + just : 'justify-content:' + just) + ';text-align:' + (e.align || 'left') + ';font-size:' + cq(e.size || 14) + ';color:' + (e.color || th.ink) + ';font-family:' + FONT[e.font || 'zh'][0] + ';' + (e.bold ? 'font-weight:700;' : '') + (e.italic ? 'font-style:italic;' : '') + (e.ls ? 'letter-spacing:' + cq(e.ls) + ';' : '') + 'line-height:' + (e.lh || 1.2) + '"><div>' + inner + '</div></div>';
      }
      if (e.t === 'img' && e.sticker) return '<div class="se sd" style="' + pos + '"><img src="' + esc(e.src) + '" alt=""></div>';
      if (e.t === 'img') return e.deco ? '<div class="se sd" style="' + pos + '"><img src="' + e.url + '" alt=""></div>' : '<div class="se si" style="' + pos + '"><img src="' + esc(e.src) + '" alt="" loading="lazy"></div>';
      if (e.t === 'stroke') return '<div class="se sw" data-ch="' + esc(e.ch) + '" style="' + pos + 'background-color:' + (e.bg || th.card) + ';background-image:' + gridSvg(th.grid) + ';color:' + th.ink + ';font-size:' + cq(e.w * 72 * 0.8) + '"><span>' + esc(e.ch) + '</span></div>';
      if (e.t === 'link') return '<a class="se slink" style="' + pos + '" href="' + esc(e.href || e.url) + '" target="_blank" rel="noopener" title="' + esc(e.tip || '') + '"></a>';
      if (e.t === 'say') return '<span class="se say" role="button" data-say="' + esc(e.text.replace(/ /g, '')) + '" style="' + pos + 'background:' + (e.fill || th.accent) + ';color:' + onColor(e.fill || th.accent) + '" title="朗读">' + ICON_PLAY + '</span>';
      return '';
    }
  }

  /* --- 课件设置面板 --- */
  function renderDeckOpts() {
    var th = themeNow();
    var sample = cart[0] || current || LIST[0][0], saved = cart; if (!cart.length) cart = [sample];
    $('tpls').innerHTML = Object.keys(STYLES).map(function (k) {
      var t = themeNow(k, k === deck.tpl ? deck.accent : '');
      return '<button class="tpl' + (k === deck.tpl ? ' on' : '') + '" data-tpl="' + k + '">' + slideHTML((LAY[k] || LAY.ink).word(info(sample), 0, t), t, 'mini') + '<b>' + L(STYLES[k].name) + '</b><small>' + L(STYLES[k].sub) + '</small></button>';
    }).join('');
    cart = saved;
    $('swatches').innerHTML = SWATCHES.map(function (c) { return '<button class="sw-c' + (c === th.accent ? ' on' : '') + '" data-color="' + c + '" style="background:' + c + '" title="' + c + '"></button>'; }).join('') +
      '<label class="sw-pick" title="' + L('自选颜色') + '"><input type="color" id="deckColor" value="' + th.accent + '"></label><button class="btn ghost sm" data-color="">' + L('默认') + '</button>' +
      '<div class="palette">' + ['bg', 'tile', 'card', 'frame', 'accent', 'a2', 'ink'].map(function (k) { return '<i style="background:' + th[k] + '"></i>'; }).join('') + '<span>' + L('背景、卡片、图片框都按主色自动配色') + '</span></div>';
    $('deckTitle').value = deck.title;
    var P = [['cover', '封面'], ['warm', '课堂导入（引入活动）'], ['word', '词卡（字、拼音、意思、图片）'], ['stroke', '词卡上的笔顺动画'], ['use', '搭配 · 例句'], ['syn', '近义词辨析（含易错句）'], ['dialog', '情境对话（AI 生成）'], ['reading', '阅读短文 + 理解题（AI 生成）'], ['flash', '闪卡（PPT 内：看图 → 点击出答案）'], ['gPic', '游戏：看图说词'], ['gCloze', '游戏：选词填空'], ['gTrans', '游戏：翻译挑战'], ['review', '游戏：读一读'], ['games', '游戏时间（链接到网页游戏：闯关寻宝、拔河、配对、打地鼠…）']];
    $('deckParts').innerHTML = P.map(function (p) { return '<label><input type="checkbox" data-part="' + p[0] + '"' + (deck.parts[p[0]] ? ' checked' : '') + '> ' + L(p[1]) + '</label>'; }).join('');
    $('deckHint').innerHTML = '<span class="ver">' + L('版本 {v} · 朗读音频 {n} 条', { v: '2026-12-06', n: Object.keys(window.H1_AUDIO || {}).length }) + (location.protocol === 'file:' ? L(' · 本地文件模式（PPT 无法放入音频）') : '') + '</span>' + L('<b>网页放映</b>：笔顺实时演示，点 🔊 朗读。<br><b>PPTX</b>：笔顺是 GIF 动图（放映时会动）；词和例句旁的 🔊 已嵌入朗读音频（神经网络语音），放映时点击播放（AI 写的对话和短文：用硅基流动的 key 时也有语音）。') + (location.protocol === 'file:' ? L('<br><b>注意</b>：直接打开本地文件时，PPT 里放不进图片和音频；请用网站（GitHub Pages）或本地服务器打开。') : '');
    renderThumbs();
  }
  function renderThumbs() {
    if (!cart.length) { $('thumbs').innerHTML = ''; $('deckCount').textContent = L('词汇篮是空的'); return; }
    var th = themeNow(), slides = buildSlides(th, aiNow());
    $('deckCount').innerHTML = L('共 {n} 页', { n: slides.length }) + aiStatusHTML();
    autoAi();
    $('thumbs').innerHTML = slides.map(function (s, i) { return '<button class="thumb" data-i="' + i + '">' + slideHTML(s, th, 'mini') + '<span>' + (i + 1) + '</span></button>'; }).join('');
  }
  studio.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'deckTitle') { deck.title = t.value.trim(); saveDeck(); clearTimeout(renderThumbs.t); renderThumbs.t = setTimeout(renderThumbs, 250); }
    if (t.id === 'deckColor') { deck.accent = t.value; saveDeck(); clearTimeout(renderThumbs.c); renderThumbs.c = setTimeout(renderDeckOpts, 150); }
    if (t.id === 'exNote') { exCfg.note = t.value; saveEx(); }
  });
  studio.addEventListener('change', function (e) {
    var t = e.target;
    if (t.dataset.part) {
      deck.parts[t.dataset.part] = t.checked; saveDeck();
      if ((t.dataset.part === 'dialog' || t.dataset.part === 'reading') && t.checked && !aiKey()) { toast(L('这一项需要 AI：请先在「AI 设置」里粘贴 API key。')); openAi(); }
      renderThumbs();
    }
    if (t.dataset.extype) { exCfg.on[t.dataset.extype] = t.checked; saveEx(); }
    if (t.dataset.excount) { exCfg.n[t.dataset.excount] = Math.max(1, Math.min(20, +t.value || 1)); saveEx(); }
    if (t.id === 'exDir') { exCfg.dir = t.value; saveEx(); }
    if (t.id === 'exAns') $('exOut').classList.toggle('show-ans', t.checked);
  });

  /* --- AI 生成的页面：情境对话、阅读短文（勾选后自动生成，缩略图里马上能看到） --- */
  var AI_PART = {
    dialog: { label: '情境对话', tokens: 1400, ok: function (o) { return o.lines && o.lines.length >= 3; }, text: function (o) { return [o.title, o.scene].concat(o.lines.map(function (l) { return l.zh; })).join(''); },
      user: function (ws) { return [
        'Task: dialog',
        'Target words: ' + ws.slice(0, 10).join('、'),
        'Topic hint: ' + (deck.title || '(none — choose an everyday situation that fits the target words)'),
        '',
        'Write a short, NATURAL conversation that real Chinese speakers would actually have, using only HSK1 words.',
        'Work in this order:',
        '1. PLAN first. Look at the target words and pick ONE ordinary real-life situation where 3 to 5 of them would naturally come up together (e.g. ordering food, a phone call to make plans, meeting a friend\'s family, buying fruit, asking where someone is). Put it in "plan": {"situation": who / where / why, "goal": the ONE thing the two people want to get done (one goal only — never "X and Y"), "words": the 3–5 target words that belong to that goal}. The other target words are simply NOT used — 3 well-used words are better than 6 forced ones.',
        '2. Write "scene" as one short Chinese sentence describing that situation.',
        '3. Write the lines. The whole talk stays on that ONE situation and goal from the first line to the last. Each line must be a direct, sensible reply to the line before it, the way a real person would answer. No new topic may appear in the middle, and no small talk added just to use a leftover word. The last lines finish the goal (they decide, agree, buy, thank, say goodbye), so the talk feels complete.',
        'Rules for natural talk:',
        '- Only ask what a real person in that situation would really ask. Never add time words (明年, 去年, 星期一…), places or people just to use a word; never write a question nobody would ask, like 你明年还喜欢吃苹果吗？ or a line like 明年会好一些 dropped into an unrelated chat.',
        '- Never jump to an unrelated question (e.g. talking about food and suddenly asking 小猫在哪儿？). If a target word does not fit the situation, leave it out.',
        '- Use everyday spoken patterns: 你好 / 你…吗？/ …呢？/ …吧！/ 好！/ 太好了！/ 谢谢！/ 不客气 / 再见. Start naturally and end naturally (agree, thank, say goodbye).',
        '- No textbook drill style (no "这是… 那是…" chains, no repeating one pattern, no two lines that say the same thing).',
        '- Common words that are NOT HSK1 and must not appear: 饿, 快, 慢, 走, 走路, 一起, 因为, 所以, 但是, 就, 开心, 累, 周末, 等. Check every word against the list before writing.',
        '- 6 to 8 lines, each 3 to 14 characters, two speakers taking turns (names like 小月, 小白, 妈妈, 爸爸, 老师, 同学, 服务员).',
        '',
        'Example of the style wanted (do not copy it):',
        '{"type":"dialog","plan":{"situation":"星期六晚上，小白打电话给小月","goal":"约明天去看电影","words":["明天","电影","下午","点"]},"title":"星期天做什么","scene":"星期六晚上，小白给小月打电话。","lines":[{"who":"小白","zh":"小月，你明天有时间吗？","py":"Xiǎoyuè, nǐ míngtiān yǒu shíjiān ma?"},{"who":"小月","zh":"有。你想做什么？","py":"Yǒu. Nǐ xiǎng zuò shénme?"},{"who":"小白","zh":"我们去看电影吧！","py":"Wǒmen qù kàn diànyǐng ba!"},{"who":"小月","zh":"太好了！几点去？","py":"Tài hǎo le! Jǐ diǎn qù?"},{"who":"小白","zh":"下午两点，怎么样？","py":"Xiàwǔ liǎng diǎn, zěnmeyàng?"},{"who":"小月","zh":"好！明天见！","py":"Hǎo! Míngtiān jiàn!"}]}',
        '',
        'Output exactly ONE JSON line in that format, with "plan" first ("who" = the speaker\'s name, "py" = pinyin with tone marks). No other text.'
      ].join('\n'); } },
    reading: { label: '阅读短文', tokens: 1800, ok: function (o) { return o.passage; }, text: function (o) { return [o.title, o.passage].concat((o.qs || []).map(function (q) { return q.q + (q.options || []).join(''); })).join(''); },
      user: function (ws) { return [
        'Task: read',
        'Target words: ' + ws.slice(0, 12).join('、'),
        'Topic hint: ' + (deck.title || '(none — choose an everyday topic that fits the target words)'),
        '',
        'Write a tiny, NATURAL reading text for beginners, using only HSK1 words.',
        'Work in this order:',
        '1. PLAN first. Pick ONE small real-life story with ONE purpose, where 3 to 5 of the target words would naturally come up (e.g. going to buy a present for mum, a friend comes to dinner, looking for a lost cat). Put it in "plan": {"story": who / when / where, the purpose, and what happens, "words": the 3–5 target words you will use}. Target words that do not fit this story are simply NOT used — 3 well-used words are better than 6 forced ones.',
        '2. Write the passage: ONE story or diary entry with a clear thread — a beginning (time / place / who), two or three things that happen in order, and an ending (a feeling or result). Write in the first person (我) or about 小月 / 小白.',
        'Rules for natural text:',
        '- Every sentence continues the same story and follows from the one before; each event leads to the next (I want X → I go to Y → I buy / see / do Z → result). No sentence about an unrelated thing (no sudden pet, weather or family fact that has nothing to do with the purpose), and the ending feeling must come from what happened.',
        '- Use correct measure words (一只猫, 一本书, 一件衣服, 一个人).',
        '- Only write what a real person would write. Never add a time word, place or person just to use a target word.',
        '- Connect the sentences with time words (今天、上午、下午、晚上), 也, 和, 都, 很, 太…了 so it reads like a real text, not a list of facts. Do not repeat one sentence pattern again and again.',
        '- Common words that are NOT HSK1 and must not appear: 饿, 快, 慢, 走, 走路, 一起, 因为, 所以, 但是, 就, 开心, 累, 周末, 等. Check every word against the list before writing.',
        '- 5 to 7 sentences, about 60 to 90 characters in all.',
        '- Then write exactly 3 comprehension questions (who / when / where / what) whose answers are in the text but not copied word for word; 3 short DIFFERENT options each, only one correct, the others mentioned in or plausible for the text. "answer" must be copied exactly from "options". Vary which position the correct option is in.',
        '',
        'Example of the style wanted (do not copy it):',
        '{"type":"read","plan":{"story":"星期天我和妈妈去买衣服，下午朋友来我家看电影，晚上吃饺子","words":["星期天","商店","衣服","电影","饺子"]},"title":"我的星期天","passage":"今天是星期天，天气很好。上午，我和妈妈去商店买东西。妈妈买了一件衣服，很漂亮。下午，我的朋友小白来我家，我们看电影。晚上，我们在家吃饺子。今天我很高兴！","py":"Jīntiān shì xīngqītiān, tiānqì hěn hǎo. Shàngwǔ, wǒ hé māma qù shāngdiàn mǎi dōngxi. Māma mǎile yí jiàn yīfu, hěn piàoliang. Xiàwǔ, wǒ de péngyou Xiǎobái lái wǒ jiā, wǒmen kàn diànyǐng. Wǎnshang, wǒmen zài jiā chī jiǎozi. Jīntiān wǒ hěn gāoxìng!","qs":[{"q":"上午我和谁去商店？","options":["爸爸","妈妈","小白"],"answer":"妈妈"},{"q":"小白什么时候来我家？","options":["上午","晚上","下午"],"answer":"下午"},{"q":"晚上我们吃什么？","options":["饺子","米饭","面条儿"],"answer":"饺子"}]}',
        '',
        'Output exactly ONE JSON line in that format, with "plan" first. No other text.'
      ].join('\n'); } }
  };
  var aiCache = { dialog: {}, reading: {} };
  function aiCacheKey(kind) { return kind + '#' + cart.slice().sort().join('|') + '#' + aiCfg.p + '#' + aiModel(); }
  function aiNow() { var o = {}; Object.keys(AI_PART).forEach(function (k) { var c = aiCache[k]; if (deck.parts[k] && c.key === aiCacheKey(k) && c.data) o[k] = c.data; }); return o; }
  function aiStatusHTML() {
    var h = '';
    Object.keys(AI_PART).forEach(function (k) {
      if (!deck.parts[k]) return;
      var c = aiCache[k], cur = c.key === aiCacheKey(k), lab = L(AI_PART[k].label);
      if (!aiKey()) h += '<span class="aist no">' + L('{x}：需要先在「AI 设置」里填 key', { x: lab }) + '</span>';
      else if (c.busy) h += '<span class="aist wait" data-t0="' + c.t0 + '">⏳ ' + L('AI 正在写{x}…', { x: lab }) + ' <i>' + Math.round((Date.now() - c.t0) / 1000) + '</i> ' + L('秒') + (c.try > 1 ? L('（第 2 次）') : '') + '</span>';
      else if (cur && c.data) h += '<span class="aist ok" title="' + L('用时 {n} 秒', { n: c.secs }) + '">✓ ' + lab + (c.data.bad && c.data.bad.length ? L('（超纲字：{c}）', { c: esc(c.data.bad.join(' ')) }) : '') + '<button class="lnk" data-act="ai-redo" data-k="' + k + '">' + L('换一篇') + '</button></span>';
      else if (cur && c.err) h += '<span class="aist no" title="' + esc(c.raw || '') + '">' + L('{x}没有生成：', { x: lab }) + esc(c.err) + '<button class="lnk" data-act="ai-redo" data-k="' + k + '">' + L('再试一次') + '</button></span>';
    });
    return h;
  }
  function autoAi() { if (!aiKey()) return; Object.keys(AI_PART).forEach(function (k) { var c = aiCache[k]; if (deck.parts[k] && cart.length && !c.busy && c.key !== aiCacheKey(k)) ensureAi(k); }); }
  async function ensureAi(kind, force) {
    var c = aiCache[kind], key = aiCacheKey(kind), P = AI_PART[kind];
    if (!deck.parts[kind] || !cart.length) return null;
    if (!force && c.key === key && c.data) return c.data;
    if (c.busy && c.key === key) return c.busy;
    if (!aiKey()) return null;
    aiCache[kind] = c = { key: key, data: null, err: '', t0: Date.now(), try: 1 };
    c.busy = (async function () {
      var best = null, fix = '';
      for (c.try = 1; c.try <= 2 && !(best && !best.bad.length); c.try++) {
        var ctl = new AbortController(), tm = setTimeout(function () { ctl.abort(); }, 70000);
        try {
          var res = await aiText({ user: P.user(shuffle(cart.slice())) + fix, maxTokens: P.tokens, temp: 0.6, signal: ctl.signal });
          var obj = parseLines(res.text).filter(P.ok)[0];
          if (!obj) { c.raw = String(res.text || '').slice(0, 300); throw new Error(L(res.text ? 'AI 返回的格式不对' : 'AI 没有返回内容')); }
          if (obj.qs) balance(obj.qs);
          obj.bad = badChars(P.text(obj));
          if (!best || obj.bad.length < best.bad.length) best = obj;
          /* 有超纲字：告诉 AI 是哪几个字，让它重写一次 */
          if (obj.bad.length) fix = '\n\nIMPORTANT: a previous version used these characters that are NOT in the HSK1 list: ' + obj.bad.join(' ') + '. Rewrite without them, keeping it natural.';
          c.data = best; c.err = '';
        } catch (e) {
          c.err = e && e.code === 'aborted' ? L('等了 70 秒还没写完（AI 服务太忙）') : e && (e.status != null || e.code) ? aiError(e) : (e && e.message) || L('未知错误');
          if (e && (e.status === 401 || e.status === 402 || e.status === 403 || e.code === 'nokey')) break;
        } finally { clearTimeout(tm); }
      }
      if (best) { c.data = best; prefetchTTS(aiTexts(kind, best)); }
      c.secs = Math.round((Date.now() - c.t0) / 1000);
      c.busy = null;
      if (!studio.hidden && tab === 'deck' && aiCache[kind] === c) renderThumbs();
      return c.data;
    })();
    aiTick();
    if (!studio.hidden && tab === 'deck') $('deckCount').innerHTML = $('deckCount').innerHTML.replace(/<span class="aist[\s\S]*$/, '') + aiStatusHTML();
    return c.busy;
  }
  /* 等待时每秒更新一下秒数，让老师知道还在写 */
  function aiTick() {
    clearInterval(aiTick.t);
    aiTick.t = setInterval(function () {
      var busy = Object.keys(aiCache).some(function (k) { return aiCache[k].busy; });
      if (!busy) return clearInterval(aiTick.t);
      studio.querySelectorAll('.aist.wait').forEach(function (el) { var i = el.querySelector('i'); if (i) i.textContent = Math.round((Date.now() - +el.dataset.t0) / 1000); });
    }, 1000);
  }
  async function ensureAllAi(btn) {
    var ks = Object.keys(AI_PART).filter(function (k) { return deck.parts[k]; });
    if (!ks.length) return {};
    if (!aiKey()) { toast(L('没有 API key，这次先不加 AI 生成的页面。')); return {}; }
    var old = btn && btn.textContent; if (btn) { btn.disabled = true; btn.textContent = L('AI 正在写…'); }
    try { await Promise.all(ks.map(function (k) { return ensureAi(k); })); }
    finally { if (btn) { btn.disabled = false; btn.textContent = old; } }
    ks.forEach(function (k) { if (aiCache[k].err) toast(L('{x}没有生成：', { x: L(AI_PART[k].label) }) + aiCache[k].err); });
    return aiNow();
  }

  /* =====================================================================
     4. 网页放映
     ===================================================================== */
  var showEl = null, showSlides = [], showI = 0, showTh = null, showWriters = [];
  async function present(start) {
    if (!cart.length) return toast(L('词汇篮是空的。'));
    var ai = await ensureAllAi(studio.querySelector('[data-act="present"]'));
    showTh = themeNow(); showSlides = buildSlides(showTh, ai); renderThumbs();
    showI = Math.max(0, Math.min(start || 0, showSlides.length - 1));
    showEl = document.createElement('div'); showEl.className = 'show';
    showEl.innerHTML = '<div class="stage" id="stage"></div><div class="show-bar"><button data-nav="-1" title="' + L('上一页 ←') + '">‹</button><span id="showN"></span><button data-nav="1" title="' + L('下一页 →') + '">›</button><button data-nav="fs" title="' + L('全屏') + '">⛶</button><button data-nav="x" title="' + L('退出 Esc') + '">✕</button></div>';
    document.body.appendChild(showEl);
    showEl.addEventListener('click', function (e) {
      var b = e.target.closest('[data-say]'); if (b) return speak(b.dataset.say);
      if (e.target.closest('.slink')) return;
      var n = e.target.closest('[data-nav]');
      if (n) { var v = n.dataset.nav; if (v === 'x') return endShow(); if (v === 'fs') return toggleFs(); return go(+v); }
      if (e.target.closest('.sw')) { var i = [].indexOf.call(showEl.querySelectorAll('.sw'), e.target.closest('.sw')); if (showWriters[i]) showWriters[i].animateCharacter(); return; }
      if (e.target.closest('.stage')) go(1);
    });
    document.addEventListener('keydown', showKeys);
    window.addEventListener('resize', showResize);
    try { if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen(); } catch (e) {}
    drawShow();
  }
  function toggleFs() { if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen(); }
  function showKeys(e) {
    if (!showEl) return;
    if (['ArrowRight', 'PageDown', ' ', 'Enter'].indexOf(e.key) >= 0) { e.preventDefault(); go(1); }
    else if (['ArrowLeft', 'PageUp', 'Backspace'].indexOf(e.key) >= 0) { e.preventDefault(); go(-1); }
    else if (e.key === 'Home') { showI = 0; drawShow(); }
    else if (e.key === 'End') { showI = showSlides.length - 1; drawShow(); }
    else if (e.key === 'Escape') { e.preventDefault(); endShow(); }
  }
  function showResize() { clearTimeout(showResize.t); showResize.t = setTimeout(function () { if (showEl) drawShow(); }, 200); }
  function go(d) {
    var sl = $('stage').querySelector('.sl');
    if (d > 0 && sl && !sl.classList.contains('rev') && sl.querySelector('.hid')) { sl.classList.add('rev'); return; }
    var n = showI + d; if (n < 0 || n >= showSlides.length) return; showI = n; drawShow();
  }
  function drawShow() {
    showWriters.forEach(function (w) { try { w.pauseAnimation(); } catch (e) {} }); showWriters = [];
    $('stage').innerHTML = slideHTML(showSlides[showI], showTh, 'live');
    $('showN').textContent = (showI + 1) + ' / ' + showSlides.length;
    if (!window.HanziWriter) return;
    $('stage').querySelectorAll('.sw').forEach(function (box) {
      var c = box.dataset.ch, size = Math.floor(box.clientWidth);
      box.innerHTML = '';
      var wr = HanziWriter.create(box, c, {
        width: size, height: size, padding: size * 0.05, showOutline: true, strokeColor: showTh.ink, outlineColor: showTh.outline, radicalColor: showTh.at,
        strokeAnimationSpeed: 1, delayBetweenStrokes: 220, delayBetweenLoops: 1600, charDataLoader: function (ch, done) { done(STROKES[ch]); }
      });
      wr.loopCharacterAnimation(); showWriters.push(wr);
    });
  }
  function endShow() {
    showWriters.forEach(function (w) { try { w.pauseAnimation(); } catch (e) {} }); showWriters = [];
    document.removeEventListener('keydown', showKeys); window.removeEventListener('resize', showResize);
    if (showEl) showEl.remove(); showEl = null;
    if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
  }

  /* =====================================================================
     5. PPTX 导出（PptxGenJS；笔顺 = GIF 动图，gifenc 编码）
     ===================================================================== */
  var gifCache = {};
  function strokeGif(ch, th, bg) {
    bg = bg || th.card;
    var k = ch + bg + th.ink + th.at; if (gifCache[k]) return gifCache[k];
    var d = STROKES[ch], S = 240, pad = S * 0.05, sc = (S - 2 * pad) / 1024;
    var cv = canvas(S, S), g = cv.getContext('2d', { willReadFrequently: true });
    var paths = d.strokes.map(function (p) { return new Path2D(p); });
    function base(upto) {
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = bg; g.fillRect(0, 0, S, S);
      g.strokeStyle = th.grid; g.lineWidth = 1.4; g.setLineDash([6, 6]); g.beginPath();
      g.moveTo(0, 0); g.lineTo(S, S); g.moveTo(S, 0); g.lineTo(0, S); g.moveTo(S / 2, 0); g.lineTo(S / 2, S); g.moveTo(0, S / 2); g.lineTo(S, S / 2); g.stroke(); g.setLineDash([]);
      g.setTransform(sc, 0, 0, -sc, pad, pad + 900 * sc);
      g.fillStyle = th.outline; paths.forEach(function (p) { g.fill(p); });
      g.fillStyle = th.ink; for (var i = 0; i < upto; i++) g.fill(paths[i]);
    }
    function partial(i, frac) {
      var m = d.medians[i], L = [0];
      for (var j = 1; j < m.length; j++) L.push(L[j - 1] + Math.hypot(m[j][0] - m[j - 1][0], m[j][1] - m[j - 1][1]));
      var target = L[L.length - 1] * frac;
      g.save(); g.clip(paths[i]); g.strokeStyle = th.at; g.lineWidth = 160; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(m[0][0], m[0][1]);
      for (var q = 1; q < m.length; q++) {
        if (L[q] <= target) g.lineTo(m[q][0], m[q][1]);
        else { var u = (target - L[q - 1]) / ((L[q] - L[q - 1]) || 1); g.lineTo(m[q - 1][0] + (m[q][0] - m[q - 1][0]) * u, m[q - 1][1] + (m[q][1] - m[q - 1][1]) * u); break; }
      }
      g.stroke(); g.restore();
    }
    var frames = [], F = 6, grab = function (delay) { frames.push({ px: g.getImageData(0, 0, S, S).data, delay: delay }); };
    base(0); grab(500);
    for (var i = 0; i < paths.length; i++) { for (var f = 1; f <= F; f++) { base(i); partial(i, f / F); grab(f === F ? 160 : 55); } }
    base(paths.length); grab(1800);
    var G = window.gifenc, mid = frames[Math.floor(frames.length / 2)].px, last = frames[frames.length - 1].px;
    var both = new Uint8ClampedArray(mid.length + last.length); both.set(mid); both.set(last, mid.length);
    var palette = G.quantize(both, 32), enc = G.GIFEncoder();
    frames.forEach(function (fr, n) { enc.writeFrame(G.applyPalette(fr.px, palette), S, S, n ? { delay: fr.delay } : { palette: palette, delay: fr.delay, repeat: 0 }); });
    enc.finish();
    var bytes = enc.bytes(), bin = '';
    for (var o = 0; o < bytes.length; o += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(o, o + 0x8000));
    return (gifCache[k] = 'data:image/gif;base64,' + btoa(bin));
  }
  var imgCache = {};
  /* 贴纸：保留透明背景和原始比例 */
  var pngCache = {};
  function pngData(src) {
    return pngCache[src] || (pngCache[src] = new Promise(function (res) {
      var im = new Image();
      im.onload = function () { try { var cv = canvas(im.naturalWidth, im.naturalHeight); cv.getContext('2d').drawImage(im, 0, 0); res(cv.toDataURL('image/png')); } catch (e) { res(null); } };
      im.onerror = function () { res(null); }; im.src = src;
    }));
  }
  function imgData(src) {
    if (imgCache[src]) return imgCache[src];
    return (imgCache[src] = new Promise(function (res) {
      var im = new Image();
      im.onload = function () {
        try {
          var W = 800, H = 600, cv = canvas(W, H);
          var r = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * r, h = im.naturalHeight * r;
          cv.getContext('2d').drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
          res(cv.toDataURL('image/jpeg', 0.85));
        } catch (e) { res(null); }
      };
      im.onerror = function () { res(null); };
      im.src = src;
    }));
  }
  /* PptxGenJS 生成的音频对象缺少 PowerPoint 需要的部分：同一页里形状 ID 重复，也没有 <p:timing> 里的 <p:audio> 节点，
     PowerPoint / WPS 打开时就把音频丢掉。这里在打包后改写每一页的 XML：重新编号 ID，再按 PowerPoint 自己的格式补上 timing。 */
  async function fixPptxAudio(buf) {
    var zip = await window.JSZip.loadAsync(buf);
    var names = Object.keys(zip.files).filter(function (n) { return /^ppt\/slides\/slide\d+\.xml$/.test(n); });
    for (var i = 0; i < names.length; i++) {
      var xml = await zip.file(names[i]).async('string');
      if (xml.indexOf('<a:audioFile') < 0) continue;
      var n = 0, media = [];
      xml = xml.replace(/<p:cNvPr id="\d+"( name="([^"]*)")?/g, function (m, attr, nm) { n++; if (nm && /^Media /.test(nm)) media.push(n); return '<p:cNvPr id="' + n + '"' + (attr || ''); });
      if (media.length && xml.indexOf('<p:timing') < 0) {
        var t = '<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>' + media.map(function (id, k) {
          return '<p:audio><p:cMediaNode><p:cTn id="' + (k + 2) + '" fill="hold" display="1"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst><p:endCondLst><p:cond evt="onStopAudio"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:endCondLst></p:cTn><p:tgtEl><p:spTgt spid="' + id + '"/></p:tgtEl></p:cMediaNode></p:audio>';
        }).join('') + '</p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>';
        xml = xml.indexOf('</p:clrMapOvr>') >= 0 ? xml.replace('</p:clrMapOvr>', '</p:clrMapOvr>' + t) : xml.replace('</p:sld>', t + '</p:sld>');
      }
      zip.file(names[i], xml);
    }
    return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
  }
  /* 朗读按钮：PPT 里嵌入预先生成的 MP3（放映时点击图标播放） */
  var audioCache = {}, iconCache = {};
  function audioData(text) {
    var t = String(text).replace(/——/g, '。').replace(/\s+/g, ''), id = (window.H1_AUDIO || {})[t];
    /* 没有录音（AI 写的对话、短文）：用硅基流动合成的语音（WAV） */
    if (!id) return window.H1cloudTTS(t).then(function (u) { var b = u && ttsBlob[t]; if (!b) return null; return b.arrayBuffer().then(function (ab) { return { data: b64(ab, b.type), extn: /wav/.test(b.type) ? 'wav' : 'mp3' }; }); }).catch(function () { return null; });
    return audioCache[id] || (audioCache[id] = fetch('audio/' + id + '.mp3').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) {
      return { data: b64(b, 'audio/mpeg'), extn: 'mp3' };
    }).catch(function () { return null; }));
  }
  function b64(ab, type) { var u = new Uint8Array(ab), bin = ''; for (var o = 0; o < u.length; o += 0x8000) bin += String.fromCharCode.apply(null, u.subarray(o, o + 0x8000)); return type + ';base64,' + btoa(bin); }
  function sayIcon(color) {
    if (iconCache[color]) return iconCache[color];
    var S = 160, cv = canvas(S, S), g = cv.getContext('2d'), fg = onColor(color);
    g.fillStyle = color; g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 2, 0, 7); g.fill();
    g.fillStyle = fg; g.strokeStyle = fg; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(S * 0.27, S * 0.42); g.lineTo(S * 0.37, S * 0.42); g.lineTo(S * 0.5, S * 0.3); g.lineTo(S * 0.5, S * 0.7); g.lineTo(S * 0.37, S * 0.58); g.lineTo(S * 0.27, S * 0.58); g.closePath(); g.fill();
    g.lineWidth = S * 0.055; g.beginPath(); g.arc(S * 0.5, S * 0.5, S * 0.12, -0.9, 0.9); g.stroke(); g.beginPath(); g.arc(S * 0.5, S * 0.5, S * 0.22, -0.9, 0.9); g.stroke();
    return (iconCache[color] = cv.toDataURL('image/png'));
  }
  var hex = function (c) { return (c || '#000000').replace('#', '').toUpperCase(); };
  var tick = function () { return new Promise(function (r) { setTimeout(r, 0); }); };
  var clearPng = null;
  function CLEAR_PNG() { return clearPng || (clearPng = canvas(4, 4).toDataURL('image/png')); }
  async function exportPptx(btn) {
    if (!cart.length) return toast(L('词汇篮是空的。'));
    if (!window.PptxGenJS || !window.gifenc) return toast(L('PPT 组件没有加载成功，请刷新页面。'));
    var label = btn.textContent;
    try {
      var ai = await ensureAllAi(btn);
      btn.disabled = true;
      var th = themeNow(), slides = buildSlides(th, ai);
      var pptx = new PptxGenJS();
      pptx.layout = 'LAYOUT_16x9'; pptx.title = deck.title || 'HSK1 生词'; pptx.author = 'HSK1 教学参考';
      pptx.defineSlideMaster({ title: 'BG', background: { data: background(th) } });
      var missingImg = 0, hasAudio = 0, noAudio = 0;
      for (var i = 0; i < slides.length; i++) {
        btn.textContent = L('正在生成 {i} / {n}…', { i: i + 1, n: slides.length }); await tick();
        var s = slides[i], hasAns = s.els.some(function (x) { return x.hide; });
        for (var pass = 0; pass < (hasAns ? 2 : 1); pass++) {
        var sl = pptx.addSlide({ masterName: 'BG' });
        for (var k = 0; k < s.els.length; k++) {
          var e = s.els[k], box = { x: e.x, y: e.y, w: e.w, h: e.h, rotate: e.rot || undefined };
          if (hasAns && ((pass === 0 && e.hide) || (pass === 1 && e.onlyQ))) continue;
          if (e.t === 'rect') {
            sl.addShape(e.ellipse ? 'ellipse' : e.r ? 'roundRect' : 'rect', Object.assign({}, box, {
              fill: e.fill ? { color: hex(e.fill), transparency: e.alpha != null ? Math.round((1 - e.alpha) * 100) : undefined } : { color: 'FFFFFF', transparency: 100 },
              line: e.line ? { color: hex(e.line), width: e.lw || 1, dashType: e.dash ? 'dash' : 'solid' } : { type: 'none' }, rectRadius: e.r || 0,
              shadow: e.shadow ? { type: 'outer', color: '3C2814', opacity: 0.22, blur: 8, offset: 3, angle: 90 } : undefined
            }));
          } else if (e.t === 'text') {
            /* PowerPoint 一个文字段只用一种字体：楷体 / 宋体里的拉丁字母（拼音、英文）会被拉宽，所以把拉丁部分拆成单独的 Cambria 段 */
            var pr = [];
            e.runs.forEach(function (r) {
              var fk = r.font || e.font || 'zh', base = { fontSize: r.size || e.size || 14, color: hex(r.color || e.color || th.ink), bold: r.bold != null ? r.bold : !!e.bold, italic: !!e.italic, fontFace: FONT[fk][1] }; if (r.u) base.underline = { style: 'sng' };
              var segs = fk === 'kai' || fk === 'zh' ? String(r.text).match(/[⺀-鿿　-〿＀-￯]+|[^⺀-鿿　-〿＀-￯]+/g) || [''] : [r.text];
              segs.forEach(function (t, j) { var cjk = /[⺀-鿿　-〿＀-￯]/.test(t); pr.push({ text: t, options: Object.assign({}, base, { fontFace: !cjk && /\S/.test(t) ? 'Cambria' : base.fontFace, breakLine: !!r.br && j === segs.length - 1 }) }); });
            });
            sl.addText(pr, Object.assign({}, box, {
              align: e.align || 'left', valign: e.valign || 'middle', margin: 0, fontFace: FONT[e.font || 'zh'][1], fontSize: e.size || 14, color: hex(e.color || th.ink),
              paraSpaceAfter: e.gap || 0, lineSpacingMultiple: e.lh && e.lh > 1.25 ? e.lh * 0.85 : undefined, charSpacing: e.ls || undefined, vert: e.vert ? 'eaVert' : undefined
            }));
          } else if (e.t === 'img') {
            var data = e.data || (e.sticker ? await pngData(e.src) : await imgData(e.src));
            if (data) sl.addImage(Object.assign({}, box, { data: data }));
            else { missingImg++; sl.addText('（图片）', Object.assign({}, box, { align: 'center', valign: 'middle', fontSize: 12, color: hex(th.ink2), fontFace: 'Microsoft YaHei' })); }
          } else if (e.t === 'link') {
            sl.addImage(Object.assign({}, box, { data: CLEAR_PNG(), hyperlink: { url: e.url.replace(/&/g, '&amp;'), tooltip: e.tip || '' } }));
          } else if (e.t === 'stroke') {
            sl.addImage(Object.assign({}, box, { data: strokeGif(e.ch, th, e.bg) }));
            await tick();
          } else if (e.t === 'say') {
            var mp3 = await audioData(e.text), icon = sayIcon(e.fill || th.accent);
            if (mp3) { sl.addMedia(Object.assign({}, box, { type: 'audio', data: mp3.data, extn: mp3.extn, cover: icon })); hasAudio++; }
            else { if ((window.H1_AUDIO || {})[String(e.text).replace(/\s+/g, '')]) noAudio++; sl.addImage(Object.assign({}, box, { data: icon })); }
          }
        }
        if (s.notes) sl.addNotes((hasAns ? (pass ? '【答案】\n' : '【题目】下一页是答案。\n') : '') + s.notes);
        }
      }
      btn.textContent = L('正在打包…'); await tick();
      var name = ('HSK1-' + (deck.title || cart.slice(0, 4).join('') + (cart.length > 4 ? '等' + cart.length + '词' : ''))).replace(/[\\/:*?"<>|\s]+/g, '-');
      var blob = await fixPptxAudio(await pptx.write({ outputType: 'arraybuffer' }));
      window.H1studio.lastPptx = blob;
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name + '.pptx';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
      toast(L('PPTX 已下载：{n} 页（游戏页后面各有一页答案）。', { n: (pptx.slides && pptx.slides.length) || slides.length }) + (hasAudio ? L('含 {n} 段朗读音频，放映时点击 🔊 播放。', { n: hasAudio }) : '') + (noAudio ? L(' 有 {n} 段音频没能放进去：请用网站地址打开（不要直接双击 index.html），刷新页面后再导出。', { n: noAudio }) : '') + (missingImg ? L(' 有 {n} 张图片没能放进去（请用网站版打开再导出）。', { n: missingImg }) : ''));
    } catch (err) { console.error(err); toast(L('导出失败：') + (err && err.message || err)); }
    finally { btn.disabled = false; btn.textContent = label; }
  }

  /* =====================================================================
     6. AI：老师自选服务商（DeepSeek、通义千问、Kimi、豆包……OpenAI 兼容接口），自带 API key
     ===================================================================== */
  /* 只保留两家：硅基流动（国内可用）和 Google AI Studio（Gemini） */
  var PROVIDERS = {
    siliconflow: { name: '硅基流动 SiliconFlow', short: '硅基流动', url: 'https://api.siliconflow.cn/v1/chat/completions', model: 'deepseek-ai/DeepSeek-V3', host: 'api.siliconflow.cn', get: 'https://cloud.siliconflow.cn/i/DJLnatC0', getTxt: '注册（送免费额度）→ 左边「API 密钥」→ 新建密钥 → 复制', note: '国内可直接使用' },
    gemini: { name: 'Google AI Studio（Gemini）', short: 'Gemini', url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', model: 'gemini-flash-latest', host: 'generativelanguage.googleapis.com', get: 'https://aistudio.google.com/apikey', getTxt: '用 Google 账号登录 → Create API key → 复制', note: '免费；国内需要能访问 Google 的网络' }
  };
  var aiCfg = Object.assign({ p: 'siliconflow', models: {}, urls: {} }, store.get('h1ref-ai', {}));
  if (!PROVIDERS[aiCfg.p]) aiCfg.p = 'siliconflow';
  try { var oldKey = localStorage.getItem('h1ref-ai-key'); if (oldKey && !localStorage.getItem('h1ref-key-claude')) localStorage.setItem('h1ref-key-claude', oldKey); localStorage.removeItem('h1ref-ai-key'); sessionStorage.removeItem('h1ref-ai-key'); } catch (e) {}
  var saveAi = function () { store.set('h1ref-ai', aiCfg); };
  function prov() { return PROVIDERS[aiCfg.p]; }
  function aiModel() { return (aiCfg.models[aiCfg.p] || '').trim() || prov().model; }
  function aiUrl() { return prov().url; }
  /* 只存一个 key（不分服务商）；旧版本按服务商分开存的 key 自动搬过来 */
  var KEY = 'h1ref-key';
  try { if (!localStorage.getItem(KEY) && !sessionStorage.getItem(KEY)) { var ok = localStorage.getItem('h1ref-key-' + aiCfg.p), sk = sessionStorage.getItem('h1ref-key-' + aiCfg.p); if (ok) localStorage.setItem(KEY, ok); else if (sk) sessionStorage.setItem(KEY, sk); } Object.keys(PROVIDERS).forEach(function (p) { localStorage.removeItem('h1ref-key-' + p); sessionStorage.removeItem('h1ref-key-' + p); }); } catch (e) {}
  function aiKey() { try { return sessionStorage.getItem(KEY) || localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function setKey(k, remember) {
    try { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); if (k) (remember ? localStorage : sessionStorage).setItem(KEY, k); } catch (e) {}
    paintAi();
  }
  /* 粘贴的 key 常带空格、引号、“Bearer ”或看不见的字符：清理掉 */
  function cleanKey(k) { return String(k || '').replace(/["'“”‘’`<>]/g, ' ').trim().replace(/^(authorization\s*:\s*)?(bearer\s+)?/i, '').replace(/[^!-~]/g, ''); }
  /* 从 key 的样子能看出是哪一家的，就自动切过去（不联网） */
  function guessByShape(k) {
    if (/^AIza[\w-]{20,}$/.test(k)) return 'gemini';
    if (/^sk-[A-Za-z0-9]{20,}$/.test(k)) return 'siliconflow';
    return null;
  }

  function showDetect(cls, txt) { var box = $('aiDetect'); box.className = 'detect' + (cls ? ' ' + cls : ''); box.textContent = txt || ''; }
  var testRun = 0;
  async function checkKey() {
    var k = aiKey(), run = ++testRun;
    if (!k) { showDetect('', ''); return; }
    showDetect('wait', L('正在检查 key 能不能用…'));
    try {
      await compatText({ user: '只回答一个字：好', maxTokens: 64, test: true });
      if (run === testRun) showDetect('ok', L('✓ 可以用了：') + L(prov().name) + (aiModel() ? L('（模型 {m}）', { m: aiModel() }) : ''));
    } catch (e) {
      if (run !== testRun) return;
      var msg = aiError(e);
      if (e && (e.status === 401 || (e.status === 400 && /api.?key/i.test(e.detail || '')))) msg = L('✗ 这个 key 不能用于「{p}」：可能复制不完整、已删除，或者第 1 步选错了。', { p: L(prov().short) });
      showDetect('no', msg.charAt(0) === '✗' ? msg : '✗ ' + msg);
    }
  }
  function paintAi() {
    var b = studio.querySelector('.st-ai'); if (!b) return;
    b.classList.toggle('ok', !!aiKey());
    b.innerHTML = (aiKey() ? (L.lang === 'zh' ? 'AI：' : 'AI: ') + esc(L(prov().short)) : L('AI 设置')) + '<i class="dot"></i>';
  }
  function fillAiHint() {
    var p = prov();
    studio.querySelectorAll('#aiProv .pv').forEach(function (b) { b.classList.toggle('on', b.dataset.p === aiCfg.p); });
    $('aiModelIn').value = aiCfg.models[aiCfg.p] || ''; $('aiModelIn').placeholder = p.model;
    $('aiGet').innerHTML = L('还没有 key？') + '<a href="' + esc(p.get) + '" target="_blank" rel="noopener noreferrer">' + L('点这里获取 ↗') + '</a>' + L('：') + esc(L(p.getTxt));
    $('aiHint').innerHTML = L('🔒 key 只保存在这台电脑的浏览器里，只发送给 <b>{h}</b>（官方接口），不经过任何其他服务器；网页也被设置成不能把数据发到别的网站。', { h: esc(p.host) });
  }

  function fillAiDlg() {
    $('aiKey').value = aiKey(); $('aiKey').type = 'password';
    var rem = false; try { rem = !!localStorage.getItem(KEY); } catch (e) {}
    $('aiRemember').checked = rem;
    fillAiHint();
    if (aiKey()) showDetect('ok', L('已保存 key：') + L(prov().name) + (aiModel() ? L('（模型 {m}）', { m: aiModel() }) : '')); else showDetect('', '');
    $('aiStat').textContent = ''; $('aiStat').className = 'stat';
  }
  function openAi() { fillAiDlg(); $('aiDlg').showModal(); }
  $('aiProv').innerHTML = Object.keys(PROVIDERS).map(function (k) { var p = PROVIDERS[k]; return '<button type="button" class="pv" data-p="' + k + '"><b>' + esc(L(p.short)) + '</b><small>' + esc(L(p.note)) + '</small></button>'; }).join('');
  $('aiProv').addEventListener('click', function (e) { var b = e.target.closest('.pv'); if (!b) return; aiCfg.p = b.dataset.p; saveAi(); fillAiHint(); paintAi(); if (aiKey()) checkKey(); });
  $('aiKey').addEventListener('input', function () {
    var k = cleanKey(this.value), g = guessByShape(k);
    if (g && g !== aiCfg.p) { aiCfg.p = g; saveAi(); fillAiHint(); }
    setKey(k, $('aiRemember').checked); clearTimeout(checkKey.t); checkKey.t = setTimeout(checkKey, 700);
  });
  $('aiKey').addEventListener('blur', function () { var k = cleanKey(this.value); if (k !== this.value) this.value = k; });
  $('aiRemember').addEventListener('change', function () { setKey(cleanKey($('aiKey').value), this.checked); });
  $('aiModelIn').addEventListener('input', function () { aiCfg.models[aiCfg.p] = this.value.trim(); saveAi(); });

  function aiError(e) {
    if (!e) return L('未知错误');
    if (e.code === 'nokey') return L('请先在「AI 设置」里填写 API key。');
    if (e.code === 'nomodel') return prov().needModel || L('请在「AI 设置 → 高级」里填写模型名称。');
    if (e.code === 'nourl') return L('请在「AI 设置 → 高级」里填写接口地址。');
    if (e.code === 'refusal') return L('AI 没有完成这个请求，请换一种要求再试。');
    if (e.code === 'aborted') return L('已停止。');
    var s = e.status, detail = e.detail ? '（' + String(e.detail).slice(0, 120) + '）' : '', sf = aiCfg.p === 'siliconflow';
    if (s === 400 && /api.?key/i.test(e.detail || '')) return L('API key 不对，请检查后再试。');
    if (sf && (s === 402 || s === 403)) return L('硅基流动账户余额不足或还没实名认证：请到 cloud.siliconflow.cn 完成实名认证；或在「高级」里把模型改成免费的 Qwen/Qwen2.5-7B-Instruct。') + detail;
    if (!s && aiCfg.p === 'gemini') return L('连不上 Google：国内需要能访问 Google 的网络。也可以改用「硅基流动」。');
    if (s === 401) return L('API key 不对，请检查后再试。') + detail;
    if (s === 402) return L('账户余额不足（402），请先充值。');
    if (s === 403) return L('这个 key 没有权限使用该模型。') + detail;
    if (s === 404) return L('找不到接口或模型（404），请检查「高级」里的模型名称 / 接口地址。') + detail;
    if (s === 429) return L('请求太多或额度不足（429），请稍等再试。');
    if (s >= 500) return L('AI 服务现在很忙（{s}），请稍后再试。', { s: s });
    if (s === 400) return L('请求被拒绝（400）') + (detail || L('：') + e.message);
    if (!s) return L('连不上 AI：请检查网络；也可能是这个服务不允许网页直接访问，请换一个服务商。');
    return L('AI 出错（{s}）', { s: s }) + detail;
  }
  function fail(code) { var e = new Error(code); e.code = code; return e; }

  /* 固定的系统提示（含 HSK1 全部词表）：每次请求都一样，DeepSeek 等服务会自动缓存相同前缀，Claude 用 cache_control */
  var SYSTEM = [
    'You write classroom materials for absolute beginners of Chinese: HSK 3.0 Level 1 (the 300 words listed below).',
    '',
    'HARD RULES',
    '1. Chinese text may use ONLY words from the HSK1 list below, plus numbers and punctuation. Never use any other word or character. For people use 我, 你, 他, 她, 妈妈, 爸爸, 老师, 同学, 朋友; the only allowed personal names are 小月 and 小白.',
    '2. Sentences are short and simple (about 4–14 characters; a dialog or reading text may join two short clauses with a comma). Everyday situations: family, school, shop, restaurant, time, weather, hobbies. Everything must sound like something a native speaker would really say.',
    '3. Simplified characters. Pinyin uses tone marks and spaces between words, e.g. "Wǒ ài māma."',
    '4. English is only for meanings and translations; keep it plain.',
    '5. Every item must use at least one of the target words given by the teacher. Spread the target words evenly across items. (A dialog or reading text is ONE item: it uses only the target words that fit its one situation.)',
    '6. For choice questions: exactly 4 DIFFERENT options of the same kind (all places, all foods, all times…), exactly one correct, distractors clearly wrong but plausible for beginners. "answer" must be copied exactly from "options". Every option must itself be an HSK1 word (e.g. the only HSK1 animals are 猫 and 狗 — never 鸟, 鱼).',
    '7. Listening items: "say" is what students HEAR — one or two natural sentences (6–20 characters) that clearly contain the answer, e.g. say "我家有一只小猫。" q "我家有什么？" answer "猫". "q" asks about ONE detail of "say" and is NOT the same sentence. None of the three wrong options may appear in "say". Vary the question: who / where / what / when / how many / what is someone doing.',
    '',
    'OUTPUT FORMAT',
    'JSON Lines: one complete JSON object per line, nothing else — no markdown fences, no numbering, no comments, no blank lines, no explanation before or after.',
    'Schemas by type:',
    'blank:     {"type":"blank","q":"我 ＿＿ 妈妈。","options":["爱","吃","去","是"],"answer":"爱","en":"I love my mom."}   (q uses ＿＿ for the gap)',
    'listen:    {"type":"listen","say":"<the sentence read aloud to students, written in Chinese characters (汉字) only — never pinyin>","q":"<short question in Chinese, HSK1 words only>","options":["…","…","…","…"],"answer":"…"}',
    'translate: {"type":"translate","dir":"zh-en" or "en-zh","q":"<source sentence>","answer":"<reference translation>","py":"<pinyin of the Chinese sentence>"}',
    'read:      {"type":"read","passage":"<3-5 short Chinese sentences forming a tiny text>","py":"<pinyin of the passage>","en":"<English translation>","qs":[{"q":"<question in Chinese>","options":["…","…","…","…"],"answer":"…"}]}   (2-3 questions per passage; one passage = one line)',
    'order:     {"type":"order","words":["我","爱","妈妈"],"answer":"我爱妈妈。","en":"I love my mom."}   (words = the sentence split into words, without the final punctuation, in correct order — the app shuffles them)',
    'dialog:    {"type":"dialog","plan":{"situation":"…","goal":"…","words":["…"]},"title":"…","scene":"…","lines":[{"who":"<speaker name>","zh":"…","py":"…"}]}',
    '',
    'HSK1 WORD LIST (word|pinyin|English):',
    LIST.map(function (r) { return r[0] + '|' + r[1] + '|' + r[3]; }).join('\n')
  ].join('\n');

  function aiText(o) { return prov().kind === 'anthropic' ? claudeText(o) : compatText(o); }

  /* 没有录音的句子（AI 写的对话、短文、听力题）：用硅基流动的语音合成朗读，结果缓存在本页 */
  var ttsCache = {}, ttsBlob = {};
  /* CosyVoice 生成的音频：开头常有 0.2–0.5 秒静音，句中停顿常常接近 1 秒（还会在没有标点的地方停），听起来一顿一顿的。
     这里解码后切掉首尾静音，把超过 0.34 秒的停顿压到 0.34 秒，再存成 WAV（PPT 也能直接嵌入） */
  function tightenAudio(ab) {
    return new OfflineAudioContext(1, 1, 24000).decodeAudioData(ab).then(function (buf) {
      var d = buf.getChannelData(0), sr = buf.sampleRate, win = Math.round(sr * 0.01), n = Math.ceil(d.length / win), loud = new Uint8Array(n);
      for (var k = 0; k < n; k++) { var e = 0, a = k * win, b = Math.min(a + win, d.length); for (var j = a; j < b; j++) e += d[j] * d[j]; loud[k] = Math.sqrt(e / Math.max(1, b - a)) >= 0.008 ? 1 : 0; }
      var first = loud.indexOf(1), last = loud.lastIndexOf(1); if (first < 0) return null;
      var maxGap = 34, segs = [], start = Math.max(0, first - 3), run = 0;
      for (var i = first; i <= last; i++) {
        if (loud[i]) { if (run > maxGap) { segs.push([start, i - run + maxGap / 2]); start = i - maxGap / 2; } run = 0; } else run++;
      }
      segs.push([start, Math.min(n, last + 12)]);
      var len = 0; segs.forEach(function (s) { len += (s[1] - s[0]) * win; });
      var out = new Float32Array(len), pos = 0;
      segs.forEach(function (s) { var part = d.subarray(s[0] * win, Math.min(d.length, s[1] * win)); out.set(part, pos); pos += part.length; });
      out = out.subarray(0, pos);
      /* 16 位 PCM WAV */
      var wav = new DataView(new ArrayBuffer(44 + out.length * 2)), str = function (o, s) { for (var c = 0; c < s.length; c++) wav.setUint8(o + c, s.charCodeAt(c)); };
      str(0, 'RIFF'); wav.setUint32(4, 36 + out.length * 2, true); str(8, 'WAVEfmt '); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true);
      wav.setUint32(24, sr, true); wav.setUint32(28, sr * 2, true); wav.setUint16(32, 2, true); wav.setUint16(34, 16, true); str(36, 'data'); wav.setUint32(40, out.length * 2, true);
      for (var m = 0; m < out.length; m++) wav.setInt16(44 + m * 2, Math.max(-1, Math.min(1, out[m])) * 0x7fff, true);
      return new Blob([wav.buffer], { type: 'audio/wav' });
    });
  }
  window.H1cloudTTS = function (text) {
    text = String(text || '').replace(/——/g, '。').replace(/\s+/g, '');
    if (aiCfg.p !== 'siliconflow' || !aiKey() || !text) return Promise.resolve(null);
    if (ttsCache[text]) return ttsCache[text];
    var ctl = new AbortController(), tm = setTimeout(function () { ctl.abort(); }, 30000);
    var p = fetch('https://api.siliconflow.cn/v1/audio/speech', { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + aiKey() },
      body: JSON.stringify({ model: 'FunAudioLLM/CosyVoice2-0.5B', voice: 'FunAudioLLM/CosyVoice2-0.5B:anna', input: text, response_format: 'mp3', speed: 1 }) })
      .then(function (r) { if (!r.ok) throw new Error('tts ' + r.status); return r.arrayBuffer(); })
      .then(function (ab) { if (!ab.byteLength) throw new Error('empty'); return tightenAudio(ab.slice(0)).catch(function () { return null; }).then(function (w) { return w || new Blob([ab], { type: 'audio/mpeg' }); }); })
      .then(function (b) { ttsBlob[text] = b; return URL.createObjectURL(b); })
      .catch(function (e) { delete ttsCache[text]; return null; })
      .finally(function () { clearTimeout(tm); });
    return (ttsCache[text] = p);
  };
  /* AI 写完对话 / 短文后，马上在后台把每一句的语音准备好：老师点 🔊 时不用再等 */
  async function prefetchTTS(texts) { for (var i = 0; i < texts.length; i++) { try { await window.H1cloudTTS(texts[i]); } catch (e) {} } }
  function aiTexts(kind, o) {
    if (!o) return [];
    if (kind === 'dialog') return (o.lines || []).map(function (l) { return l.zh; });
    return [String(o.passage || '')];
  }

  /* OpenAI 兼容接口（DeepSeek / 通义千问 / Kimi / 豆包 / 硅基流动 / 千帆 / 混元 / OpenAI）：fetch + SSE 流式 */
  async function compatText(o) {
    var key = aiKey(), url = aiUrl(), model = aiModel();
    if (!key) throw fail('nokey'); if (!url) throw fail('nourl'); if (!model) throw fail('nomodel');
    var body = { model: model, messages: [{ role: 'system', content: o.system || SYSTEM }].concat(o.messages || [{ role: 'user', content: o.user }]), max_tokens: o.maxTokens || 4000, temperature: o.temp != null ? o.temp : 0.7, stream: !o.test };
    if (o.test) body.messages = [{ role: 'user', content: o.user }];
    /* Gemini 的“思考”会占用 max_tokens，JSON 常常写一半就断：调低思考、放宽上限 */
    if (/googleapis\.com/.test(url) && !o.test) { body.reasoning_effort = 'low'; body.max_tokens = Math.max(body.max_tokens * 3, 8000); }
    var res;
    try { res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key }, body: JSON.stringify(body), signal: o.signal }); }
    catch (e) { if (e.name === 'AbortError') throw fail('aborted'); var ne = new Error(e.message); ne.status = 0; throw ne; }
    if (!res.ok) {
      var txt = ''; try { txt = await res.text(); } catch (e) {}
      var msg = txt; try { var j = JSON.parse(txt); if (Array.isArray(j)) j = j[0] || {}; msg = (j.error && (j.error.message || j.error.code)) || j.message || j.msg || txt; } catch (e) {}
      var er = new Error('HTTP ' + res.status); er.status = res.status; er.detail = msg; throw er;
    }
    if (o.test) { var tj = await res.json(); return { text: (tj.choices && tj.choices[0] && tj.choices[0].message && tj.choices[0].message.content) || '' }; }
    var reader = res.body.getReader(), dec = new TextDecoder(), buf = '', full = '';
    for (;;) {
      var r; try { r = await reader.read(); } catch (e) { if (e.name === 'AbortError') break; throw e; } if (r.done) break;
      buf += dec.decode(r.value, { stream: true });
      var i;
      while ((i = buf.indexOf('\n')) >= 0) {
        var line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (line.indexOf('data:') !== 0) continue;
        var d = line.slice(5).trim(); if (!d || d === '[DONE]') continue;
        var obj = null; try { obj = JSON.parse(d); } catch (e) { continue; }
        if (obj.error) { var se = new Error('stream error'); se.status = 400; se.detail = obj.error.message || JSON.stringify(obj.error); throw se; }
        var c = obj.choices && obj.choices[0], t = c && c.delta && c.delta.content;
        if (t) { full += t; if (o.onText) o.onText(t); }
      }
    }
    return { text: full };
  }

  /* Claude（Anthropic SDK，浏览器直连） */
  var SDK_URL = 'https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@1.6.0/+esm';
  var sdkP = null;
  function sdk() { return sdkP || (sdkP = import(SDK_URL).catch(function (e) { sdkP = null; throw e; })); }
  async function claudeClient() {
    var key = aiKey(); if (!key) throw fail('nokey');
    var mod = await sdk(); var Anthropic = mod.default || mod.Anthropic;
    return new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, maxRetries: 2 });
  }
  async function claudeText(o) {
    var c = await claudeClient(), model = aiModel(), gen5 = /^claude-(opus|sonnet|haiku)-5/.test(model);
    var body = { model: model, max_tokens: o.maxTokens ? Math.max(o.maxTokens * 2, 4000) : 8000, system: [{ type: 'text', text: o.system || SYSTEM, cache_control: { type: 'ephemeral' } }], messages: o.messages || [{ role: 'user', content: o.user }] };
    if (gen5) body.output_config = { effort: 'low' };
    var stream = /^claude-(opus|sonnet)-5-5/.test(model)
      ? c.beta.messages.stream(Object.assign({}, body, { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }))
      : c.messages.stream(body);
    if (o.onText) stream.on('text', o.onText);
    if (o.signal) o.signal.addEventListener('abort', function () { try { stream.abort(); } catch (e) {} });
    var msg; try { msg = await stream.finalMessage(); } catch (e) { if (o.signal && o.signal.aborted) return { text: '' }; throw e; }
    if (msg.stop_reason === 'refusal') throw fail('refusal');
    var blocks = msg.content, fi = blocks.map(function (b) { return b.type; }).lastIndexOf('fallback');
    if (fi >= 0) blocks = blocks.slice(fi + 1);
    return { text: blocks.filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('') };
  }
  function lineParser(onObj) {
    var buf = '';
    function one(l) { l = l.trim().replace(/^```\w*/, '').replace(/```$/, '').replace(/,\s*$/, '').trim(); if (l.charAt(0) !== '{') return; try { onObj(JSON.parse(l)); } catch (e) {} }
    return { push: function (t) { buf += t; var i; while ((i = buf.indexOf('\n')) >= 0) { one(buf.slice(0, i)); buf = buf.slice(i + 1); } }, end: function () { one(buf); buf = ''; } };
  }
  function parseLines(text) {
    var out = [], p = lineParser(function (o) { out.push(o); }); p.push(text); p.end();
    if (out.length) return out;
    /* AI 有时把 JSON 分成多行写：按括号配对整体取出 */
    var t = String(text || ''), depth = 0, start = -1, inStr = false, esc2 = false;
    for (var i = 0; i < t.length; i++) {
      var ch = t[i];
      if (inStr) { if (esc2) esc2 = false; else if (ch === '\\') esc2 = true; else if (ch === '"') inStr = false; continue; }
      if (ch === '"') inStr = true;
      else if (ch === '{') { if (!depth) start = i; depth++; }
      else if (ch === '}' && depth) { depth--; if (!depth) { try { out.push(JSON.parse(t.slice(start, i + 1))); } catch (e) {} } }
    }
    return out;
  }

  /* =====================================================================
     7. 练习
     ===================================================================== */
  function renderExOpts() {
    $('exTypes').innerHTML = EXT.map(function (t) {
      return '<div class="extype"><label><input type="checkbox" data-extype="' + t[0] + '"' + (exCfg.on[t[0]] ? ' checked' : '') + '> ' + (L.lang === 'zh' ? t[1] + ' <small>' + t[2] + '</small>' : L(t[1]) + ' <small lang="zh">' + t[1] + '</small>') + '</label>' +
        '<input type="number" min="1" max="20" data-excount="' + t[0] + '" value="' + exCfg.n[t[0]] + '" title="' + L(t[0] === 'read' ? '短文篇数' : t[0] === 'match' ? '每组词数' : '题数') + '">' +
        (t[0] === 'translate' ? '<select id="exDir"><option value="mix">' + L('中↔英 混合') + '</option><option value="zh-en">' + L('中 → 英') + '</option><option value="en-zh">' + L('英 → 中') + '</option></select>' : '') + '</div>';
    }).join('') + '<p class="hint">' + L('阅读理解的数量 = 短文篇数；连线的数量 = 每组词数（本地生成）。') + '</p>';
    $('exDir').value = exCfg.dir; $('exNote').value = exCfg.note || '';
  }
  var exData = null, exRun = 0;

  /* --- 本地出题（用站内例句） --- */
  function exOf(w) { var d = WORDS[w]; return d && d.ex ? d.ex.filter(function (e) { return e.zh.split(' ').indexOf(w) >= 0; }) : []; }
  function distract(w, n) {
    var pos = LIST[IDX[w]][2], others = cart.filter(function (x) { return x !== w; });
    var res = pick(others.filter(function (x) { return LIST[IDX[x]][2] === pos; }), n);
    var fill = function (pool) { if (res.length < n) res = res.concat(pick(pool.filter(function (x) { return x !== w && res.indexOf(x) < 0; }), n - res.length)); };
    fill(others); fill(LIST.filter(function (r) { return r[2] === pos; }).map(function (r) { return r[0]; })); fill(LIST.map(function (r) { return r[0]; }));
    return res;
  }
  function cycle(n, fn) {
    var out = [], pool = [], guard = 0;
    while (out.length < n && guard++ < n * 6) { if (!pool.length) pool = shuffle(cart); var it = fn(pool.shift()); if (it) out.push(it); }
    return out;
  }
  function randEx(w) { var a = exOf(w); return a.length ? a[Math.floor(Math.random() * a.length)] : null; }
  var punct = /^[。？！，、]$/;
  var LOCAL = {
    blank: function (n) { return cycle(n, function (w) { var e = randEx(w); if (!e) return null; return { type: 'blank', q: e.zh.split(' ').map(function (t) { return t === w ? '＿＿' : t; }).join(' '), options: shuffle([w].concat(distract(w, 3))), answer: w, en: e.en }; }); },
    listen: function (n) {
      return cycle(n, function (w) {
        var e = randEx(w);
        if (e && Math.random() < 0.75) return { type: 'listen', say: e.zh.replace(/ /g, ''), q: '听句子，选出你听到的词。', fixedQ: true, options: shuffle([w].concat(distract(w, 3))), answer: w };
        var py = LIST[IDX[w]][1], opts = [py].concat(distract(w, 6).map(function (x) { return LIST[IDX[x]][1]; }).filter(function (p, i, a) { return p !== py && a.indexOf(p) === i; }).slice(0, 3));
        return { type: 'listen', say: w, q: '听词语，选出正确的拼音。', fixedQ: true, options: shuffle(opts), answer: py };
      });
    },
    translate: function (n) {
      return cycle(n, function (w) {
        var e = randEx(w); if (!e) return null;
        var dir = exCfg.dir === 'mix' ? (Math.random() < 0.5 ? 'zh-en' : 'en-zh') : exCfg.dir, zh = e.zh.replace(/ /g, '');
        return dir === 'zh-en' ? { type: 'translate', dir: dir, q: zh, answer: e.en, py: e.py } : { type: 'translate', dir: dir, q: e.en, answer: zh, py: e.py };
      });
    },
    read: function (n) {
      return cycle(n, function (w) {
        var e = randEx(w); if (!e) return null;
        var others = []; cycle(8, function (x) { var o = randEx(x) || null; if (o && o.en !== e.en && others.indexOf(o.en) < 0) others.push(o.en); return o; });
        if (others.length < 3) Object.keys(WORDS).slice(0, 40).forEach(function (k) { var o = WORDS[k].ex && WORDS[k].ex[0]; if (o && others.length < 3 && o.en !== e.en) others.push(o.en); });
        return { type: 'read', passage: e.zh.replace(/ /g, ''), qs: [{ q: '这句话是什么意思？', fixedQ: true, options: shuffle([e.en].concat(others.slice(0, 3))), answer: e.en }] };
      });
    },
    order: function (n) {
      return cycle(n, function (w) {
        var e = randEx(w); if (!e) return null;
        var t = e.zh.split(' ').filter(function (x) { return !punct.test(x); }); if (t.length < 3) return null;
        return { type: 'order', words: t, answer: e.zh.replace(/ /g, ''), en: e.en };
      });
    },
    match: function (n) {
      var ws = pick(cart, Math.min(n, cart.length, 10));
      return [{ type: 'match', pairs: ws.map(function (w) { var r = LIST[IDX[w]], d = WORDS[w]; return [w, r[1], d ? d.en[0] : r[3]]; }) }];
    }
  };

  /* AI 偶尔把听力原文写成拼音：按 HSK1 词表把拼音换回汉字（先找词汇篮里的词） */
  var PY2HZ = null;
  function pyKey(p) { return String(p).toLowerCase().replace(/[^a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]/g, ''); }
  function pinyinToHz(t) {
    if (!PY2HZ) { PY2HZ = {}; LIST.forEach(function (r) { var k = pyKey(r[1]); if (k && !PY2HZ[k]) PY2HZ[k] = r[0]; }); }
    var mine = {}; cart.forEach(function (w) { mine[pyKey(LIST[IDX[w]][1])] = w; });
    var names = { 'xiǎoyuè': '小月', 'xiǎobái': '小白', 'shì': '是', 'tā': '他', 'tāmen': '他们', 'zài': '在', 'qián': '钱', 'jiàn': '见', 'zuò': '做' }, ok = true;
    var out = String(t).split(/(\s+|[,.!?;:，。！？；：])/).map(function (tok) {
      if (!tok || /^\s+$/.test(tok)) return '';
      var punct = { ',': '，', '.': '。', '!': '！', '?': '？', ';': '；', ':': '：' }; if (punct[tok]) return punct[tok]; if (/^[，。！？；：]$/.test(tok)) return tok;
      var k = pyKey(tok), hz = mine[k] || names[k] || PY2HZ[k];
      if (!hz) ok = false; return hz || tok;
    }).join('');
    return ok ? out : null;
  }
  function normalize(it, type) {
    it.type = type;
    if (type === 'listen' && it.say && !/[\u4e00-\u9fff]/.test(it.say)) { var hz = pinyinToHz(it.say); if (hz) it.say = hz; else it.warn = '听力原文是拼音，请检查'; }
    it.fix = '';
    if (it.options && it.answer != null) {
      var all = it.options.map(String);
      it.options = all.filter(function (o, k) { return all.indexOf(o) === k; }).slice(0, 4);
      if (it.options.indexOf(String(it.answer)) < 0) { it.warn = '答案不在选项里，请检查'; it.fix = 'the answer is not one of the options'; }
      else {
        if (it.options.length < all.slice(0, 4).length || it.options.length < 3) { it.warn = '选项有重复，请检查'; it.fix = 'two options are the same; all 4 options must be different'; }
        it.options = shuffle(it.options);
      }
      /* 听力：录音里必须有答案，错误选项不能出现在录音里 */
      if (type === 'listen' && !it.fixedQ && it.say && /[一-鿿]/.test(String(it.answer))) {
        var said = String(it.say);
        if (said.indexOf(String(it.answer)) < 0) { it.warn = '录音里听不到答案，请检查'; it.fix = 'the answer "' + it.answer + '" is not in "say"'; }
        else if (it.options.some(function (o) { return o !== String(it.answer) && said.indexOf(o) >= 0 && String(it.answer).indexOf(o) < 0; })) { it.warn = '错误选项也出现在录音里，请检查'; it.fix = 'a wrong option also appears in "say"'; }
      }
    }
    if (it.qs) it.qs.forEach(function (q) { if (q.options) { q.options = q.options.map(String); if (q.options.indexOf(String(q.answer)) >= 0) q.options = shuffle(q.options); } });
    if (type === 'order' && it.words) { var w0 = it.words.filter(function (x) { return !punct.test(x); }), sh = shuffle(w0), g = 0; while (sh.join('') === w0.join('') && g++ < 6) sh = shuffle(w0); it.shuffled = sh; }
    var zhParts = [it.fixedQ ? '' : it.q, it.say, it.passage, it.answer, (it.options || []).join(''), (it.words || []).join('')];
    if (it.dir === 'zh-en') zhParts.splice(3, 1);
    if (it.dir === 'en-zh') zhParts.splice(0, 1);
    (it.qs || []).forEach(function (q) { zhParts.push(q.fixedQ ? '' : q.q, (q.options || []).join('')); });
    it.bad = badChars(zhParts.filter(Boolean).join(''));
    return it;
  }

  async function makeExercises(useAI) {
    if (!cart.length) return toast(L('词汇篮是空的。'));
    var types = EXT.filter(function (t) { return exCfg.on[t[0]]; });
    if (!types.length) return toast(L('请至少选一种题型。'));
    if (useAI && !aiKey()) { toast(L('AI 生成需要 API key。')); return openAi(); }
    var run = ++exRun, t0 = Date.now();
    exData = { ai: useAI, sections: types.map(function (t) { return { type: t[0], items: [], status: 'wait' }; }) };
    renderExAll();
    if (!useAI) {
      exData.sections.forEach(function (s) { s.items = balance(LOCAL[s.type](exCfg.n[s.type]).map(function (it) { return normalize(it, s.type); })); s.status = 'done'; });
      renderExAll(); $('exStat').textContent = L('本地生成') + ' · ' + (Date.now() - t0) + ' ms';
      return;
    }
    $('exStat').textContent = L('AI 生成中…');
    var timer = setInterval(function () { if (run !== exRun) return clearInterval(timer); $('exStat').textContent = L('AI 生成中…') + ' ' + ((Date.now() - t0) / 1000).toFixed(0) + ' ' + L('秒'); }, 1000);
    await Promise.all(exData.sections.map(function (s, i) { return aiSection(s, i, run); }));
    clearInterval(timer);
    if (run === exRun) {
      var bad = exData.sections.reduce(function (a, s) { return a + s.items.filter(function (it) { return it.bad && it.bad.length; }).length; }, 0);
      $('exStat').textContent = L('AI 完成') + ' · ' + ((Date.now() - t0) / 1000).toFixed(1) + ' ' + L('秒') + (bad ? ' · ' + L('{n} 题含超纲字（已标出）', { n: bad }) : '');
    }
  }
  async function aiSection(s, i, run) {
    if (s.type === 'match') { s.items = LOCAL.match(exCfg.n.match).map(function (it) { return normalize(it, 'match'); }); s.status = 'done'; renderSection(i); return; }
    s.status = 'run'; s.items = []; renderSection(i);
    var n = exCfg.n[s.type];
    var user = 'Task: ' + s.type + '\nTarget words: ' + cart.join('、') + '\nNumber of ' + (s.type === 'read' ? 'passages' : 'items') + ': ' + n +
      (s.type === 'translate' ? '\nDirection: ' + (exCfg.dir === 'mix' ? 'mix zh-en and en-zh about half and half' : exCfg.dir) : '') +
      (exCfg.note ? '\nTeacher\'s requests: ' + exCfg.note : '') +
      '\nWrite exactly ' + n + ' JSON lines of type "' + s.type + '".';
    var p = lineParser(function (o) { if (run !== exRun) return; s.items.push(normalize(o, s.type)); renderSection(i); });
    try {
      var res = await aiText({ user: user, maxTokens: s.type === 'read' ? 6000 : 4000, onText: function (t) { if (run === exRun) p.push(t); } });
      if (run !== exRun) return;
      var final = parseLines(res.text);
      if (final.length) s.items = final.map(function (o) { return normalize(o, s.type); });
      /* 有问题的题（超纲字、选项重复、录音里没有答案……）：告诉 AI 原因，让它重写这几题，只重写一次 */
      var badIdx = s.items.map(function (it, k) { return (it.bad && it.bad.length) || it.fix ? k : -1; }).filter(function (k) { return k >= 0; });
      if (badIdx.length) {
        s.fixing = badIdx.length; renderSection(i);
        var why = badIdx.map(function (k) { var it = s.items[k], o = {}; ['type', 'say', 'q', 'options', 'answer', 'passage', 'qs', 'words', 'dir', 'en'].forEach(function (f) { if (it[f] != null) o[f] = it[f]; });
          return JSON.stringify(o) + '\n  problem: ' + [it.bad && it.bad.length ? 'uses characters that are not in the HSK1 list: ' + it.bad.join(' ') : '', it.fix].filter(Boolean).join('; '); }).join('\n');
        try {
          var res2 = await aiText({ user: user + '\n\nThese items have problems. Write ' + badIdx.length + ' NEW replacement JSON lines (same type, different content), fixing every problem:\n' + why, maxTokens: 3000 });
          if (run !== exRun) return;
          var fixed = parseLines(res2.text).map(function (o) { return normalize(o, s.type); });
          badIdx.forEach(function (k, j) { var nw = fixed[j], old = s.items[k]; if (nw && (!nw.fix && nw.bad.length <= old.bad.length)) s.items[k] = nw; });
        } catch (e) {}
        s.fixing = 0;
      }
      balance(s.items);
      s.status = 'done';
    } catch (e) { if (run !== exRun) return; console.error(e); s.status = 'error'; s.err = aiError(e); }
    renderSection(i);
  }
  /* 正确答案的位置轮流放在 A、B、C、D（每 4 题一轮，顺序打乱），不会总是同一个字母 */
  function balance(items) {
    var slots = [];
    function next() { if (!slots.length) slots = shuffle([0, 1, 2, 3]); return slots.pop(); }
    function place(o) {
      if (!o.options || o.options.length < 2) return;
      var ans = String(o.answer), k = o.options.indexOf(ans); if (k < 0) return;
      var rest = shuffle(o.options.filter(function (x, j) { return j !== k; })), pos = next() % o.options.length;
      rest.splice(pos, 0, ans); o.options = rest;
    }
    items.forEach(function (it) { if (it.qs) it.qs.forEach(place); else place(it); });
    return items;
  }
  function retrySection(i) { var s = exData && exData.sections[i]; if (s) aiSection(s, i, exRun); }

  var CN = '一二三四五六七八九十';
  function secHead(s, i) { var t = EXT.filter(function (x) { return x[0] === s.type; })[0]; return '<h3>' + CN[i] + '、' + t[1] + ' <small>' + t[2] + '</small></h3>'; }
  function renderExAll() {
    var out = $('exOut');
    out.innerHTML = '<div class="ws-head"><b>' + esc(deck.title || 'HSK1 练习') + '</b><span>姓名：＿＿＿＿＿＿　日期：＿＿＿＿＿</span></div>' +
      exData.sections.map(function (s, i) { return '<section class="exsec" id="exs' + i + '"></section>'; }).join('');
    exData.sections.forEach(function (s, i) { renderSection(i); });
    out.classList.toggle('show-ans', $('exAns').checked);
  }
  function renderSection(i) {
    var s = exData.sections[i], el = $('exs' + i); if (!el) return;
    var h = secHead(s, i);
    if (s.type === 'match') h += s.items.map(matchHTML).join('');
    else h += '<ol class="items">' + s.items.map(itemHTML).join('') + '</ol>';
    if (s.status === 'run') h += '<p class="loading"><i></i> ' + (s.fixing ? L('AI 正在重写 {n} 道有问题的题…', { n: s.fixing }) : s.items.length ? L('AI 正在写（已完成 {n} 题）', { n: s.items.length }) : L('AI 正在写…')) + '</p>';
    if (s.status === 'error') h += '<p class="err">' + esc(s.err) + ' <button class="btn ghost sm" data-act="sec-retry" data-s="' + i + '">' + L('重试') + '</button></p>';
    el.innerHTML = h;
  }
  function optsHTML(opts, ans) {
    return '<div class="eopts">' + opts.map(function (o, k) { return '<button class="eopt" data-ok="' + (o === String(ans) ? 1 : 0) + '">' + 'ABCD'[k] + '. ' + esc(o) + '</button>'; }).join('') + '</div>';
  }
  function ansLetter(it) { var k = (it.options || []).indexOf(String(it.answer)); return k >= 0 ? 'ABCD'[k] + '. ' : ''; }
  function flags(it) { return (it.bad && it.bad.length ? '<span class="flag">' + L('超纲字：') + esc(it.bad.join(' ')) + '</span>' : '') + (it.warn ? '<span class="flag">' + esc(L(it.warn)) + '</span>' : ''); }
  function itemHTML(it) {
    var h = '<li class="item">';
    if (it.type === 'blank') h += '<div class="eq zh">' + esc(String(it.q).replace(/\s+/g, '')) + '</div>' + (it.en ? '<div class="hint-en">' + esc(it.en) + '</div>' : '') + optsHTML(it.options || [], it.answer) + '<div class="ans">答案：' + ansLetter(it) + esc(it.answer) + '</div>';
    else if (it.type === 'listen') h += '<div class="eq"><button class="say-btn" data-say="' + esc(it.say) + '" title="' + L('播放') + '">' + ICON_PLAY + '</button><button class="say-btn slow" data-say="' + esc(it.say) + '" data-rate="0.55" title="' + L('慢速') + '">慢</button> <span class="zh">' + esc(it.q) + '</span></div>' + optsHTML(it.options || [], it.answer) + '<div class="ans">答案：' + ansLetter(it) + esc(it.answer) + '<br>录音：' + esc(it.say) + '</div>';
    else if (it.type === 'translate') h += '<div class="eq"><span class="dir">' + (it.dir === 'en-zh' ? '英→中' : '中→英') + '</span> <span class="' + (it.dir === 'en-zh' ? '' : 'zh') + '">' + esc(it.q) + '</span></div><div class="wline"></div><div class="ans">参考答案：' + esc(it.answer) + (it.py ? '<br>' + esc(it.py) : '') + '</div>';
    else if (it.type === 'read') h += '<div class="passage zh">' + esc(it.passage) + '</div>' + (it.py ? '<div class="ans">' + esc(it.py) + (it.en ? '<br>' + esc(it.en) : '') + '</div>' : '') + '<ol class="subq">' + (it.qs || []).map(function (q) { return '<li><div class="eq zh">' + esc(q.q) + '</div>' + optsHTML(q.options || [], q.answer) + '<div class="ans">答案：' + esc(q.answer) + '</div></li>'; }).join('') + '</ol>';
    else if (it.type === 'order') h += '<div class="chips">' + (it.shuffled || it.words || []).map(function (w) { return '<span class="chip zh">' + esc(w) + '</span>'; }).join('') + '</div><div class="wline"></div><div class="ans">答案：' + esc(it.answer) + (it.en ? ' · ' + esc(it.en) : '') + '</div>';
    return h + flags(it) + '</li>';
  }
  function matchHTML(it) {
    var right = shuffle(it.pairs.map(function (p, i) { return i; }));
    return '<p class="hint-en">把汉字和对应的拼音、意思连起来。Match each word with its pinyin and meaning.</p><div class="match"><ol class="ml">' + it.pairs.map(function (p) { return '<li class="zh">' + esc(p[0]) + '</li>'; }).join('') + '</ol><ol class="mr" type="A">' +
      right.map(function (k) { return '<li>' + esc(it.pairs[k][1]) + ' — ' + esc(it.pairs[k][2]) + '</li>'; }).join('') + '</ol></div><div class="ans">答案：' + it.pairs.map(function (p, i) { return (i + 1) + '–' + 'ABCDEFGHIJ'[right.indexOf(i)]; }).join('　') + '</div>';
  }
  function exPlain() {
    if (!exData) return '';
    var L = [deck.title || 'HSK1 练习', ''], A = ['', '答案 Answers'];
    exData.sections.forEach(function (s, i) {
      var t = EXT.filter(function (x) { return x[0] === s.type; })[0];
      L.push(CN[i] + '、' + t[1] + ' ' + t[2]); A.push(CN[i] + '、' + t[1]);
      s.items.forEach(function (it, k) {
        var n = (k + 1) + '. ', op = it.options ? '   ' + it.options.map(function (o, j) { return 'ABCD'[j] + '. ' + o; }).join('   ') : '';
        if (s.type === 'blank') { L.push(n + it.q.replace(/ /g, '') + (it.en ? '  (' + it.en + ')' : ''), op); A.push(n + ansLetter(it) + it.answer); }
        else if (s.type === 'listen') { L.push(n + '（听录音）' + it.q, op); A.push(n + ansLetter(it) + it.answer + '  录音：' + it.say); }
        else if (s.type === 'translate') { L.push(n + it.q, '   ________________________'); A.push(n + it.answer); }
        else if (s.type === 'read') { L.push(n + it.passage); (it.qs || []).forEach(function (q, j) { L.push('   (' + (j + 1) + ') ' + q.q, '      ' + (q.options || []).map(function (o, m) { return 'ABCD'[m] + '. ' + o; }).join('   ')); A.push(n + '(' + (j + 1) + ') ' + q.answer); }); }
        else if (s.type === 'order') { L.push(n + (it.shuffled || it.words).join(' / '), '   ________________________'); A.push(n + it.answer); }
        else if (s.type === 'match') { var right = it.pairs.map(function (p) { return p[1] + ' — ' + p[2]; }); L.push(it.pairs.map(function (p, j) { return (j + 1) + '. ' + p[0]; }).join('   ')); L.push(right.map(function (r, j) { return 'ABCDEFGHIJ'[j] + '. ' + r; }).join('   ')); A.push('（见网页教师版）'); }
      });
      L.push('');
    });
    return L.concat(A).join('\n');
  }
  function copyEx() {
    if (!exData) return toast(L('还没有练习。'));
    var txt = exPlain();
    (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { toast(L('已复制（题目 + 答案），可以粘贴到 Word。')); }, function () {
      var ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast(L('已复制。')); } catch (e) { toast(L('复制失败。')); } ta.remove();
    });
  }
  function printEx() {
    if (!exData) return toast(L('还没有练习。'));
    document.body.classList.add('print-ex');
    var done = function () { document.body.classList.remove('print-ex'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    window.print();
  }

  /* =====================================================================
     8. 教学助手（聊天）：根据老师选的词（词汇篮或当前词）给教学建议；用「AI 设置」里的同一个 key
     ===================================================================== */
  var chat = { msgs: store.get('h1ref-chat', []), scope: 'cart', busy: null };
  /* 建议问题跟界面语言走：教学助手会用提问的语言回答 */
  var CHAT_CHIPS = L.lang === 'en' ? [
    'Plan a 45-minute lesson for these words (BOPPPS)',
    'Suggest 3 classroom games for these words',
    'Teaching difficulties and common student errors for these words',
    'Which similar words are easily confused with these? How do I explain the difference?',
    'Introduce these words through one everyday situation',
    'Write a short dialogue using these words (with pinyin)'
  ] : L.lang === 'vi' ? [
    'Thiết kế một tiết học 45 phút cho những từ này (BOPPPS)',
    'Gợi ý 3 trò chơi trên lớp cho những từ này',
    'Điểm khó khi dạy và lỗi học sinh hay mắc với những từ này',
    'Những từ này dễ nhầm với từ nào? Giảng sự khác nhau thế nào cho rõ?',
    'Dẫn nhập những từ này qua một tình huống đời thường',
    'Viết một đoạn hội thoại ngắn dùng những từ này (kèm pinyin)'
  ] : [
    '为这些词设计一节 45 分钟的课（BOPPPS）',
    '推荐 3 个适合这些词的课堂游戏',
    '这些词的教学难点和学生常见错误',
    '这些词和哪些近义词容易混？怎么讲清楚区别',
    '用一个生活情境把这些词串起来导入',
    '写一段用这些词的简单对话（带拼音）',
    'Gợi ý cách dạy những từ này cho học viên mới bắt đầu'
  ];
  var fab = document.createElement('button');
  fab.className = 'chat-fab'; fab.id = 'chatFab'; fab.title = L('教学助手：按你选的词给教学建议');
  fab.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M4 5h16v11H9l-5 4V5z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M8 9.5h8M8 12.5h5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg><span>' + L('教学助手') + '</span>';
  document.body.appendChild(fab);
  var panel = document.createElement('aside');
  panel.className = 'chat'; panel.id = 'chatPanel'; panel.hidden = true;
  panel.innerHTML =
    '<header class="chat-head"><div><b>' + L('教学助手') + '</b><small>' + L('Teaching assistant · 按你选的词给建议') + '</small></div><span class="sp"></span>' +
    '<button class="chat-ic" data-chat="new" title="' + L('新对话') + '">↺</button><button class="chat-ic" data-chat="close" title="' + L('关闭') + '">✕</button></header>' +
    '<div class="chat-ctx"><div class="seg"><button data-scope="cart">' + L('词汇篮') + ' <b id="chatCartN"></b></button><button data-scope="word">' + L('当前词') + '</button></div><div class="chat-words" id="chatWords"></div></div>' +
    '<div class="chat-log" id="chatLog"></div>' +
    '<div class="chat-chips" id="chatChips"></div>' +
    '<form class="chat-in" id="chatForm"><textarea id="chatText" rows="2" placeholder="' + L('问问怎么教这些词…（中文 / Tiếng Việt / English 都可以）') + '"></textarea>' +
    '<button type="submit" class="btn" id="chatSend">' + L('发送') + '</button></form>';
  document.body.appendChild(panel);

  function chatWords() {
    if (chat.scope === 'cart' && cart.length) return cart.slice(0, 30);
    return current ? [current] : (cart.length ? cart.slice(0, 30) : []);
  }
  function paintChatCtx() {
    if (!cart.length && chat.scope === 'cart') chat.scope = 'word';
    $('chatCartN').textContent = cart.length;
    panel.querySelectorAll('[data-scope]').forEach(function (b) { b.classList.toggle('on', b.dataset.scope === chat.scope); });
    var ws = chatWords();
    $('chatWords').innerHTML = ws.length ? ws.map(function (w) { return '<span lang="zh">' + esc(w) + '</span>'; }).join('') + (chat.scope === 'cart' ? '<button class="chat-link" data-chat="cart">' + L('编辑词汇篮') + '</button>' : '') : '<em>' + L('还没有选词：把词加入词汇篮，或打开一个词的页面。') + '</em>';
  }
  function chatSystem() {
    var ws = chatWords();
    var info = ws.map(function (w) {
      var r = LIST[IDX[w]], d = WORDS[w], parts = [w + ' ' + r[1] + '（' + (d && d.zh ? d.zh.slice(0, 2).join('；') : r[3]) + ' / ' + (d && d.en ? d.en.slice(0, 2).join('; ') : r[3]) + '）'];
      /* 网站里已经审核过的资料全部给 AI（教学要点、常见错误带原因），让它以这些为准 */
      if (d && d.teach && d.teach.length) parts.push('教学要点：' + d.teach.map(function (t) { return t.h + '——' + t.p; }).join('；'));
      if (d && d.bop && d.bop.b) parts.push('网站导入：' + d.bop.b);
      if (d && d.act && d.act.length) parts.push('网站活动：' + d.act.map(function (a) { return (a.tag ? a.tag + '·' : '') + a.name + (a.how ? '（' + a.how + '）' : ''); }).join('；'));
      if (d && d.err && d.err.length) parts.push('常见错误：' + d.err.map(function (e) { return '✗' + e.x + ' → ✓' + e.v + (e.why ? '（' + e.why + '）' : ''); }).join('；'));
      if (d && d.use && d.use.length) parts.push('搭配：' + d.use.slice(0, 4).join('；'));
      synGroupsFor([w]).forEach(function (g) { parts.push('近义辨析（' + g.rows.map(function (x) { return x.w; }).join('/') + '）：' + g.key + (g.errs.length ? ' 易错：' + g.errs.map(function (e) { return '✗' + e.x + ' → ✓' + e.v; }).join('；') : '')); });
      return '### ' + w + '\n' + parts.join('\n');
    }).join('\n\n');
    return [
      '你是“HSK1 教学参考”网站里的教学助手，帮助中文老师给零基础学生上 HSK 3.0 一级的课。',
      '规则：',
      '1. 用老师提问所用的语言回答（越南语就用越南语，中文就用中文，英文就用英文）。课堂用的中文例句、对话后面附拼音。',
      '2. 建议要具体、能直接用在课堂上：步骤、时间、教具、板书、老师怎么问、学生做什么、怎么检查。',
      '3. 给学生看的中文例句和对话只用 HSK1 词汇（见下面词表），句子短、简单、自然。不要用词表以外的词（例如用“那儿”，不用“那边”）。',
      '4. 下面每个词的资料（教学要点、常见错误及原因、导入、活动）是网站审核过的，以它们为准：讲语法点和常见错误时，优先直接使用这些内容，可以换说法，但不要改掉原意。可以补充新的课堂活动和练习，但不要自己编新的“常见错误”。',
      '5. 讲到多个词时，每个词单独一个小标题，不要把两个词放在同一节里；某个错误属于哪个词、哪类问题（语序、搭配、词义、位置“在/是”、方向“来/去”等）要说准确。',
      '6. 写完后自己检查：每个 ✗ 句确实是错的，✓ 句确实是对的、自然的；拼音带声调，和词表一致；中文只用 HSK1 词。',
      '7. 回答简洁，用 Markdown（小标题、列表、粗体）。不要长篇理论。',
      '8. 与中文教学无关的问题，礼貌地把话题拉回到备课上。',
      '',
      ws.length ? '老师现在要教的词（' + ws.length + ' 个）：\n' + info : '老师还没有选词；可以先请老师说明要教哪些词。',
      '',
      'HSK1 词表（词|拼音；例句只用这些词，拼音以此为准）：' + LIST.map(function (r) { return r[0] + '|' + r[1]; }).join('、')
    ].join('\n');
  }
  function md(src) {
    var lines = esc(src).split('\n'), out = [], list = null, table = null, pre = null;
    function inl(t) { return t.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<i>$2</i>'); }
    function close() { if (list) { out.push('</' + list + '>'); list = null; } if (table) { out.push('<table>' + table.join('') + '</table>'); table = null; } }
    lines.forEach(function (l) {
      var m;
      /* ``` 代码块（板书）：原样显示，去掉空行 */
      if (/^\s*```/.test(l)) { if (pre) { out.push('<pre class="board">' + pre.join('\n') + '</pre>'); pre = null; } else { close(); pre = []; } return; }
      if (pre) { if (/\S/.test(l)) pre.push(l); return; }
      if (/^\s*\|.*\|\s*$/.test(l)) {
        if (/^\s*\|[\s:|-]+\|\s*$/.test(l)) return;
        if (!table) { close(); table = []; }
        table.push('<tr>' + l.trim().replace(/^\||\|$/g, '').split('|').map(function (c) { return '<td>' + inl(c.trim()) + '</td>'; }).join('') + '</tr>');
        return;
      }
      if ((m = l.match(/^\s*#{1,6}\s+(.*)$/))) { close(); out.push('<h4>' + inl(m[1]) + '</h4>'); }
      else if ((m = l.match(/^\s*[-*•]\s+(.*)$/))) { if (list !== 'ul') { close(); out.push('<ul>'); list = 'ul'; } out.push('<li>' + inl(m[1]) + '</li>'); }
      else if ((m = l.match(/^\s*\d+[.)、]\s*(.*)$/))) { if (list !== 'ol') { close(); out.push('<ol>'); list = 'ol'; } out.push('<li>' + inl(m[1]) + '</li>'); }
      else if (/^\s*(-{3,}|\*{3,})\s*$/.test(l)) { close(); out.push('<hr>'); }
      else if (/^\s*$/.test(l)) close();
      else { close(); out.push('<p>' + inl(l) + '</p>'); }
    });
    close(); if (pre) out.push('<pre class="board">' + pre.join('\n') + '</pre>'); return out.join('');
  }
  function renderChat() {
    var log = $('chatLog');
    if (!chat.msgs.length) {
      log.innerHTML = '<div class="chat-hello"><b>' + L('你好！我是教学助手。') + '</b><p>' + L('先在上面选好要教的词（词汇篮或当前词），再问我怎么教，或点下面的建议。我会参考网站里每个词的导入、活动和易错点。') + '</p>' + (aiKey() ? '' : '<p class="warn">' + L('还没有 API key：点 {b} 粘贴硅基流动或 Gemini 的 key 即可。', { b: '<button class="chat-link" data-chat="ai">' + L('AI 设置') + '</button>' }) + '</p>') + '</div>';
    } else {
      log.innerHTML = chat.msgs.map(function (m, i) {
        if (m.role === 'user') return '<div class="msg me">' + esc(m.content).replace(/\n/g, '<br>') + '</div>';
        var done = m.content && !m.err && !(chat.busy && i === chat.msgs.length - 1), bad = done ? exampleBad(m.content) : [];
        return '<div class="msg ai' + (m.err ? ' err' : '') + '">' + (m.content ? md(m.content) : '<span class="dots"><i></i><i></i><i></i></span>') +
          (bad.length ? '<p class="chat-warn">⚠ ' + L('例句里有 HSK1 以外的字：<b>{c}</b>（给学生用之前请改一下）', { c: esc(bad.join(' ')) }) + '</p>' : '') +
          (done ? '<button class="chat-copy" data-copy="' + i + '">' + L('复制') + '</button>' : '') + '</div>';
      }).join('');
    }
    $('chatChips').innerHTML = CHAT_CHIPS.map(function (c) { return '<button data-chip>' + esc(c) + '</button>'; }).join('');
    $('chatSend').textContent = L(chat.busy ? '停止' : '发送');
    $('chatSend').classList.toggle('stop', !!chat.busy);
    log.scrollTop = log.scrollHeight;
  }
  /* 找出回答里给学生用的中文例句（引号里的、✓ 后面的），检查有没有 HSK1 以外的字；✗ 错句不查 */
  function exampleBad(text) {
    var segs = [], re = /([✗✓×√]?)\s*[“"「『]([^”"」』\n]{2,60})[”"」』]/g, m;
    while ((m = re.exec(text))) { var before = text.slice(Math.max(0, m.index - 3), m.index + m[1].length); if (!/[✗×]/.test(before)) segs.push(m[2]); }
    (text.match(/[✓√]\s*([^\s→“"「（(|]{2,40})/g) || []).forEach(function (s) { segs.push(s.replace(/^[✓√]\s*/, '')); });
    return badChars(segs.join('').replace(/小月|小白/g, ''));
  }
  function saveChat() { store.set('h1ref-chat', chat.msgs.filter(function (m) { return m.content && !m.err; }).slice(-30)); }
  function openChat() { panel.hidden = false; document.body.classList.add('chat-open'); paintChatCtx(); renderChat(); setTimeout(function () { $('chatText').focus(); }, 50); }
  function closeChat() { panel.hidden = true; document.body.classList.remove('chat-open'); }
  async function sendChat(text) {
    text = (text || '').trim(); if (!text || chat.busy) return;
    if (!aiKey()) { toast(L('请先在「AI 设置」里粘贴 API key。')); return openAi(); }
    chat.msgs.push({ role: 'user', content: text });
    var reply = { role: 'assistant', content: '' }; chat.msgs.push(reply);
    var ctl = new AbortController(); chat.busy = ctl; renderChat();
    var history = chat.msgs.slice(0, -1).filter(function (m) { return m.content && !m.err; }).slice(-12).map(function (m) { return { role: m.role, content: m.content }; });
    var t = 0;
    try {
      var res = await aiText({ system: chatSystem(), messages: history, maxTokens: 3000, signal: ctl.signal, onText: function (d) { reply.content += d; clearTimeout(t); t = setTimeout(renderChat, 40); } });
      if (res && res.text && res.text.length >= reply.content.length) reply.content = res.text;
      if (!reply.content) { reply.content = L(ctl.signal.aborted ? '（已停止）' : 'AI 没有返回内容，请再试一次。'); reply.err = !ctl.signal.aborted; }
    } catch (e) {
      if (!(e && e.code === 'aborted')) { reply.content = (reply.content ? reply.content + '\n\n' : '') + '⚠ ' + aiError(e); reply.err = true; }
      else if (!reply.content) reply.content = L('（已停止）');
    }
    chat.busy = null; clearTimeout(t); saveChat(); renderChat();
  }
  fab.addEventListener('click', function () { if (panel.hidden) openChat(); else closeChat(); });
  panel.addEventListener('click', function (e) {
    var el = e.target.closest('button'); if (!el) return;
    if (el.dataset.scope) { chat.scope = el.dataset.scope; return paintChatCtx(); }
    if (el.hasAttribute('data-chip')) return sendChat(el.textContent);
    if (el.dataset.copy) { var txt = chat.msgs[+el.dataset.copy].content; (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { toast(L('已复制。')); }, function () { toast(L('复制失败。')); }); return; }
    var a = el.dataset.chat;
    if (a === 'close') return closeChat();
    if (a === 'new') { if (chat.busy) chat.busy.abort(); chat.msgs = []; saveChat(); return renderChat(); }
    if (a === 'cart') { closeChat(); return openStudio('cart'); }
    if (a === 'ai') return openAi();
  });
  $('chatForm').addEventListener('submit', function (e) {
    e.preventDefault();
    if (chat.busy) { chat.busy.abort(); return; }
    var ta = $('chatText'), v = ta.value; ta.value = ''; sendChat(v);
  });
  $('chatText').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('chatForm').requestSubmit(); } });
  document.addEventListener('h1:render', function () { if (!panel.hidden) paintChatCtx(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden && !$('aiDlg').open && !showEl && studio.hidden) closeChat(); });
  $('aiDlg').addEventListener('close', function () { if (!panel.hidden) renderChat(); });

  paintCounts();
  window.H1studio = { open: openStudio, cart: function () { return cart.slice(); }, chat: openChat, aiPart: function (k) { return ensureAi(k, true); } };
})();
