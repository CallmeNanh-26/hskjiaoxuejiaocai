/* 界面语言：中文 / English / Tiếng Việt。
   L('中文原文', {n: 3}) → 当前语言的译文（{n} 会被替换）；找不到译文就用中文。
   只翻译老师用的界面；给学生看的内容（幻灯片、游戏、练习题、例句）保持中文。 */
(function () {
  'use strict';
  var LANGS = { zh: '中文', en: 'English', vi: 'Tiếng Việt' };
  var lang = 'zh';
  try { var s = localStorage.getItem('h1ref-lang'); if (LANGS[s]) lang = s; } catch (e) {}
  /* 链接里带 ?lang=vi / en / zh 时用它（并记住），方便把某种语言的页面发给别人 */
  var q = /[?&]lang=(zh|en|vi)\b/.exec(location.search);
  if (q) { lang = q[1]; try { localStorage.setItem('h1ref-lang', lang); } catch (e) {} }
  var D = {}, miss = {};
  function L(zh, v) {
    var s = zh;
    if (lang !== 'zh') { var e = D[zh]; if (e) s = e[lang === 'en' ? 0 : 1]; else if (!miss[zh]) { miss[zh] = 1; if (/^localhost|^127\./.test(location.hostname)) console.warn('[i18n] 缺译文：', zh); } }
    if (v) s = s.replace(/\{(\w+)\}/g, function (m, k) { return v[k] != null ? v[k] : m; });
    return s;
  }
  L.lang = lang;
  L.add = function (o) { for (var k in o) D[k] = o[k]; };
  L.set = function (l) { if (!LANGS[l] || l === lang) return; try { localStorage.setItem('h1ref-lang', l); } catch (e) {} location.reload(); };
  /* 静态 HTML：data-l（文字）、data-l-ph（placeholder）、data-l-title、data-l-aria */
  L.dom = function (root) {
    if (lang === 'zh') return;
    (root || document).querySelectorAll('[data-l],[data-l-ph],[data-l-title],[data-l-aria]').forEach(function (el) {
      if (el.dataset.l != null) el.innerHTML = L(el.dataset.l || el.innerHTML.trim());
      if (el.dataset.lPh != null) el.placeholder = L(el.placeholder);
      if (el.dataset.lTitle != null) el.title = L(el.title);
      if (el.dataset.lAria != null) el.setAttribute('aria-label', L(el.getAttribute('aria-label')));
    });
  };
  /* 词义：越南语模式用 data/vi.js；英语、中文模式用英文 */
  L.gloss = function (row) { var v = lang === 'vi' && window.H1_VI && H1_VI[row[0]]; return v ? v[0] : row[3]; };
  L.sense = function (w, k) { var v = lang === 'vi' && window.H1_VI && H1_VI[w]; return v && v[1][k] || ''; };
  var POS_VI = { 'noun': 'danh từ', 'verb': 'động từ', 'adjective': 'tính từ', 'adverb': 'phó từ', 'numeral': 'số từ', 'measure word': 'lượng từ', 'pronoun': 'đại từ', 'particle': 'trợ từ', 'preposition': 'giới từ', 'conjunction': 'liên từ', 'interjection': 'thán từ', 'quantifier': 'số lượng từ', 'numeral-measure': 'số lượng từ', 'prefix': 'tiền tố', 'suffix': 'hậu tố', 'phrase': 'cụm từ' };
  L.pos = function (en) { return lang === 'vi' ? POS_VI[en] || en : en; };
  L.LANGS = LANGS;
  window.L = L;
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : lang;
  document.documentElement.classList.add('ui-' + lang);

  L.add({
    /* ---------- 顶栏、词表 ---------- */
    'HSK1 教学参考': ['HSK1 Teacher\'s Reference', 'HSK1 · Tài liệu giảng dạy'],
    'HSK 3.0 · Level 1 · Teacher\'s Reference': ['HSK 3.0 · Level 1 · 教学参考', 'HSK 3.0 · Cấp 1 · Dành cho giáo viên'],
    '词表': ['Word list', 'Danh sách từ'],
    '词汇表': ['Word list', 'Danh sách từ'],
    '全部': ['All', 'Tất cả'],
    '已完成': ['Done', 'Đã xong'],
    '待补充': ['To do', 'Chưa có'],
    '搜索：汉字 / pinyin / English　例：包子、baozi、cup': ['Search: hanzi / pinyin / English — e.g. 包子, baozi, cup', 'Tìm: chữ Hán / pinyin / tiếng Việt — vd: 包子, baozi, bánh bao'],
    '搜索词汇': ['Search words', 'Tìm từ'],
    '已完成 <b>{n}</b> / {t} 词': ['<b>{n}</b> / {t} words done', 'Đã xong <b>{n}</b> / {t} từ'],
    'HSK1 词表里没有找到 "{q}"': ['No HSK1 word matches "{q}"', 'Không tìm thấy "{q}" trong từ vựng HSK1'],
    '界面语言': ['Interface language', 'Ngôn ngữ giao diện'],

    /* ---------- 朗读 ---------- */
    '这句没有录音，电脑上也没有中文语音。请在系统设置里添加“中文（简体）”语音，或在「AI 设置」里使用硅基流动的 key。': ['There is no recording for this sentence and this computer has no Chinese voice. Add a "Chinese (Simplified)" voice in your system settings, or use a SiliconFlow key in "AI settings".', 'Câu này chưa có file ghi âm và máy tính cũng không có giọng đọc tiếng Trung. Hãy thêm giọng "Chinese (Simplified)" trong cài đặt hệ thống, hoặc dùng key SiliconFlow trong "Cài đặt AI".'],
    '这句没有录音，正在用词语录音拼读（可能不太自然）。': ['No recording for this sentence: playing it word by word from recorded words (may sound a little unnatural).', 'Câu này chưa có ghi âm: đang ghép từ các file ghi âm của từng từ (có thể nghe hơi thiếu tự nhiên).'],
    '此浏览器不支持朗读，请使用 Chrome 或 Edge。': ['This browser cannot read text aloud. Please use Chrome or Edge.', 'Trình duyệt này không hỗ trợ đọc. Hãy dùng Chrome hoặc Edge.'],
    '朗读': ['Listen', 'Nghe'],
    '慢速': ['Slow', 'Chậm'],
    '播放': ['Play', 'Phát'],

    /* ---------- 声调 ---------- */
    '轻声': ['Neutral tone', 'Thanh nhẹ'],
    '第一声 · 55': ['Tone 1 · 55', 'Thanh 1 · 55'],
    '第二声 · 35': ['Tone 2 · 35', 'Thanh 2 · 35'],
    '第三声 · 214': ['Tone 3 · 214', 'Thanh 3 · 214'],
    '第四声 · 51': ['Tone 4 · 51', 'Thanh 4 · 51'],
    '声母': ['Initial', 'Thanh mẫu'],
    '韵母': ['Final', 'Vận mẫu'],
    '点击听这个音节': ['Click to hear this syllable', 'Bấm để nghe âm tiết này'],
    '轻声 / 变调：点击听整个词': ['Neutral tone / tone change: click to hear the whole word', 'Thanh nhẹ / biến điệu: bấm để nghe cả từ'],

    /* ---------- 词页 ---------- */
    '超纲 · beyond HSK1': ['beyond HSK1', 'ngoài HSK1'],
    '英文简释（中文释义待补充）': ['English gloss (Chinese definition to be added)', 'Nghĩa ngắn (giải nghĩa tiếng Trung sẽ bổ sung sau)'],
    '图：': ['Image: ', 'Ảnh: '],
    '<b>这个词的教学内容还在准备中。</b><br>目前可以查看拼音、词性、英文简释、朗读和笔顺。完整内容（语音要点、例句、练习、教学建议、近反义词）会分批补充。': ['<b>Teaching content for this word is still being prepared.</b><br>For now you can see the pinyin, part of speech, short meaning, audio and stroke order. The full content (pronunciation notes, examples, practice, teaching tips, synonyms and antonyms) will be added in batches.', '<b>Nội dung giảng dạy của từ này đang được chuẩn bị.</b><br>Hiện có thể xem pinyin, từ loại, nghĩa ngắn, phát âm và thứ tự nét. Nội dung đầy đủ (lưu ý phát âm, câu ví dụ, bài tập, gợi ý giảng dạy, từ gần nghĩa và trái nghĩa) sẽ được bổ sung dần.'],
    '语音': ['Pronunciation', 'Phát âm'],
    '笔顺': ['Stroke order', 'Thứ tự nét'],
    '汉字 · 文化': ['Characters · Culture', 'Chữ Hán · Văn hóa'],
    '例句': ['Examples', 'Câu ví dụ'],
    '练习': ['Practice', 'Luyện tập'],
    'BOPPPS · 活动': ['BOPPPS · Activities', 'BOPPPS · Hoạt động'],
    '提示 · 易错': ['Tips · Errors', 'Gợi ý · Lỗi hay gặp'],
    '近义 · 辨析': ['Synonyms', 'Gần nghĩa · Phân biệt'],
    /* 词页顶部的跳转按钮：用短一点的说法，免得一行放不下 */
    'tab:语音': ['Pronunciation', 'Phát âm'],
    'tab:笔顺': ['Strokes', 'Nét viết'],
    'tab:汉字 · 文化': ['Characters', 'Chữ Hán'],
    'tab:例句': ['Examples', 'Ví dụ'],
    'tab:练习': ['Practice', 'Luyện tập'],
    'tab:BOPPPS · 活动': ['BOPPPS', 'BOPPPS'],
    'tab:提示 · 易错': ['Tips · Errors', 'Gợi ý · Lỗi'],
    'tab:近义 · 辨析': ['Synonyms', 'Gần nghĩa'],
    '拼音': ['Pinyin', 'Pinyin'],
    '意思': ['Meaning', 'Nghĩa'],
    '发音要点': ['Pronunciation points', 'Điểm cần chú ý khi phát âm'],
    '▶ 演示': ['▶ Animate', '▶ Xem mẫu'],
    '✎ 描写': ['✎ Trace', '✎ Tập viết'],
    '{c} · 共 {n} 笔': ['{c} · {n} strokes', '{c} · {n} nét'],
    '点"演示"看笔顺动画；点"描写"后用鼠标或手指在田字格里按笔顺写。': ['Click "Animate" to watch the strokes; click "Trace" and write in the grid with your mouse or finger, in stroke order.', 'Bấm "Xem mẫu" để xem hoạt hình thứ tự nét; bấm "Tập viết" rồi dùng chuột hoặc ngón tay viết vào ô theo đúng thứ tự nét.'],
    '部首与记忆方法': ['Radicals & memory tips', 'Bộ thủ và mẹo ghi nhớ'],
    '部首': ['Radical', 'Bộ thủ'],
    '结构': ['Structure', 'Cấu trúc'],
    '部件': ['Components', 'Bộ phận'],
    '文化小知识': ['Culture note', 'Kiến thức văn hóa'],
    '常用结构': ['Common patterns', 'Cấu trúc thường dùng'],
    '情境例句': ['Examples by situation', 'Câu ví dụ theo tình huống'],
    '点击例句里带虚线的词，可以跳到那个词的页面。': ['Click a word with a dotted underline to jump to its page.', 'Bấm vào từ có gạch chân chấm trong câu ví dụ để chuyển sang trang của từ đó.'],
    '练习资源': ['Practice', 'Tài liệu luyện tập'],
    '学生练习（可直接投屏做）': ['Student exercises (project them in class)', 'Bài tập cho học sinh (có thể chiếu lên màn hình)'],
    '连词成句': ['Put the words in order', 'Sắp xếp thành câu'],
    '检查': ['Check', 'Kiểm tra'],
    '重来': ['Reset', 'Làm lại'],
    '✓ 正确。': ['✓ Correct.', '✓ Đúng.'],
    '答案：': ['Answer: ', 'Đáp án: '],
    '还有词没用上。': ['Some words are not used yet.', 'Còn từ chưa dùng đến.'],
    '✗ 再试一次。': ['✗ Try again.', '✗ Thử lại nhé.'],
    '写对了！': ['Well written!', 'Viết đúng rồi!'],
    'BOPPPS 教学设计': ['BOPPPS lesson plan', 'Giáo án BOPPPS'],
    '导入': ['Bridge-in', 'Dẫn nhập'],
    '学习目标': ['Objectives', 'Mục tiêu'],
    '前测': ['Pre-assessment', 'Kiểm tra đầu giờ'],
    '参与式学习': ['Participatory learning', 'Học tập tích cực'],
    '后测': ['Post-assessment', 'Kiểm tra cuối giờ'],
    '总结': ['Summary', 'Tổng kết'],
    '约 {m}': ['≈ {m}', 'khoảng {m}'],
    '时间为这一个词的参考用时（约 20 分钟），可按课堂情况调整。': ['Times are a suggestion for teaching this one word (about 20 minutes); adjust them to your class.', 'Thời gian là gợi ý để dạy riêng từ này (khoảng 20 phút), có thể điều chỉnh theo lớp.'],
    '趣味教学活动': ['Fun classroom activities', 'Hoạt động dạy học vui'],
    '教学提示 · 易错': ['Teaching notes · Common errors', 'Gợi ý giảng dạy · Lỗi hay gặp'],
    '教学提示': ['Teaching notes', 'Gợi ý giảng dạy'],
    '易错例子': ['Common errors', 'Ví dụ lỗi hay gặp'],
    '近义词 · 反义词': ['Synonyms · Antonyms', 'Từ gần nghĩa · Từ trái nghĩa'],
    '近义词 / 易混词': ['Synonyms / easily confused words', 'Từ gần nghĩa / dễ nhầm'],
    'HSK1 范围内没有常用的近义词。': ['No common synonyms within HSK1.', 'Trong phạm vi HSK1 không có từ gần nghĩa thường dùng.'],
    '反义词 / 对应词': ['Antonyms / counterparts', 'Từ trái nghĩa / từ đối ứng'],
    '这个词没有反义词。': ['This word has no antonym.', 'Từ này không có từ trái nghĩa.'],
    '相关词（HSK1）': ['Related words (HSK1)', 'Từ liên quan (HSK1)'],
    '辨析 · 怎么区别？': ['How are they different?', 'Phân biệt · Khác nhau thế nào?'],
    '学生容易说错': ['Typical student errors', 'Học sinh hay nói sai'],
    '课堂上这样讲': ['How to explain it in class', 'Giảng trên lớp như sau'],
    '← 上一个': ['← Previous', '← Từ trước'],
    '下一个 →': ['Next →', 'Từ sau →']
  });

  L.add({
    /* ---------- 词汇篮 ---------- */
    '词汇篮': ['Word basket', 'Giỏ từ vựng'],
    '词汇篮：做课件、出练习': ['Word basket: make slides and exercises', 'Giỏ từ vựng: làm slide, ra bài tập'],
    '加入词汇篮': ['Add to basket', 'Thêm vào giỏ'],
    '已在词汇篮': ['In basket', 'Đã có trong giỏ'],
    '已加入词汇篮：{w}（共 {n} 个）': ['Added to the basket: {w} ({n} in total)', 'Đã thêm vào giỏ: {w} (tổng {n} từ)'],
    '已从词汇篮移除：{w}': ['Removed from the basket: {w}', 'Đã bỏ khỏi giỏ: {w}'],
    '课件 · 放映 / PPT': ['Slides · Present / PPT', 'Slide · Trình chiếu / PPT'],
    '练习 · 出题': ['Exercises', 'Luyện tập · Ra đề'],
    '教学助手': ['Teaching assistant', 'Trợ lý giảng dạy'],
    'AI 设置': ['AI settings', 'Cài đặt AI'],
    '选择 AI 服务，填写你自己的 API key': ['Choose an AI service and enter your own API key', 'Chọn dịch vụ AI và nhập API key của bạn'],
    '关闭': ['Close', 'Đóng'],
    '输入词语或序号添加，例：爱 爸爸 吃　或　1-20': ['Type words or numbers to add, e.g. 爱 爸爸 吃  or  1-20', 'Nhập từ hoặc số thứ tự để thêm, vd: 爱 爸爸 吃  hoặc  1-20'],
    '添加': ['Add', 'Thêm'],
    '+ 当前页的词': ['+ Word on this page', '+ Từ ở trang này'],
    '打乱顺序': ['Shuffle', 'Xáo trộn'],
    '清空': ['Clear', 'Xóa hết'],
    '用这些词做课件 →': ['Make slides with these words →', 'Làm slide với các từ này →'],
    '用这些词出练习 →': ['Make exercises with these words →', 'Ra bài tập với các từ này →'],
    '词汇篮是空的。<br>在任意词页点 <b>加入词汇篮</b>，或在上面输入词语 / 序号（如 <b>1-20</b>）。': ['The basket is empty.<br>Click <b>Add to basket</b> on any word page, or type words / numbers above (e.g. <b>1-20</b>).', 'Giỏ đang trống.<br>Bấm <b>Thêm vào giỏ</b> ở trang của từ bất kỳ, hoặc nhập từ / số thứ tự ở ô phía trên (vd: <b>1-20</b>).'],
    '上移': ['Move up', 'Lên trên'],
    '下移': ['Move down', 'Xuống dưới'],
    '移除': ['Remove', 'Bỏ ra'],
    '词汇篮是空的，先加几个词吧。': ['The basket is empty. Add some words first.', 'Giỏ đang trống, hãy thêm vài từ trước nhé.'],
    '已加入：{w}': ['Added: {w}', 'Đã thêm: {w}'],
    '{w} 已经在词汇篮里了': ['{w} is already in the basket', '{w} đã có trong giỏ rồi'],
    '清空词汇篮里的 {n} 个词？': ['Remove all {n} words from the basket?', 'Xóa hết {n} từ trong giỏ?'],
    '加入了 {n} 个词。': ['Added {n} word(s).', 'Đã thêm {n} từ.'],
    '没有新词加入。': ['No new words added.', 'Không có từ mới nào được thêm.'],
    ' 找不到：{w}': [' Not found: {w}', ' Không tìm thấy: {w}'],
    '词汇篮是空的': ['The basket is empty', 'Giỏ đang trống'],
    '词汇篮是空的。': ['The basket is empty.', 'Giỏ đang trống.'],

    /* ---------- 课件 ---------- */
    '模板': ['Template', 'Mẫu'],
    '主色': ['Accent colour', 'Màu chủ đạo'],
    '标题': ['Title', 'Tiêu đề'],
    '内容': ['Slides', 'Nội dung'],
    '例：第三课 生词': ['e.g. Lesson 3 – New words', 'vd: Bài 3 – Từ mới'],
    '▶ 网页放映': ['▶ Present in browser', '▶ Trình chiếu trên web'],
    '⬇ 下载 PPTX': ['⬇ Download PPTX', '⬇ Tải PPTX'],
    '🎮 游戏乐园': ['🎮 Games', '🎮 Khu trò chơi'],
    '点击任意一页，从这一页开始放映。': ['Click any slide to start presenting from it.', 'Bấm vào trang bất kỳ để trình chiếu từ trang đó.'],
    '自选颜色': ['Pick a colour', 'Tự chọn màu'],
    '默认': ['Default', 'Mặc định'],
    '背景、卡片、图片框都按主色自动配色': ['Background, cards and picture frames are coloured from the accent colour', 'Nền, thẻ và khung ảnh tự phối màu theo màu chủ đạo'],
    '朴物 · 新中式': ['Plain · New Chinese style', 'Mộc · Phong cách Trung Hoa mới'],
    '米色纸 · 墨色银杏 · 印章': ['Beige paper · ink ginkgo · seal', 'Giấy be · lá bạch quả màu mực · con dấu'],
    '复古小铺': ['Retro shop', 'Tiệm cổ điển'],
    '格子纸 · 红票据 · 黑条幅': ['Grid paper · red tickets · black banner', 'Giấy ô li · phiếu đỏ · băng rôn đen'],
    '暖调面板': ['Warm panels', 'Bảng màu ấm'],
    '奶油卡片 · 侧边词表 · 进度环': ['Cream cards · side word list · progress ring', 'Thẻ màu kem · danh sách từ bên cạnh · vòng tiến độ'],
    '秋日农场': ['Autumn farm', 'Nông trại mùa thu'],
    '木框 · 落叶 · 南瓜': ['Wooden frame · falling leaves · pumpkins', 'Khung gỗ · lá rơi · bí ngô'],
    '小餐馆': ['Little diner', 'Quán ăn nhỏ'],
    '红白格桌布 · 挂单卡': ['Red-and-white tablecloth · hanging order cards', 'Khăn bàn caro đỏ trắng · thẻ gọi món treo'],
    '黑板小课堂': ['Blackboard class', 'Lớp học bảng đen'],
    '黑板 · 彩色字块 · 小恐龙（小学）': ['Blackboard · colour tiles · little dinosaur (primary)', 'Bảng đen · ô chữ nhiều màu · khủng long nhỏ (tiểu học)'],
    '绿野童趣': ['Green meadow', 'Đồng xanh vui nhộn'],
    '亮色块 · 圆角卡片 · 贴纸（小学 / 初中）': ['Bright blocks · rounded cards · stickers (primary / lower secondary)', 'Mảng màu tươi · thẻ bo góc · sticker (tiểu học / THCS)'],
    '粉蓝泡泡': ['Pink & blue bubbles', 'Bong bóng hồng xanh'],
    '粉蓝配色 · 气球 · 胖胖小鸟（小学）': ['Pink-blue palette · balloons · chubby bird (primary)', 'Tông hồng xanh · bóng bay · chú chim mũm mĩm (tiểu học)'],
    '封面': ['Cover', 'Trang bìa'],
    '课堂导入（引入活动）': ['Warm-up (lead-in activity)', 'Dẫn nhập (hoạt động khởi động)'],
    '词卡（字、拼音、意思、图片）': ['Word cards (character, pinyin, meaning, picture)', 'Thẻ từ (chữ, pinyin, nghĩa, hình ảnh)'],
    '词卡上的笔顺动画': ['Stroke-order animation on word cards', 'Hoạt hình thứ tự nét trên thẻ từ'],
    '搭配 · 例句': ['Collocations · examples', 'Kết hợp từ · câu ví dụ'],
    '近义词辨析（含易错句）': ['Synonym comparison (with typical errors)', 'Phân biệt từ gần nghĩa (kèm câu sai hay gặp)'],
    '情境对话（AI 生成）': ['Situational dialogue (AI-generated)', 'Hội thoại tình huống (AI tạo)'],
    '阅读短文 + 理解题（AI 生成）': ['Short reading + questions (AI-generated)', 'Đoạn văn đọc hiểu + câu hỏi (AI tạo)'],
    '闪卡（PPT 内：看图 → 点击出答案）': ['Flashcards (in the PPT: picture → click for the answer)', 'Thẻ ghi nhớ (trong PPT: xem hình → bấm hiện đáp án)'],
    '游戏：看图说词': ['Game: name the picture', 'Trò chơi: nhìn hình nói từ'],
    '游戏：选词填空': ['Game: fill in the blank', 'Trò chơi: chọn từ điền chỗ trống'],
    '游戏：翻译挑战': ['Game: translation challenge', 'Trò chơi: thử thách dịch'],
    '游戏：读一读': ['Game: read aloud', 'Trò chơi: đọc to'],
    '游戏时间（链接到网页游戏：闯关寻宝、拔河、配对、打地鼠…）': ['Game time (links to the web games: treasure quest, tug of war, matching, whack-a-mole…)', 'Giờ trò chơi (liên kết tới trò chơi trên web: vượt ải tìm kho báu, kéo co, lật thẻ, đập chuột…)'],
    '版本 {v} · 朗读音频 {n} 条': ['Version {v} · {n} audio recordings', 'Phiên bản {v} · {n} file ghi âm'],
    ' · 本地文件模式（PPT 无法放入音频）': [' · local file mode (no audio in the PPT)', ' · chế độ file cục bộ (PPT không chèn được âm thanh)'],
    '<b>网页放映</b>：笔顺实时演示，点 🔊 朗读。<br><b>PPTX</b>：笔顺是 GIF 动图（放映时会动）；词和例句旁的 🔊 已嵌入朗读音频（神经网络语音），放映时点击播放（AI 写的对话和短文：用硅基流动的 key 时也有语音）。': ['<b>Present in browser</b>: live stroke-order animation; click 🔊 to listen.<br><b>PPTX</b>: stroke order is an animated GIF (it moves during the slideshow); the 🔊 next to words and examples has the recording embedded (neural voice): click it during the slideshow (AI-written dialogues and texts get audio too when you use a SiliconFlow key).', '<b>Trình chiếu trên web</b>: thứ tự nét chạy trực tiếp, bấm 🔊 để nghe.<br><b>PPTX</b>: thứ tự nét là ảnh động GIF (chạy khi trình chiếu); nút 🔊 cạnh từ và câu ví dụ đã gắn sẵn file đọc (giọng AI), bấm để phát khi trình chiếu (hội thoại và đoạn văn do AI viết cũng có âm thanh khi dùng key SiliconFlow).'],
    '<br><b>注意</b>：直接打开本地文件时，PPT 里放不进图片和音频；请用网站（GitHub Pages）或本地服务器打开。': ['<br><b>Note</b>: when the page is opened as a local file, pictures and audio cannot go into the PPT. Open it from the website (GitHub Pages) or a local server.', '<br><b>Lưu ý</b>: khi mở trực tiếp file trên máy, PPT không chèn được hình và âm thanh; hãy mở bằng trang web (GitHub Pages) hoặc máy chủ cục bộ.'],
    '共 {n} 页': ['{n} slides', '{n} trang'],
    '这一项需要 AI：请先在「AI 设置」里粘贴 API key。': ['This item needs AI: paste an API key in "AI settings" first.', 'Mục này cần AI: hãy dán API key trong "Cài đặt AI" trước.'],
    '情境对话': ['Dialogue', 'Hội thoại'],
    '阅读短文': ['Reading text', 'Đoạn văn đọc hiểu'],
    '{x}：需要先在「AI 设置」里填 key': ['{x}: add a key in "AI settings" first', '{x}: cần nhập key trong "Cài đặt AI" trước'],
    'AI 正在写{x}…': ['AI is writing: {x}…', 'AI đang viết: {x}…'],
    '秒': ['s', 'giây'],
    '（第 2 次）': [' (2nd try)', ' (lần 2)'],
    '用时 {n} 秒': ['Took {n} s', 'Mất {n} giây'],
    '（超纲字：{c}）': [' (beyond HSK1: {c})', ' (chữ ngoài HSK1: {c})'],
    '换一篇': ['New version', 'Viết bài khác'],
    '{x}没有生成：': ['{x} was not generated: ', 'Chưa tạo được {x}: '],
    '再试一次': ['Try again', 'Thử lại'],
    'AI 返回的格式不对': ['The AI reply was not in the expected format', 'AI trả về sai định dạng'],
    'AI 没有返回内容': ['The AI returned nothing', 'AI không trả về nội dung'],
    '等了 70 秒还没写完（AI 服务太忙）': ['Not finished after 70 seconds (the AI service is too busy)', 'Đợi 70 giây vẫn chưa viết xong (dịch vụ AI đang quá tải)'],
    '未知错误': ['Unknown error', 'Lỗi không xác định'],
    '没有 API key，这次先不加 AI 生成的页面。': ['No API key: the AI-generated slides are left out this time.', 'Chưa có API key: lần này tạm bỏ các trang do AI tạo.'],
    'AI 正在写…': ['AI is writing…', 'AI đang viết…'],
    '上一页 ←': ['Previous ←', 'Trang trước ←'],
    '下一页 →': ['Next →', 'Trang sau →'],
    '全屏': ['Full screen', 'Toàn màn hình'],
    '退出 Esc': ['Exit (Esc)', 'Thoát (Esc)'],
    'PPT 组件没有加载成功，请刷新页面。': ['The PPT tools did not load. Please refresh the page.', 'Thành phần tạo PPT chưa tải được, hãy tải lại trang.'],
    '正在生成 {i} / {n}…': ['Building {i} / {n}…', 'Đang tạo {i} / {n}…'],
    '正在打包…': ['Packing…', 'Đang đóng gói…'],
    'PPTX 已下载：{n} 页（游戏页后面各有一页答案）。': ['PPTX downloaded: {n} slides (each game slide is followed by an answer slide).', 'Đã tải PPTX: {n} trang (sau mỗi trang trò chơi có một trang đáp án).'],
    '含 {n} 段朗读音频，放映时点击 🔊 播放。': ['It contains {n} audio clips: click 🔊 during the slideshow to play them.', 'Có {n} đoạn âm thanh, bấm 🔊 khi trình chiếu để phát.'],
    ' 有 {n} 段音频没能放进去：请用网站地址打开（不要直接双击 index.html），刷新页面后再导出。': [' {n} audio clip(s) could not be added: open the site from its web address (do not double-click index.html), refresh, then export again.', ' Có {n} đoạn âm thanh không chèn được: hãy mở bằng địa chỉ trang web (đừng bấm đúp vào index.html), tải lại trang rồi xuất lại.'],
    ' 有 {n} 张图片没能放进去（请用网站版打开再导出）。': [' {n} picture(s) could not be added (open the website version and export again).', ' Có {n} hình không chèn được (hãy mở bản trên web rồi xuất lại).'],
    '导出失败：': ['Export failed: ', 'Xuất file thất bại: '],

    /* ---------- AI 设置 ---------- */
    '两步：选 AI 服务 → 粘贴 key，网页会马上检查能不能用。': ['Two steps: choose an AI service → paste the key. The page checks right away whether it works.', 'Hai bước: chọn dịch vụ AI → dán key, trang sẽ kiểm tra ngay xem dùng được không.'],
    '选 AI 服务': ['Choose an AI service', 'Chọn dịch vụ AI'],
    '粘贴 API key': ['Paste the API key', 'Dán API key'],
    '在这里粘贴 API key': ['Paste the API key here', 'Dán API key vào đây'],
    '显示 / 隐藏': ['Show / hide', 'Hiện / ẩn'],
    '在这台电脑上记住（不勾选：关掉网页就自动清除，更安全）': ['Remember on this computer (unticked: cleared automatically when the page is closed, which is safer)', 'Ghi nhớ trên máy này (không tích: tự xóa khi đóng trang, an toàn hơn)'],
    '高级：模型': ['Advanced: model', 'Nâng cao: mô hình'],
    '模型（一般不用改）': ['Model (usually no need to change)', 'Mô hình (thường không cần đổi)'],
    '删除 key': ['Delete key', 'Xóa key'],
    '再测一次': ['Test again', 'Kiểm tra lại'],
    '完成': ['Done', 'Xong'],
    '已删除这台电脑上的 key': ['The key has been deleted from this computer', 'Đã xóa key trên máy này'],
    '硅基流动 SiliconFlow': ['SiliconFlow (硅基流动)', 'SiliconFlow (硅基流动)'],
    '硅基流动': ['SiliconFlow', 'SiliconFlow'],
    'Google AI Studio（Gemini）': ['Google AI Studio (Gemini)', 'Google AI Studio (Gemini)'],
    'Gemini': ['Gemini', 'Gemini'],
    '注册（送免费额度）→ 左边「API 密钥」→ 新建密钥 → 复制': ['Sign up (free credits included) → "API 密钥" (API keys) on the left → "新建密钥" (new key) → copy', 'Đăng ký (được tặng hạn mức miễn phí) → mục "API 密钥" (API key) bên trái → "新建密钥" (tạo key mới) → sao chép'],
    '国内可直接使用': ['Works directly in mainland China', 'Dùng trực tiếp được ở Trung Quốc đại lục'],
    '用 Google 账号登录 → Create API key → 复制': ['Sign in with a Google account → Create API key → copy', 'Đăng nhập bằng tài khoản Google → Create API key → sao chép'],
    '免费；国内需要能访问 Google 的网络': ['Free; in mainland China you need a network that can reach Google', 'Miễn phí; ở Trung Quốc đại lục cần mạng truy cập được Google'],
    '正在检查 key 能不能用…': ['Checking whether the key works…', 'Đang kiểm tra key…'],
    '✓ 可以用了：': ['✓ Ready: ', '✓ Dùng được rồi: '],
    '（模型 {m}）': [' (model {m})', ' (mô hình {m})'],
    '✗ 这个 key 不能用于「{p}」：可能复制不完整、已删除，或者第 1 步选错了。': ['✗ This key does not work with {p}: it may be incomplete or deleted, or the wrong service was chosen in step 1.', '✗ Key này không dùng được cho {p}: có thể sao chép thiếu, key đã bị xóa, hoặc chọn sai dịch vụ ở bước 1.'],
    '还没有 key？': ['No key yet? ', 'Chưa có key? '],
    '点这里获取 ↗': ['Get one here ↗', 'Lấy key tại đây ↗'],
    '：': [': ', ': '],
    '🔒 key 只保存在这台电脑的浏览器里，只发送给 <b>{h}</b>（官方接口），不经过任何其他服务器；网页也被设置成不能把数据发到别的网站。': ['🔒 The key is stored only in this computer\'s browser and is sent only to <b>{h}</b> (the official API), never through any other server. The page is also set up so it cannot send data to any other site.', '🔒 Key chỉ lưu trong trình duyệt của máy này và chỉ gửi tới <b>{h}</b> (máy chủ chính thức), không qua máy chủ nào khác; trang web cũng được thiết lập để không thể gửi dữ liệu sang trang khác.'],
    '已保存 key：': ['Key saved: ', 'Đã lưu key: '],
    '请先在「AI 设置」里填写 API key。': ['Please enter an API key in "AI settings" first.', 'Hãy nhập API key trong "Cài đặt AI" trước.'],
    '请在「AI 设置 → 高级」里填写模型名称。': ['Please enter a model name in "AI settings → Advanced".', 'Hãy nhập tên mô hình trong "Cài đặt AI → Nâng cao".'],
    '请在「AI 设置 → 高级」里填写接口地址。': ['Please enter the API address in "AI settings → Advanced".', 'Hãy nhập địa chỉ API trong "Cài đặt AI → Nâng cao".'],
    'AI 没有完成这个请求，请换一种要求再试。': ['The AI did not complete this request. Try rewording it.', 'AI không hoàn thành yêu cầu này, hãy thử diễn đạt khác.'],
    '已停止。': ['Stopped.', 'Đã dừng.'],
    'API key 不对，请检查后再试。': ['The API key is not valid. Please check it and try again.', 'API key không đúng, hãy kiểm tra rồi thử lại.'],
    '硅基流动账户余额不足或还没实名认证：请到 cloud.siliconflow.cn 完成实名认证；或在「高级」里把模型改成免费的 Qwen/Qwen2.5-7B-Instruct。': ['The SiliconFlow account has no balance or has not completed real-name verification: complete it at cloud.siliconflow.cn, or switch the model under "Advanced" to the free Qwen/Qwen2.5-7B-Instruct.', 'Tài khoản SiliconFlow hết số dư hoặc chưa xác minh danh tính: hãy xác minh tại cloud.siliconflow.cn, hoặc đổi mô hình trong "Nâng cao" sang Qwen/Qwen2.5-7B-Instruct (miễn phí).'],
    '连不上 Google：国内需要能访问 Google 的网络。也可以改用「硅基流动」。': ['Cannot reach Google: in mainland China you need a network that can reach Google. You can also switch to SiliconFlow.', 'Không kết nối được Google: ở Trung Quốc đại lục cần mạng truy cập được Google. Cũng có thể chuyển sang SiliconFlow.'],
    '账户余额不足（402），请先充值。': ['Insufficient balance (402). Please top up first.', 'Số dư tài khoản không đủ (402), hãy nạp tiền trước.'],
    '这个 key 没有权限使用该模型。': ['This key is not allowed to use this model.', 'Key này không có quyền dùng mô hình này.'],
    '找不到接口或模型（404），请检查「高级」里的模型名称 / 接口地址。': ['API or model not found (404). Check the model name / API address under "Advanced".', 'Không tìm thấy API hoặc mô hình (404), hãy kiểm tra tên mô hình / địa chỉ API trong "Nâng cao".'],
    '请求太多或额度不足（429），请稍等再试。': ['Too many requests or quota used up (429). Please wait a moment and try again.', 'Quá nhiều yêu cầu hoặc hết hạn mức (429), hãy đợi một lát rồi thử lại.'],
    'AI 服务现在很忙（{s}），请稍后再试。': ['The AI service is busy right now ({s}). Please try again later.', 'Dịch vụ AI đang bận ({s}), hãy thử lại sau.'],
    '请求被拒绝（400）': ['Request rejected (400)', 'Yêu cầu bị từ chối (400)'],
    '连不上 AI：请检查网络；也可能是这个服务不允许网页直接访问，请换一个服务商。': ['Cannot reach the AI: check the network. The service may also block direct access from web pages; try another provider.', 'Không kết nối được AI: hãy kiểm tra mạng; cũng có thể dịch vụ này không cho trang web truy cập trực tiếp, hãy đổi nhà cung cấp khác.'],
    'AI 出错（{s}）': ['AI error ({s})', 'AI gặp lỗi ({s})'],

    /* ---------- 练习 ---------- */
    '题型 · 数量': ['Types · number', 'Dạng bài · số lượng'],
    '给 AI 的要求': ['Requests for the AI', 'Yêu cầu cho AI'],
    '可不填': ['optional', 'không bắt buộc'],
    '例：情境是在饭店点菜；句子再短一点；多练习“几”和“多少”。': ['e.g. Set it in a restaurant; make the sentences shorter; practise 几 and 多少 more.', 'vd: tình huống gọi món ở nhà hàng; câu ngắn hơn nữa; luyện nhiều 几 và 多少.'],
    '⚡ 快速生成': ['⚡ Quick', '⚡ Tạo nhanh'],
    '✨ AI 生成': ['✨ With AI', '✨ Tạo bằng AI'],
    '<b>快速生成</b>：用本站的例句马上出题，不需要 API key。<br><b>AI 生成</b>：用「AI 设置」里选的服务（硅基流动或 Gemini）按你的要求写新题，只用 HSK1 词；几种题型同时生成，边写边显示。用到 HSK1 以外的字会标出来。': ['<b>Quick</b>: builds questions instantly from this site\'s example sentences; no API key needed.<br><b>With AI</b>: the service chosen in "AI settings" (SiliconFlow or Gemini) writes new questions to your requests, using only HSK1 words. All types are written at the same time and appear as they are written. Characters beyond HSK1 are flagged.', '<b>Tạo nhanh</b>: ra đề ngay từ câu ví dụ có sẵn trên trang, không cần API key.<br><b>Tạo bằng AI</b>: dịch vụ đã chọn trong "Cài đặt AI" (SiliconFlow hoặc Gemini) viết câu hỏi mới theo yêu cầu của bạn, chỉ dùng từ HSK1; các dạng bài được tạo cùng lúc, viết đến đâu hiện đến đó. Chữ ngoài HSK1 sẽ được đánh dấu.'],
    '显示答案（教师版）': ['Show answers (teacher version)', 'Hiện đáp án (bản giáo viên)'],
    '复制文字': ['Copy text', 'Sao chép chữ'],
    '打印 / 存 PDF': ['Print / save PDF', 'In / lưu PDF'],
    '在左边选好题型和数量，点“快速生成”或“AI 生成”。': ['Choose question types and numbers on the left, then click "Quick" or "With AI".', 'Chọn dạng bài và số lượng ở bên trái, rồi bấm "Tạo nhanh" hoặc "Tạo bằng AI".'],
    '选词填空': ['Fill in the blank', 'Chọn từ điền chỗ trống'],
    '听力选择': ['Listening (multiple choice)', 'Nghe chọn đáp án'],
    '翻译': ['Translation', 'Dịch'],
    '阅读理解': ['Reading comprehension', 'Đọc hiểu'],
    '连线：词—拼音—意思': ['Matching: word – pinyin – meaning', 'Nối: từ – pinyin – nghĩa'],
    '短文篇数': ['Number of passages', 'Số đoạn văn'],
    '每组词数': ['Words per set', 'Số từ mỗi nhóm'],
    '题数': ['Number of questions', 'Số câu'],
    '中↔英 混合': ['Chinese ↔ English, mixed', 'Trung ↔ Anh, xen kẽ'],
    '中 → 英': ['Chinese → English', 'Trung → Anh'],
    '英 → 中': ['English → Chinese', 'Anh → Trung'],
    '阅读理解的数量 = 短文篇数；连线的数量 = 每组词数（本地生成）。': ['For reading, the number = passages; for matching, the number = words per set (always built locally).', 'Với đọc hiểu, số lượng = số đoạn văn; với bài nối, số lượng = số từ mỗi nhóm (luôn tạo tại chỗ).'],
    '请至少选一种题型。': ['Choose at least one question type.', 'Hãy chọn ít nhất một dạng bài.'],
    'AI 生成需要 API key。': ['AI generation needs an API key.', 'Tạo bằng AI cần có API key.'],
    '本地生成': ['Built locally', 'Tạo tại chỗ'],
    'AI 生成中…': ['AI is writing…', 'AI đang viết…'],
    'AI 完成': ['AI finished', 'AI đã xong'],
    '{n} 题含超纲字（已标出）': ['{n} item(s) contain characters beyond HSK1 (flagged)', '{n} câu có chữ ngoài HSK1 (đã đánh dấu)'],
    'AI 正在写（已完成 {n} 题）': ['AI is writing ({n} done)', 'AI đang viết (xong {n} câu)'],
    '重试': ['Retry', 'Thử lại'],
    '超纲字：': ['Beyond HSK1: ', 'Chữ ngoài HSK1: '],
    '听力原文是拼音，请检查': ['The listening script is in pinyin; please check it', 'Lời nghe đang là pinyin, hãy kiểm tra'],
    '选项有重复，请检查': ['Two options are the same; please check', 'Có lựa chọn bị trùng, hãy kiểm tra'],
    '录音里听不到答案，请检查': ['The answer is not in the recording; please check', 'Trong lời nghe không có đáp án, hãy kiểm tra'],
    '错误选项也出现在录音里，请检查': ['A wrong option is also in the recording; please check', 'Lựa chọn sai cũng xuất hiện trong lời nghe, hãy kiểm tra'],
    'AI 正在重写 {n} 道有问题的题…': ['AI is rewriting {n} item(s) that had problems…', 'AI đang viết lại {n} câu có vấn đề…'],
    '答案不在选项里，请检查': ['The answer is not among the options; please check it', 'Đáp án không có trong các lựa chọn, hãy kiểm tra'],
    '还没有练习。': ['No exercises yet.', 'Chưa có bài tập.'],
    '已复制（题目 + 答案），可以粘贴到 Word。': ['Copied (questions + answers); you can paste it into Word.', 'Đã sao chép (đề + đáp án), có thể dán vào Word.'],
    '已复制。': ['Copied.', 'Đã sao chép.'],
    '复制失败。': ['Copy failed.', 'Sao chép thất bại.'],

    /* ---------- 教学助手 ---------- */
    '教学助手：按你选的词给教学建议': ['Teaching assistant: teaching ideas for the words you chose', 'Trợ lý giảng dạy: gợi ý cách dạy theo các từ bạn chọn'],
    'Teaching assistant · 按你选的词给建议': ['Ideas for the words you chose', 'Gợi ý theo các từ bạn chọn'],
    '新对话': ['New chat', 'Cuộc trò chuyện mới'],
    '当前词': ['This word', 'Từ đang xem'],
    '问问怎么教这些词…（中文 / Tiếng Việt / English 都可以）': ['Ask how to teach these words… (English / 中文 / Tiếng Việt all work)', 'Hỏi cách dạy những từ này… (Tiếng Việt / 中文 / English đều được)'],
    '发送': ['Send', 'Gửi'],
    '停止': ['Stop', 'Dừng'],
    '编辑词汇篮': ['Edit basket', 'Sửa giỏ từ'],
    '还没有选词：把词加入词汇篮，或打开一个词的页面。': ['No words chosen yet: add words to the basket, or open a word page.', 'Chưa chọn từ: hãy thêm từ vào giỏ, hoặc mở trang của một từ.'],
    '你好！我是教学助手。': ['Hello! I\'m the teaching assistant.', 'Xin chào! Mình là trợ lý giảng dạy.'],
    '先在上面选好要教的词（词汇篮或当前词），再问我怎么教，或点下面的建议。我会参考网站里每个词的导入、活动和易错点。': ['First choose the words above (basket or this word), then ask me how to teach them, or click a suggestion below. I use each word\'s lead-in, activities and common errors from this site.', 'Hãy chọn từ cần dạy ở phía trên (giỏ từ hoặc từ đang xem), rồi hỏi mình cách dạy, hoặc bấm một gợi ý bên dưới. Mình sẽ tham khảo phần dẫn nhập, hoạt động và lỗi hay gặp của từng từ trên trang.'],
    '还没有 API key：点 {b} 粘贴硅基流动或 Gemini 的 key 即可。': ['No API key yet: click {b} and paste a SiliconFlow or Gemini key.', 'Chưa có API key: bấm {b} rồi dán key SiliconFlow hoặc Gemini là được.'],
    '例句里有 HSK1 以外的字：<b>{c}</b>（给学生用之前请改一下）': ['The examples contain characters beyond HSK1: <b>{c}</b> (edit them before using them with students)', 'Câu ví dụ có chữ ngoài HSK1: <b>{c}</b> (hãy sửa trước khi dùng cho học sinh)'],
    '复制': ['Copy', 'Sao chép'],
    '请先在「AI 设置」里粘贴 API key。': ['Please paste an API key in "AI settings" first.', 'Hãy dán API key trong "Cài đặt AI" trước.'],
    '（已停止）': ['(stopped)', '(đã dừng)'],
    'AI 没有返回内容，请再试一次。': ['The AI returned nothing. Please try again.', 'AI không trả về nội dung, hãy thử lại.']
  });

  /* ---------- 顶栏的语言切换 ---------- */
  function mountSwitch() {
    var top = document.querySelector('.top'); if (!top || document.getElementById('langSw')) return;
    var box = document.createElement('div');
    box.className = 'lang-sw'; box.id = 'langSw'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', L('界面语言'));
    box.innerHTML = [['zh', '中'], ['en', 'EN'], ['vi', 'VI']].map(function (x) { return '<button type="button" data-lang="' + x[0] + '" title="' + LANGS[x[0]] + '"' + (x[0] === lang ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + x[1] + '</button>'; }).join('');
    box.addEventListener('click', function (e) { var b = e.target.closest('[data-lang]'); if (b) L.set(b.dataset.lang); });
    top.appendChild(box);
  }
  mountSwitch();
  L.dom();
})();
