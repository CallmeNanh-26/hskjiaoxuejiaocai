/* 选择模式：教师模式（index.html）/ 学生模式（student.html）。
   - 第一次打开（没有记住的模式）时弹出选择框；选择记在 localStorage h1-mode。
   - 记住的是学生模式、链接里又没有指定某个词（#/词）时，直接转到学生端。
   - ?mode=teacher / ?mode=student 可以强制指定（发链接给别人时用）。
   - 顶栏加「教师 | 学生」切换，以及给学生的「作业码」生成器。
   放在 i18n.js 后面加载。 */
(function () {
  'use strict';
  var L = window.L || function (s, v) { return v ? s.replace(/\{(\w+)\}/g, function (m, k) { return v[k] != null ? v[k] : m; }) : s; };
  if (L.add) L.add({
    '选择模式': ['Choose a mode', 'Chọn chế độ'],
    '这个网站有两种用法，选一个开始。以后可以在右上角随时切换。': ['This site can be used in two ways. Pick one to start; you can switch any time at the top right.', 'Trang này có hai cách dùng, hãy chọn một để bắt đầu. Sau này có thể đổi bất cứ lúc nào ở góc trên bên phải.'],
    '教师模式': ['Teacher mode', 'Chế độ giáo viên'],
    '学生模式': ['Student mode', 'Chế độ học viên'],
    '查词备课、做课件和练习、AI 教学助手、课堂游戏。': ['Look up words, prepare lessons, make slides and exercises, AI teaching assistant, classroom games.', 'Tra từ soạn bài, làm slide và bài tập, trợ lý AI, trò chơi trên lớp.'],
    '按课学 300 个词、分层练习、错词本、作业、学习报告。': ['Learn the 300 words lesson by lesson, levelled practice, mistake book, homework, progress report.', 'Học 300 từ theo bài, luyện tập theo cấp độ, sổ từ sai, bài tập về nhà, báo cáo tiến độ.'],
    '教师': ['Teacher', 'Giáo viên'],
    '学生': ['Student', 'Học viên'],
    '切换模式': ['Switch mode', 'Đổi chế độ'],
    '作业码': ['Homework code', 'Mã bài tập'],
    '给学生布置作业': ['Give students homework', 'Giao bài tập cho học viên'],
    '学生在学生模式的「我的作业」里输入作业码，或直接打开下面的链接，就能领取这份作业。成绩只保存在学生自己的设备上。': ['Students enter the code under "My homework" in student mode, or simply open the link below. Scores are saved only on the student\'s own device.', 'Học viên nhập mã ở mục "Bài tập của tôi" trong chế độ học viên, hoặc mở thẳng đường link bên dưới. Điểm chỉ lưu trên thiết bị của học viên.'],
    '课次': ['Lesson', 'Bài'],
    '题数': ['Questions', 'Số câu'],
    '截止日期': ['Due date', 'Hạn nộp'],
    '第 {n} 课': ['Lesson {n}', 'Bài {n}'],
    '学生链接': ['Student link', 'Link cho học viên'],
    '复制作业码': ['Copy code', 'Sao chép mã'],
    '复制链接': ['Copy link', 'Sao chép link'],
    '已复制': ['Copied', 'Đã sao chép'],
    '关闭': ['Close', 'Đóng']
  });

  var KEY = 'h1-mode';
  function get() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function set(m) { try { localStorage.setItem(KEY, m); } catch (e) {} }
  var q = /[?&]mode=(teacher|student)\b/.exec(location.search);
  if (q) set(q[1]);
  var mode = get();
  if (mode === 'student' && !q && !location.hash.replace(/^#\/?/, '')) { location.replace('student.html'); return; }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function goStudent() { set('student'); location.href = 'student.html'; }

  /* ---------- 顶栏：教师 | 学生 + 作业码 ---------- */
  function mountSwitch() {
    var top = document.querySelector('.top'); if (!top || document.getElementById('modeSw')) return;
    var hw = document.createElement('button');
    hw.type = 'button'; hw.className = 'hw-btn'; hw.id = 'hwBtn'; hw.title = L('给学生布置作业');
    hw.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M6 3h12v18H6z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9 8h6M9 12h6M9 16h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span>' + esc(L('作业码')) + '</span>';
    hw.addEventListener('click', openHw);
    var box = document.createElement('div');
    box.className = 'mode-sw'; box.id = 'modeSw'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', L('切换模式'));
    box.innerHTML = '<a class="on" aria-current="page" title="' + esc(L('教师模式')) + '">' + esc(L('教师')) + '</a><a href="student.html" data-go="student" title="' + esc(L('学生模式')) + '">' + esc(L('学生')) + '</a>';
    box.addEventListener('click', function (e) { if (e.target.closest('[data-go="student"]')) { e.preventDefault(); goStudent(); } });
    var lang = document.getElementById('langSw');
    top.insertBefore(hw, lang); top.insertBefore(box, lang);
  }

  /* ---------- 第一次打开：选择模式 ---------- */
  function chooser() {
    var ov = document.createElement('div');
    ov.className = 'mode-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'modeTitle');
    ov.innerHTML = '<div class="mode-box"><h2 id="modeTitle">' + esc(L('选择模式')) + '</h2><p>' + esc(L('这个网站有两种用法，选一个开始。以后可以在右上角随时切换。')) + '</p>' +
      '<div class="mode-cards">' +
      '<button type="button" class="mode-card" data-m="teacher"><span class="mc-seal">教</span><b>' + esc(L('教师模式')) + '</b><small>Teacher</small><span class="mc-d">' + esc(L('查词备课、做课件和练习、AI 教学助手、课堂游戏。')) + '</span></button>' +
      '<button type="button" class="mode-card stu" data-m="student"><span class="mc-seal">学</span><b>' + esc(L('学生模式')) + '</b><small>Student</small><span class="mc-d">' + esc(L('按课学 300 个词、分层练习、错词本、作业、学习报告。')) + '</span></button>' +
      '</div></div>';
    ov.addEventListener('click', function (e) {
      var b = e.target.closest('[data-m]'); if (!b) return;
      if (b.dataset.m === 'student') return goStudent();
      set('teacher'); ov.remove();
    });
    document.body.appendChild(ov);
    var first = ov.querySelector('.mode-card'); if (first) first.focus();
  }

  /* ---------- 作业码生成器：课号-题数-截止日期 ---------- */
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function openHw() {
    if (document.getElementById('hwOv')) return;
    var d = new Date(); d.setDate(d.getDate() + 7);
    var due = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    var lessons = '', i;
    for (i = 1; i <= 30; i++) {
      var rows = (window.H1_LIST || []).slice((i - 1) * 10, i * 10);
      lessons += '<option value="' + i + '">' + esc(L('第 {n} 课', { n: i })) + (rows.length ? '（' + esc(rows[0][0]) + ' … ' + esc(rows[rows.length - 1][0]) + '）' : '') + '</option>';
    }
    var ov = document.createElement('div');
    ov.className = 'mode-ov'; ov.id = 'hwOv'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'hwTitle');
    ov.innerHTML = '<div class="mode-box hw-box"><h2 id="hwTitle">' + esc(L('给学生布置作业')) + '</h2>' +
      '<p>' + esc(L('学生在学生模式的「我的作业」里输入作业码，或直接打开下面的链接，就能领取这份作业。成绩只保存在学生自己的设备上。')) + '</p>' +
      '<div class="hw-form"><label>' + esc(L('课次')) + '<select id="hwL">' + lessons + '</select></label>' +
      '<label>' + esc(L('题数')) + '<select id="hwN"><option>6</option><option selected>10</option><option>15</option><option>20</option></select></label>' +
      '<label>' + esc(L('截止日期')) + '<input id="hwD" type="date" value="' + due + '"></label></div>' +
      '<div class="hw-out"><span>' + esc(L('作业码')) + '</span><code id="hwCode"></code><button type="button" class="hw-copy" data-copy="code">' + esc(L('复制作业码')) + '</button></div>' +
      '<div class="hw-out"><span>' + esc(L('学生链接')) + '</span><code id="hwLink"></code><button type="button" class="hw-copy" data-copy="link">' + esc(L('复制链接')) + '</button></div>' +
      '<div class="hw-foot"><button type="button" class="hw-close">' + esc(L('关闭')) + '</button></div></div>';
    document.body.appendChild(ov);
    var code = '', link = '';
    function upd() {
      var dv = ov.querySelector('#hwD').value || due;
      code = ov.querySelector('#hwL').value + '-' + ov.querySelector('#hwN').value + '-' + dv;
      link = new URL('student.html#/homework/' + code, location.href).href.replace(/\?.*?#/, '#');
      ov.querySelector('#hwCode').textContent = code;
      ov.querySelector('#hwLink').textContent = link;
    }
    ov.addEventListener('change', upd);
    ov.addEventListener('click', function (e) {
      if (e.target === ov || e.target.closest('.hw-close')) return ov.remove();
      var c = e.target.closest('[data-copy]'); if (!c) return;
      var txt = c.dataset.copy === 'code' ? code : link;
      var done = function () { var o = c.textContent; c.textContent = L('已复制'); setTimeout(function () { c.textContent = o; }, 1400); };
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(done, function () {}); else done();
    });
    ov.addEventListener('keydown', function (e) { if (e.key === 'Escape') ov.remove(); });
    upd();
    ov.querySelector('#hwL').focus();
  }

  function start() {
    mountSwitch();
    if (!mode) chooser();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
