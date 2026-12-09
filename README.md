# TOEIC 30 – Luyện Listening & Reading trong 30 ngày

Công cụ nội bộ chạy hoàn toàn trên trình duyệt (HTML/CSS/JS thuần, không database, không build). Mục tiêu: từ 350 lên 450–500.

## Tính năng
Tổng quan · Lộ trình 30 ngày (nhiệm vụ tự tính hoàn thành) · Part 2, 3/4 (nghe bằng giọng đọc của trình duyệt) · Part 5, 7 · Từ vựng lặp lại ngắt quãng · Sổ lỗi · Thi thử mini có bấm giờ · Xuất/nhập tiến độ · Nhập thêm nội dung.

## Giọng đọc & họ từ
- Thẻ từ vựng hiển thị **họ từ** (danh/động/tính/trạng từ) của mỗi từ, có nút nghe từng dạng.
- Listening ưu tiên giọng **neural** của trình duyệt (Microsoft Edge có các giọng “Online (Natural)” rất tự nhiên), xoay vòng giọng Mỹ/Anh/Úc/Canada như TOEIC.
- Muốn giọng người thật: đặt file `audio/p34-<số>.mp3` (xem `audio/README.md`).

## Cách dùng
1. Mở trang, vào **Cài đặt** chọn ngày bắt đầu (mặc định hôm nay).
2. Mỗi ngày làm các nhiệm vụ ở **Tổng quan**. Ngày 1, 10, 20, 30 làm **Thi thử**.
3. Mỗi tuần **xuất tiến độ** để sao lưu (dữ liệu nằm trong localStorage của trình duyệt).
4. Dùng **Chrome hoặc Edge** để nghe tốt nhất (giọng đọc là của hệ điều hành/trình duyệt).

## Chạy thử trên máy
`python -m http.server 8000` rồi mở http://localhost:8000 (không mở bằng file://).

## Triển khai GitHub Pages
1. Tạo repo, đẩy toàn bộ thư mục này lên nhánh `main`.
2. Settings → Pages → Source: **Deploy from a branch** → `main` / `(root)`.
3. Mở `https://<tên>.github.io/<repo>/`. Khi sửa file, tăng `?v=` trong `index.html` để xóa cache.

## Thêm nội dung
- Sửa trực tiếp `data.js` (định dạng ghi ở đầu mỗi mảng) hoặc dán JSON trong **Cài đặt → Nhập thêm nội dung**.
- Toàn bộ bài tập là nội dung tự soạn; hãy làm thêm đề ETS chính thức để đo điểm thật.

## Cấu trúc
`index.html` · `style.css` · `app.js` (giao diện) · `logic.js` (hàm thuần) · `data.js` (nội dung) · `family.js` (họ từ) · `audio/` (ghi âm thật, tùy chọn) · `docs/phan-tich-nghiep-vu.md`
