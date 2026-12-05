# NOTES — trạng thái dự án (cập nhật 2026-12-05)

## Trạng thái hiện tại
Trang tham khảo giáo viên HSK1 (HSK 3.0, 300 từ) đã đủ dữ liệu. Có 3 mẫu slide trẻ em: `board`, `pop`, `bubble`. Phiên này thêm trang game tương tác `games.html`, gắn vào slide bằng link.

## Đã làm trong phiên này
- Người dùng muốn thêm game, không chỉ bài tập thường. Ví dụ họ nêu: flash card, thi đua, trả lời đúng thì mở thưởng và vượt ải. Game dựa trên các từ giáo viên chọn và được tích hợp vào slide; nếu slide không làm được thì mở bằng link.
- `games.html` + `games.js` + `games.css`:
  - Chạy độc lập. Đọc từ trong `?w=词1,词2`; không có thì lấy giỏ từ (`h1ref-cart`). `?g=` mở thẳng một trò, `?t=` là số đội (1–4).
  - Năm trò: 闪卡, 闯关寻宝, 拔河大赛, 翻牌配对, 听音打地鼠.
    - 闯关寻宝: đi theo bản đồ, đúng thì mở rương lấy sao hoặc nhiệm vụ nhỏ, sai thì đội sau giành quyền trả lời.
    - 拔河大赛: hai đội chia đôi màn hình.
    - 听音打地鼠: mỗi đội 30 giây.
  - Câu hỏi tự sinh từ dữ liệu: ảnh, âm thanh, pinyin, nghĩa tiếng Anh, câu ví dụ bỏ trống, câu `drill` dạng `choice`.
  - Điểm đội cộng dồn qua các trò. Âm hiệu ứng tạo bằng WebAudio, không cần file.
- Slide:
  - Phần `games` 游戏时间: 5 thẻ có link mở trò tương ứng.
    - Web dùng link tương đối.
    - PPTX dùng ảnh trong suốt gắn hyperlink, trỏ tới GitHub Pages. Khi chạy ở localhost cũng trỏ về Pages.
  - Phần `flash` 闪卡 (mặc định tắt): ảnh → ？, bấm thì hiện chữ Hán, pinyin và 🔊. Bản PPTX tự tách thành trang câu hỏi và trang đáp án.
  - Bảng 课件 có thêm nút 🎮 游戏乐园.
- Vòng chỉnh game (theo phản hồi người dùng):
  - Câu hỏi không lặp lại. Mỗi câu có một mã `sig` (từ + dạng câu, hoặc từ + số thứ tự câu `drill`).
    - Hai câu cùng đáp án chỉ giữ một, chọn ngẫu nhiên: "nhìn chữ chọn pinyin" với "nghe chọn pinyin"; "听一听" với "听录音选汉字".
    - Thứ tự từ dễ đến khó, xếp theo mức `TIER`: 1 = img/listen; 2 = py/mean/dlisten; 3 = cloze/drill. Hàm `qList` lo việc này.
  - Câu `drill` có "听录音" hoặc trường `say` thành dạng `dlisten`, kèm nút 🔊 để nghe lại.
    - Nội dung đọc lấy từ `say` nếu có, không thì đọc chính từ đó.
    - Đáp án là pinyin thì hiển thị bằng font pinyin.
  - 拔河:
    - `qPairs` ghép từng cặp câu cho hai bên: cùng dạng, cùng độ khó, khác từ. Cặp nào hai bên cùng một từ thì đổi chỗ.
    - Số câu mỗi bên M = 2 × số từ, giới hạn trong khoảng 6–14.
    - Giờ cho mỗi câu: 10 / 13 / 18 giây theo độ khó.
    - Giờ cả trận = tổng giờ các câu × 0,75, ít nhất 45 giây.
    - Kéo được WIN = ceil(M/2) nấc (trong khoảng 3–5) là thắng. Hết giờ thì xem dây đang lệch về bên nào; dây ở giữa là hoà, mỗi đội +1.
    - Tách lựa chọn (đã duyệt 2026-12-06): biến `AVOID` khiến `others()` bỏ đáp án và lựa chọn của đội kia; drill ưu tiên lựa chọn sai không trùng; `qPairs` thử lại tới 8 lần. Còn khoảng 1% trùng ở drill có lựa chọn cố định.
    - Sai hoặc hết giờ: hiện đáp án đúng, đóng dấu "答错了" / "超时" rồi sang câu mới. Không kéo dây.
  - Nhân vật: cắt từ ảnh 12 con giáp Gemini của người dùng, lưu ở `img/animals/` (mouse, tiger, cat, rooster, dog, pig, monkey).
    - Đội: 🐯 老虎队, 🐱 小猫队, 🐥 小鸡队, 🐶 小狗队.
    - 打地鼠: chú chuột xám cầm bảng chữ.
    - Script cắt nền: dùng numpy "loang" từ mép ảnh trên nền trắng, rồi viền trắng kiểu sticker. Không dùng `ImageDraw.floodfill` vì không chạy với ảnh này.
