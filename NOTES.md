# NOTES — trạng thái dự án (cập nhật 2026-12-06)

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
1. Chờ người dùng thử 5 trò và slide 游戏时间 / 闪卡, rồi chỉnh theo phản hồi.
2. (Tuỳ chọn) Có thể thêm trò khác như 幸运转盘 (vòng quay) hoặc 随机点名 (gọi tên ngẫu nhiên); thêm mã QR để học sinh mở trên điện thoại.

## Cách xem slide khi khung trình duyệt bị ẩn
Khung trình duyệt thường ở trạng thái `document.hidden` nên ảnh chụp không cập nhật. Thay vào đó:
- Tạo tạm `_cap.html`. Trang này đặt `localStorage` (giỏ từ, mẫu), nạp `index.html` trong iframe, gọi `H1studio.open('deck')` rồi chép các `.sl` ra ngoài.
- Chụp bằng `chrome.exe --headless --screenshot --virtual-time-budget=9000`. Không truyền chữ Hán qua tham số dòng lệnh PowerShell.
- PPTX: lấy `H1studio.lastPptx`, POST về một máy nhận nhỏ ở cổng 8771, rồi dùng PowerPoint COM `Slide.Export`.
- Game: `_gcap.html` nạp `games.html` trong iframe 1280×720 và bấm theo kịch bản (mở ô, chọn đáp án, mở rương…).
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
