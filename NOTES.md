# NOTES — trạng thái dự án (cập nhật 2026-12-05, phiên 2)

## Trạng thái hiện tại
Trang tham khảo giáo viên HSK1 (HSK 3.0, 300 từ) đã đủ dữ liệu. Phiên này làm lại 2 mẫu slide trẻ em theo phản hồi và thêm mẫu thứ ba `bubble` 粉蓝泡泡 (hồng-xanh).

## Đã làm trong phiên này
- Phản hồi của người dùng: slide chưa mềm/cute, mây và khung chữ bị che, cỡ chữ nhỏ và chìm vào nền. Người dùng muốn thêm phong cách hồng-xanh.
- `board`: bỏ mây khỏi nền. Ghim nằm trên khung. Phấn và giẻ lau dời sang góc trái dưới. Góc bảng bo tròn hơn.
- Vùng an toàn `AREA` + `fitArea()`: các slide dùng chung tự co vào vùng an toàn của từng mẫu. Các slide này là 课堂导入, 近义词, 对话, 3 trò chơi và 读一读. Nhờ vậy nội dung không đè lên khung bảng, máng phấn hay trang trí.
- Cỡ chữ cho mẫu trẻ em (`th.kid`, hàm `Z(th, thường, trẻ_em)`):
  - Nghĩa 19pt, ví dụ 20pt, pinyin 12pt.
  - Hộp chữ nền sáng, chữ tối. Không còn chữ trắng trên nền cam hay xanh lá.
- 课堂导入: nhãn hoạt động nằm trên viền thẻ để phần mô tả không bị cắt.
- 读一读: khi ít từ, thẻ to hơn và căn giữa.
- Mẫu mới `bubble` 粉蓝泡泡: nền xanh nhạt, các mảng hồng/xanh, bảng trắng bo tròn.
  - Linh vật vẽ bằng canvas, có gradient 3D: chim tròn (`paintPuff`), bóng bay (`paintBalloons`), mây mặt cười (`paintCloudFace`).
- PPTX: chữ Latin trong ô 楷体/宋体 được tách thành đoạn Cambria riêng. Lỗi giãn chữ kiểu "HSK 1 · 生词" đã hết.
- Đã kiểm tra:
  - Web: chụp bằng Chrome headless.
  - PPTX: xuất cả 3 mẫu, render qua PowerPoint COM, xem các trang bìa, 课堂导入 và 搭配.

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
1. Chờ người dùng nhận xét 3 mẫu `board` / `pop` / `bubble`, rồi chỉnh theo phản hồi.

## Cách xem slide khi khung trình duyệt bị ẩn
Khung trình duyệt thường ở trạng thái `document.hidden` nên ảnh chụp không cập nhật. Thay vào đó:
- Tạo tạm `_cap.html`. Trang này đặt `localStorage` (giỏ từ, mẫu), nạp `index.html` trong iframe, gọi `H1studio.open('deck')` rồi chép các `.sl` ra ngoài.
- Chụp bằng `chrome.exe --headless --screenshot --virtual-time-budget=9000`. Không truyền chữ Hán qua tham số dòng lệnh PowerShell.
- PPTX: lấy `H1studio.lastPptx`, POST về một máy nhận nhỏ ở cổng 8771, rồi dùng PowerPoint COM `Slide.Export`.
- Nhớ xoá `_cap.html` sau khi dùng.

## Lệnh
- Xem trước: launch config `hsk1-giaovien` (`node tools/serve.js`, cổng 8770).
- Tạo âm thanh: `node tools/gen-audio.mjs <site>`. Cần cài `msedge-tts@2.1.1`.
- Đăng bản mới: commit rồi push lên `main`; Pages tự build lại.

## File quan trọng
- `index.html`: tải script kèm `?v=` để phá cache; tăng số này khi sửa JS/CSS.
- `app.js`: trang từ, tìm kiếm, phần 辨析.
- `studio.js`: giỏ từ, slide (`STYLES`, `themeNow`, `background()`, `LAY.*`, `AREA`/`fitArea`), xuất PPTX, bài tập, AI.
- `data/words-NN.js`: dữ liệu 300 từ.
- `data/syn-deep.js`: nhóm cận nghĩa.
- `data/audio.js`: chỉ mục MP3.
- `vendor/pptxgen.bundle.js`: đã vá. Chỉ sửa ở dạng latin1/bytes.
- `HUONG-DAN.md`: tài liệu định dạng dữ liệu và tính năng.
