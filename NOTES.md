# NOTES — trạng thái dự án (cập nhật 2026-12-05)

## Trạng thái hiện tại
Trang tham khảo giáo viên HSK1 (HSK 3.0, 300 từ) đã đủ dữ liệu. Phiên gần nhất làm lại 2 mẫu slide cho trẻ em và đổi phông slide sang 宋体/楷体. Mọi thứ đã push lên GitHub Pages (commit 491fdae).

## Đã làm trong phiên này
- Thêm `data/syn-deep.js`: 42 nhóm cận nghĩa, mỗi nhóm có cách dùng, câu sai thường gặp và mẹo giảng. Nội dung hiện trên trang từ, ở slide 近义词辨析 và trong ngữ cảnh chat (commit 197be4b).
- Thay mẫu `note`/`mag` bằng 2 mẫu mới. Giá trị cũ đã lưu được tự chuyển: `note` → `pop`, `mag` → `board`.
  - `board` 黑板小课堂: kiểu bảng đen, chữ Hán trên ô pastel nghiêng.
  - `pop` 绿野童趣: nền xanh lá + vàng, thẻ kem.
- Sticker PNG trong suốt ở `img/stickers/`. Tranh là của người dùng, đã tách nền.
- Phông slide: thân bài 宋体, tiêu đề 楷体; chữ Latin dùng 'Noto Serif','Cambria' đứng trước.
- Đã kiểm tra: web preview và bản PPTX xuất ra, xem bằng PowerPoint ở các trang bìa, thẻ từ, 搭配, trò chơi.

## Quyết định đã chốt
- Mẫu cho trẻ em lấy từ vựng làm trung tâm, vì người dùng chê bản cũ rối.
- Thư mục `phong cách tham khảo trong slide/` chỉ để tham khảo, đã cho vào .gitignore (khoảng 25 MB).
- Âm thanh dùng giọng Edge Xiaoxiao (người dùng chê Kokoro).
- AI dùng nhiều nhà cung cấp, mặc định DeepSeek. Khoá API chỉ lưu trong trình duyệt của giáo viên.
- Ví dụ chỉ dùng từ HSK1, câu đơn giản. Ghi chú lỗi viết trung lập, không nhắm riêng học viên Việt.

## Việc dang dở / lỗi đã biết
- Trong PPTX, chữ Latin trong ô dùng 楷体 bị giãn kiểu phông đánh máy, vì PowerPoint dùng một phông cho cả ô. Ví dụ: "HSK 1 · 生词", thẻ "吃 chī". Web không bị.
- Chưa thử gọi AI thật với khoá hợp lệ; mới kiểm tra đường lỗi.
- Batch từ 1–5 viết trước quy ước sau. Có thể dọn lại nếu người dùng muốn.

## Việc tiếp theo
1. Chờ người dùng nhận xét 2 mẫu `board`/`pop`, rồi chỉnh theo phản hồi.
2. (Tuỳ chọn) Sửa phông Latin trong PPTX: tách pinyin thành text run riêng dùng Cambria.

## Lệnh
- Xem trước: launch config `hsk1-giaovien` (`node tools/serve.js`, cổng 8770).
- Tạo âm thanh: `node tools/gen-audio.mjs <site>`. Cần cài `msedge-tts@2.1.1`.
- Đăng bản mới: commit rồi push lên `main`; Pages tự build lại.

## File quan trọng
- `index.html`: tải script kèm `?v=` để phá cache; tăng số này khi sửa JS/CSS.
- `app.js`: trang từ, tìm kiếm, phần 辨析.
- `studio.js`: giỏ từ, slide (`STYLES`, `themeNow`, `background()`, `LAY.*`), xuất PPTX, bài tập, AI.
- `data/words-NN.js`: dữ liệu 300 từ.
- `data/syn-deep.js`: nhóm cận nghĩa.
- `data/audio.js`: chỉ mục MP3.
- `vendor/pptxgen.bundle.js`: đã vá. Chỉ sửa ở dạng latin1/bytes.
- `HUONG-DAN.md`: tài liệu định dạng dữ liệu và tính năng.