- Giao diện game mới (người dùng đã duyệt 2026-12-05):
  - Phong cách theo ảnh mẫu `phong cách tham khảo trong slide/Tham khảo giao diện game.png`: khung kem, viền nâu `--line`, viền dưới màu pastel.
  - Hình cắt từ ảnh Gemini của người dùng, lưu ở `img/ui/`:
    - Nút: `btn-home`, `btn-bell`, `btn-full`.
    - Icon thẻ trang chủ: `c-*`.
    - Hình khác: `trophy`, rương đóng `g-chest` → rương mở `chest-open`, `mound`, `castle`, `balloons`, `flower`, `rock`, nút thắt dây `g-rope`.
    - Chuột: `mouse-up` (giơ biển) và `mouse-hit` (bị búa đập). Chữ được đặt đè lên tấm biển vẽ sẵn trong ảnh, dùng đơn vị `cqh`.
  - Thẻ flash: chữ co theo kích thước thẻ (`container-type: size`), có nút 🔀 洗牌.
  - Từ 3 đội trở lên thì chip đội chuyển sang dạng thu gọn `.teams.many`.
  - 打地鼠 có 2 mức: 听词语, và 听句子 (đọc câu ví dụ; từ trên các chuột còn lại không được có trong câu).
  - 闯关寻宝: thẻ thưởng gồm sao, nhiệm vụ, 再答一题, 双倍卡, 偷星卡, 减星卡, 保护卡.
    - Thẻ lấy sao / trừ sao luôn nhắm đội nhiều sao nhất.
    - `S.dbl` và `S.shield` hiện thành huy hiệu trên chip đội.
  - Quy trình: người dùng muốn **duyệt giao diện trước khi đưa lên web**. Ảnh duyệt để trong `_duyet/` (đã cho vào .gitignore).
- Gotcha: pptxgen không escape `&` trong URL hyperlink. Phải truyền `&amp;`, nếu không slide mất layout/nền.
- Đã kiểm tra:
  - Chụp từng trò bằng Chrome headless, có bấm tự động.
  - Chạy cả 5 trò tới màn kết quả, không có lỗi JS.
  - Xuất PPTX, mở bằng PowerPoint: đọc được 5 link và có nền.

## Quyết định đã chốt
- Mẫu cho trẻ em lấy từ vựng làm trung tâm, vì người dùng chê bản cũ rối.
- Thư mục `phong cách tham khảo trong slide/` chỉ để tham khảo, đã cho vào .gitignore (khoảng 25 MB).
- Âm thanh dùng giọng Edge Xiaoxiao (người dùng chê Kokoro).
- AI dùng nhiều nhà cung cấp, mặc định DeepSeek. Khoá API chỉ lưu trong trình duyệt của giáo viên.
- Ví dụ chỉ dùng từ HSK1, câu đơn giản. Ghi chú lỗi viết trung lập, không nhắm riêng học viên Việt.

## Việc dang dở / lỗi đã biết
- Chưa thử gọi AI thật với khoá hợp lệ; mới kiểm tra đường lỗi.
- Batch từ 1–5 viết trước quy ước sau. Có thể dọn lại nếu người dùng muốn.
- Trang đối thoại (AI) chưa xem với mẫu mới vì cần khoá API.

## Việc tiếp theo
1. AI không cần API key: đã đề xuất (1) soạn sẵn nội dung cho 300 từ, (2) WebLLM chạy trong trình duyệt, (3) Pollinations, (4) proxy giữ key chung. Người dùng bảo "từ từ" (2026-12-06), chưa làm.
2. (Tuỳ chọn) Có thể thêm trò khác như 幸运转盘 (vòng quay) hoặc 随机点名 (gọi tên ngẫu nhiên); thêm mã QR để học sinh mở trên điện thoại.

## Cách xem slide khi khung trình duyệt bị ẩn
Khung trình duyệt thường ở trạng thái `document.hidden` nên ảnh chụp không cập nhật. Thay vào đó:
- Tạo tạm `_cap.html`. Trang này đặt `localStorage` (giỏ từ, mẫu), nạp `index.html` trong iframe, gọi `H1studio.open('deck')` rồi chép các `.sl` ra ngoài.
- Chụp bằng `chrome.exe --headless --screenshot --virtual-time-budget=9000`. Không truyền chữ Hán qua tham số dòng lệnh PowerShell.
- PPTX: lấy `H1studio.lastPptx`, POST về một máy nhận nhỏ ở cổng 8771, rồi dùng PowerPoint COM `Slide.Export`.
- Game: `_gcap.html?p=<query games.html đã encode>&start=1` nạp `games.html` trong iframe, bấm 开始 rồi chụp. Kiểm tra logic thì mở tab nền riêng; đừng dùng tab người dùng đang bấm.
- Nhớ xoá `_cap.html` và `_gcap.html` sau khi dùng.

## Lệnh
- Xem trước: launch config `hsk1-giaovien` (`node tools/serve.js`, cổng 8770).
- Tạo âm thanh: `node tools/gen-audio.mjs <site>`. Cần cài `msedge-tts@2.1.1`.
- Đăng bản mới: commit rồi push lên `main`; Pages tự build lại.

## File quan trọng
- `index.html`: tải script kèm `?v=` để phá cache; tăng số này khi sửa JS/CSS.
- `app.js`: trang từ, tìm kiếm, phần 辨析.
- `games.html` / `games.js` / `games.css`: trang game (闪卡, 闯关寻宝, 拔河, 翻牌配对, 打地鼠).
- `studio.js`: giỏ từ, slide (`STYLES`, `themeNow`, `background()`, `LAY.*`, `AREA`/`fitArea`), xuất PPTX, bài tập, AI.
- `data/words-NN.js`: dữ liệu 300 từ.
- `data/syn-deep.js`: nhóm cận nghĩa.
- `data/audio.js`: chỉ mục MP3.
- `vendor/pptxgen.bundle.js`: đã vá. Chỉ sửa ở dạng latin1/bytes.
- `HUONG-DAN.md`: tài liệu định dạng dữ liệu và tính năng.
