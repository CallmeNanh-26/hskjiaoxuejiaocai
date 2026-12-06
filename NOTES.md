# NOTES: trạng thái dự án (cập nhật 2026-12-06)

## Trạng thái hiện tại
Trang tham khảo cho giáo viên HSK1 (HSK 3.0, 300 từ) đã đủ dữ liệu, gồm slide (mẫu trẻ em `board`, `pop`, `bubble`), bài tập, AI, trợ lý và 5 game (`games.html`). Giao diện có 3 ngôn ngữ 中/EN/VI. Đã đưa lên Pages (commit 15f6f94): https://callmenanh-26.github.io/hskjiaoxuejiaocai/

## Đã làm trong phiên này (đã push, người dùng đã duyệt)
- **i18n**
  - `i18n.js` nạp đầu tiên.
    - `L(zh, vars)` tra bảng `D[zh] = [en, vi]`.
    - `L.set()` lưu `h1ref-lang` rồi tải lại trang.
    - Thuộc tính `data-l*` trong html, và `?lang=` trên URL.
  - `data/vi.js` chứa nghĩa tiếng Việt cho 300 từ. Thứ tự sense khớp với `en`.
  - Tìm kiếm tiếng Việt dùng `viKey` (bỏ dấu, khớp nguyên từ).
  - Nội dung cho học sinh (slide, game, bài tập, ví dụ) vẫn giữ tiếng Trung.
- **Âm thanh AI** (SiliconFlow CosyVoice, giọng anna)
  - Tốc độ 1.0.
  - `tightenAudio` cắt khoảng lặng đầu/cuối và rút các chỗ ngừng dài hơn 0,34 s, rồi lưu thành WAV.
  - `prefetchTTS` tải sẵn tiếng ngay sau khi AI viết xong.
  - Trong PPTX, hội thoại và đoạn văn AI có kèm tiếng (`audioData` trả về `{data, extn}`).
  - `speak()` ưu tiên giọng Edge "Xiaoxiao Online (Natural)". Khuyên dùng trình duyệt Edge.
- **Bài nghe**
  - SYSTEM rule 6 và 7: phương án không trùng, chỉ dùng từ HSK1; câu `say` phải chứa đáp án.
  - `normalize` gắn cờ `fix`/`warn` cho câu lỗi; `aiSection` cho AI viết lại các câu lỗi một lần.
  - `balance()` xoay vị trí đáp án đúng qua A/B/C/D.
- **Hội thoại và đoạn văn AI**
  - Prompt bắt AI ghi trường `"plan"` trước: một tình huống, một mục đích, chỉ 3–5 từ hợp ngữ cảnh.
  - Cấm hỏi kiểu 你明年还喜欢吃苹果吗？ và cấm đổi chủ đề giữa chừng.
  - Nhiệt độ (temperature) 0.6. Thêm debug hook `H1studio.aiPart(kind)`.
- Đã kiểm tra bằng AI thật (key nằm trong tab của người dùng):
  - Hội thoại và đoạn văn đã liền mạch.
  - Bài nghe: đáp án rải đều, không có phương án trùng.
  - Một câu 27 chữ đọc mất 4,9 s, chỗ ngừng dài nhất 0,34 s.

## Quyết định đã chốt
- **Phải duyệt trước khi đưa lên web.** Ảnh duyệt đặt trong `_duyet/` (đã gitignore). Chỉ push khi người dùng nói OK.
- Trả lời người dùng bằng tiếng Việt. Trợ lý dạy học trả lời theo ngôn ngữ của câu hỏi.
- Âm thanh dùng giọng Edge Xiaoxiao (không dùng Kokoro).
- AI hỗ trợ nhiều nhà cung cấp, mặc định DeepSeek. Key chỉ lưu trong trình duyệt của giáo viên. Không được in key ra.
- Trang không nhắm riêng học viên Việt: ghi chú lỗi viết trung lập.
- Ví dụ chỉ dùng từ HSK1, câu ngắn.

## Việc dang dở / lỗi đã biết
- AI đôi khi vẫn để lọt chữ ngoài HSK1 ở phương án sai (ví dụ 美国). Trang có đánh dấu, nhưng chưa tự sửa hết.
- Phần nghĩa và nội dung dạy (`bop`, `act`, `hz`, `cul`, ghi chú lỗi) vẫn chỉ có tiếng Trung và tiếng Anh, chưa dịch sang tiếng Việt.
- Chưa kiểm tra: mở PPTX có tiếng WAV của AI trong PowerPoint (chưa xuất thử).
- Batch từ 1–5 viết trước khi có quy ước sau. Chỉ dọn lại nếu người dùng muốn.

## Việc tiếp theo
1. Xuất thử một PPTX có hội thoại AI và mở trong PowerPoint để kiểm tra tiếng.
2. (Nếu người dùng muốn) dịch nội dung dạy sang EN/VI, theo từng đợt.
3. AI không cần API key: đã có 4 phương án (soạn sẵn nội dung, WebLLM, Pollinations, proxy). Người dùng bảo "từ từ".
4. (Tuỳ chọn) Thêm game: 幸运转盘, 随机点名, mã QR.

## Lệnh
- Xem trước: launch config `hsk1-giaovien` (`node tools/serve.js`, cổng 8770).
- Tạo âm thanh: `node tools/gen-audio.mjs <site>` (cần `msedge-tts@2.1.1`).
- Đăng bản mới:
  - Lệnh commit: `git -c user.name="CallmeNanh-26" -c user.email="314673640+CallmeNanh-26@users.noreply.github.com" commit`.
  - Rồi push lên `main`; Pages tự build lại sau khoảng 1 phút.
- Chụp ảnh duyệt:
  - Tạo tạm `_cap.html` (iframe tới index.html, đặt localStorage giỏ từ và ngôn ngữ).
  - Chụp bằng `chrome.exe --headless=new --screenshot --virtual-time-budget=6000`.
  - Chụp xong thì xoá `_cap.html`. Sau khi test, trả `h1ref-lang` về như cũ.
- Thử AI mà không tải lại tab có key: tạo iframe ẩn cùng origin trong tab đó (dùng chung sessionStorage), rồi gọi `H1studio.aiPart('dialog')`.

## File quan trọng
- `index.html`: các script có `?v=` để phá cache. Sửa JS/CSS thì tăng số này.
- `i18n.js`: bảng dịch. Thiếu khoá thì `console.warn` trên localhost.
- `app.js` (CRLF): trang từ, tìm kiếm, `speak`, `pickVoice`.
- `studio.js`: giỏ từ, slide/PPTX, bài tập, AI (`SYSTEM`, `AI_PART`, `normalize`, `balance`), TTS.
- `games.html`, `games.js`, `games.css`: 5 game. Giữ tiếng Trung, không dịch.
- `data/words-NN.js`, `data/vi.js`, `data/syn-deep.js`, `data/audio.js`, `data/syl.js`.
- `vendor/pptxgen.bundle.js`: đã vá. Chỉ được sửa ở dạng latin1/bytes. Gotcha: `&` trong link phải viết thành `&amp;`.
- `HUONG-DAN.md`: định dạng dữ liệu và tính năng.
