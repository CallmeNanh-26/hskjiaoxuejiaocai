# NOTES: trạng thái dự án (cập nhật 2026-12-12)

## Trạng thái hiện tại
Trang HSK1 (HSK 3.0, 300 từ). `index.html` là trang chọn chế độ, lần nào mở cũng hỏi: 1 学生模式 → `student.html`, 2 教师模式 → `teacher.html`. Hai chế độ: **giáo viên** (teacher.html: tra từ, slide/PPTX, bài tập, AI, trợ lý, 5 game, giao diện 中/EN/VI) và **học viên** (student.html). Đã lên Pages (commit 131c7ed): https://callmenanh-26.github.io/hskjiaoxuejiaocai/

## Phiên 2026-12-12 (đã duyệt, đã push)
- `index.html` cũ đổi tên thành `teacher.html` (git mv). `index.html` mới là trang chọn chế độ (2 thẻ là link thật, bấm là sang thẳng trang đó). Không còn nhớ chế độ (`h1-mode` bỏ), không tự chuyển.
- Link cũ vẫn chạy: `index.html#/từ` và `?lang=` / `?mode=teacher` → teacher.html; `?mode=student` → student.html.
- `mode.js` chỉ còn nút 教师|学生 + 作业码. Nút 教师 trên trang học viên → teacher.html.
- Đã kiểm tra trên localhost: 2 thẻ, 4 kiểu link cũ, nút chuyển 2 chiều, không lỗi console, màn 375px vừa khung. Ảnh duyệt: `_duyet/cd-1-*.png`, `_duyet/cd-3-*.png`.

## Phiên 2026-12-07 (đã duyệt, đã push)
- Tách file gộp của người dùng (`D:\About me\Tai lieu hoc thac\Ki 1\hsk1-student.html`) thành `student.html/css/js`, dùng chung `data/`, `img/`, `audio/`, `games.html` (đường dẫn tương đối).
- Học viên: học từ theo 30 bài, tự đánh giá 认识/模糊/不会 → lịch ôn, luyện tập 6 dạng, 错词本, game (iframe), 作业, báo cáo. Tiến độ ở `localStorage h1s-progress-v1`.
- Sửa lỗi bản gốc: từ 爱 không mở được; "第 n / 300" lệch 1; ví dụ / đọc chậm dùng MP3 có sẵn, thiếu thì giọng Edge Xiaoxiao.
- `mode.js`: nút 教师|学生 trên thanh trên; nút 作业码 tạo mã `bài-số câu-hạn` và link `student.html#/homework/<mã>` (mở là tự nhận bài).
- Đã kiểm tra trong trình duyệt (localhost): chọn chế độ, trang từ, ảnh, MP3 ví dụ, link bài tập, game, một lượt luyện tập 10 câu, hộp 作业码. Pages trả 200 cho student.html. Chưa mở bản trên Pages bằng trình duyệt.

## Quyết định đã chốt
- **Phải duyệt trước khi đưa lên web**: ảnh duyệt trong `_duyet/` (gitignore), chỉ push khi người dùng nói OK.
- Trả lời người dùng bằng tiếng Việt. Trang không nhắm riêng học viên Việt (ghi chú lỗi viết trung lập).
- Nội dung cho học sinh (slide, game, bài tập, ví dụ, trang học viên) giữ tiếng Trung; chỉ UI giáo viên có 中/EN/VI.
- Âm thanh: MP3 Edge Xiaoxiao có sẵn; trình duyệt khuyên dùng Edge. Không dùng Kokoro.
- AI nhiều nhà cung cấp, mặc định DeepSeek; key chỉ lưu trong trình duyệt giáo viên, không in key ra.
- Ví dụ chỉ dùng từ HSK1, câu ngắn.
- Nhánh `main` là nhánh xuất bản (Pages build từ main / root).

## Việc dang dở / lỗi đã biết
- Trang học viên chưa có 中/EN/VI (chỉ tiếng Trung + phụ đề tiếng Anh).
- Dạng 连词成句 hầu như rơi sang dạng khác vì ít từ có drill `order`.
- Ô tìm kiếm trang học viên bị ẩn ở màn hẹp (giống bản gốc).
- AI đôi khi để lọt chữ ngoài HSK1 ở phương án sai (đã đánh dấu, chưa tự sửa hết).
- Nội dung dạy (`bop`, `act`, `hz`, `cul`, ghi chú lỗi) chưa dịch sang tiếng Việt.
- Chưa kiểm tra: PPTX có tiếng WAV của AI khi mở trong PowerPoint.
- `hskjiaoxuejiaocai-main.zip` (71 MB) nằm trong thư mục, chưa track; không commit.

## Việc tiếp theo
1. (Nếu người dùng muốn) thêm 中/EN/VI cho trang học viên; thêm drill `order` để 连词成句 chạy thật.
2. Xuất thử PPTX có hội thoại AI, mở trong PowerPoint kiểm tra tiếng.
3. (Nếu người dùng muốn) dịch nội dung dạy sang EN/VI theo đợt.
4. AI không cần API key: 4 phương án (soạn sẵn, WebLLM, Pollinations, proxy). Người dùng bảo "từ từ".
5. (Tuỳ chọn) game: 幸运转盘, 随机点名, mã QR.

## Lệnh
- Xem trước: launch config `hsk1-giaovien` (`node tools/serve.js`, cổng 8770). `/` chọn chế độ, `/teacher.html`, `/student.html`.
- Tạo âm thanh: `node tools/gen-audio.mjs <site>` (cần `msedge-tts@2.1.1`).
- Commit: `git -c user.name="CallmeNanh-26" -c user.email="314673640+CallmeNanh-26@users.noreply.github.com" commit`, rồi push `main`; Pages build lại sau ~1 phút.
- Ảnh duyệt: headless Chrome `--headless=new --user-data-dir=<thư mục tạm> --window-size=1400,900 --virtual-time-budget=6000 --screenshot=_duyet/x.png <url>` (headless ép bề ngang tối thiểu ~500px: ảnh 390px bị cắt sai, kiểm tra màn hẹp bằng pane `resize_window` mobile).
- Sau khi test trong pane: xoá `h1s-progress-v1`; trả `h1ref-lang` về như cũ (`?lang=` sẽ ghi đè nó).

## File quan trọng
- `index.html` (chọn chế độ, CSS nội tuyến) / `teacher.html` (giáo viên) / `student.html` (học viên): script có `?v=` phá cache, sửa JS/CSS thì tăng số.
- `mode.js`: nút 教师|学生, 作业码. `i18n.js`: bảng dịch UI giáo viên.
- `student.js`, `student.css`: toàn bộ trang học viên.
- `app.js` (CRLF): trang từ giáo viên, tìm kiếm, `speak`. `studio.js`: giỏ từ, slide/PPTX, bài tập, AI, TTS.
- `games.html/js/css`: 5 game, nhận `?g=<game>&w=<từ,từ>`.
- `data/`: `list.js`, `words-NN.js`, `vi.js`, `syn-deep.js`, `audio.js` (text → audio/<id>.mp3, có cả câu ví dụ), `syl.js`, `strokes.js`.
- `vendor/pptxgen.bundle.js`: đã vá, chỉ sửa dạng latin1/bytes; `&` trong link viết `&amp;`.
- `HUONG-DAN.md`: định dạng dữ liệu và tính năng.
