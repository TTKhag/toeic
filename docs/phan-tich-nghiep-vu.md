# Phân tích nghiệp vụ – Tool luyện TOEIC Listening & Reading 30 ngày

> Phiên bản 1.0 · 09/12/2026 · Người dùng: 1 người (nội bộ, cá nhân) · Dữ liệu minh họa: toàn bộ nội dung bài tập là sample do tự soạn.

## 1. Bối cảnh & mục tiêu
| Mục | Nội dung |
|---|---|
| Vấn đề | Điểm TOEIC L&R thực tế hiện tại **350/990**, cần đạt **450–500** sau **30 ngày**. |
| Mục tiêu đo được | Tổng 450–500 (gợi ý chia: Listening 230–260, Reading 220–240). Tăng khoảng **+100 đến +150 điểm** ≈ làm đúng thêm **~25–35 câu** trên 200 câu. |
| Ràng buộc | Công cụ nội bộ, dễ triển khai, dễ học; ưu tiên GitHub Pages, không database; thời gian học ~90–120 phút/ngày (giả định). |
| Ngoài phạm vi | Speaking & Writing; chấm điểm chính thức; đề thi bản quyền ETS. |

**Đánh giá tính khả thi (trung thực):** mức 450 là *khả thi* nếu học đều ≥ 90 phút/ngày và tập trung vào các Part "dễ lên điểm" (Part 2, 5, 3). Mức 500 là *thử thách*; phụ thuộc nền tảng từ vựng/ngữ pháp và chất lượng nghe. Tool hỗ trợ luyện kỹ năng và theo dõi, **không thay thế** đề thi thật; nên làm đề ETS chính thức vào các ngày 10/20/30 để đo.

## 2. Phân tích As-is → To-be (Gap)
| Quy trình | As-is (giả định) | To-be | Gap | Giải pháp | Ưu tiên |
|---|---|---|---|---|---|
| Lập kế hoạch học | Học rời rạc, không lộ trình | Lộ trình 30 ngày có mục tiêu theo ngày | Thiếu kế hoạch, thiếu động lực | Trang Lộ trình + nhiệm vụ ngày tự tính hoàn thành | Must |
| Luyện Listening | Không có nguồn nghe tiện lợi | Nghe ngay trong trình duyệt, ẩn đáp án Part 2 | Thiếu audio | Text-to-Speech của trình duyệt (không cần file) | Must |
| Luyện Reading | Làm đề rời rạc | Part 5 + Part 7 có giải thích | Không có phản hồi tức thì | Chấm ngay + giải thích tiếng Việt | Must |
| Từ vựng | Học thuộc không hệ thống | Lặp lại ngắt quãng (Leitner) | Quên nhanh | Thẻ từ vựng 1-2-4-7-15 ngày | Must |
| Sửa lỗi | Làm xong bỏ qua | Sổ lỗi, làm lại tới khi đúng | Lỗi lặp lại | Sổ lỗi tự động + bài "Làm lại" | Must |
| Đo tiến độ | Cảm tính | Thi thử mini ngày 1/10/20/30 + biểu đồ | Không có số liệu | Thi thử mini, điểm ước lượng, thống kê chủ đề yếu | Should |
| Sao lưu | – | Xuất/nhập JSON | Mất dữ liệu khi xóa cache | Export/Import | Should |
| Mở rộng nội dung | – | Thêm câu hỏi của riêng mình | Kho câu hỏi hữu hạn | Nhập JSON trong Cài đặt | Could |

## 3. Actor
- **Người học** (duy nhất): làm bài, xem tiến độ, cấu hình.
- **Trình duyệt** (hệ thống): lưu `localStorage`, đọc giọng (Web Speech API).

## 4. Yêu cầu chức năng
| ID | Yêu cầu | Tiêu chí chấp nhận (tóm tắt) |
|---|---|---|
| FR-01 | Dashboard: ngày thứ mấy/30, nhiệm vụ hôm nay, điểm ước lượng, chuỗi ngày học, chủ đề yếu | Hiển thị đúng theo ngày bắt đầu; thanh tiến độ khớp số liệu |
| FR-02 | Lộ trình 30 ngày: 5 giai đoạn, nhiệm vụ/ngày có số lượng; tự đánh dấu hoàn thành | Làm đủ số lượng → nhiệm vụ "Xong"; ngày hoàn thành → viền xanh |
| FR-03 | Luyện Part 2: nghe câu hỏi + 3 đáp án bằng TTS, đáp án ẩn tới khi chấm | Đáp án chỉ hiện chữ A/B/C trước khi chấm; sau chấm hiện nội dung + transcript |
| FR-04 | Luyện Part 3/4: nghe hội thoại/bài nói, trả lời 3 câu | Phát 2 giọng nam/nữ cho hội thoại; có transcript sau khi chấm |
| FR-05 | Luyện Part 5: điền từ, giải thích ngữ pháp, gắn chủ đề | Mỗi câu có giải thích; thống kê % đúng theo chủ đề |
| FR-06 | Luyện Part 7: đoạn văn + 3 câu hỏi | Hiển thị đoạn văn cố định khi làm bài |
| FR-07 | Từ vựng: thẻ lật, nghe phát âm, Leitner, tối đa 10 từ mới/ngày | Từ "Nhớ" lên hộp & lùi lịch ôn; từ "Chưa nhớ" quay lại hộp 1 và lặp lại ngay trong phiên |
| FR-08 | Sổ lỗi: lưu câu sai, làm lại; làm đúng thì gỡ khỏi sổ | Câu sai xuất hiện trong Sổ lỗi; làm đúng → biến mất |
| FR-09 | Thi thử mini có bấm giờ: 32 câu/22 phút, nghe 1 lần, chấm cuối bài | Hết giờ tự nộp; câu chưa làm tính sai; lưu lịch sử + biểu đồ |
| FR-10 | Ưu tiên chọn câu: chưa làm → từng sai → lâu chưa ôn | Phiên luyện tập không lặp câu cũ khi còn câu mới |
| FR-11 | Cài đặt: ngày bắt đầu, tốc độ/giọng đọc, chế độ nghe 1 lần | Lưu và áp dụng ngay |
| FR-12 | Xuất/nhập tiến độ JSON; xóa dữ liệu có xác nhận | Nhập file sai định dạng → báo lỗi, không ghi đè |
| FR-13 | Nhập thêm từ vựng, câu Part 2, Part 5 bằng JSON | JSON sai → báo lỗi; dòng sai cấu trúc bị bỏ qua |
| FR-14 | Mẹo chiến lược theo Part | Có trang tĩnh |
| FR-15 | Thẻ từ vựng hiển thị họ từ (n/v/adj/adv) kèm nghĩa và nút nghe từng dạng; từ khóa chính được tô nổi bật | Mở mặt sau thẻ thấy đủ các dạng; từ không có họ từ rõ ràng thì bỏ qua |
| FR-16 | Chất lượng giọng nghe: ưu tiên giọng neural, xoay vòng accent Mỹ/Anh/Úc/Canada, ưu tiên file ghi âm thật `audio/p34-<n>.mp3` nếu có | Không có file/giọng neural vẫn phát được bằng giọng mặc định, không báo lỗi |

## 5. Quy tắc nghiệp vụ
- **BR-01** Mỗi ngày tối đa 10 từ mới; thẻ đến hạn ôn tối đa 25/phiên.
- **BR-02** Lịch ôn từ vựng theo hộp: 1→+1 ngày, 2→+2, 3→+4, 4→+7, 5→+15; trả lời sai → về hộp 1.
- **BR-03** Part 2/Part 5: 1 câu = 1 đơn vị đếm; Part 3/4 và Part 7: 1 bộ/bài = 1 đơn vị.
- **BR-04** Điểm ước lượng từ tỷ lệ đúng theo đường cong xấp xỉ (30%→~120, 50%→~260, 70%→~380, 85%→~450, 100%→495). **Chỉ tham khảo**, không phải bảng quy đổi chính thức.
- **BR-05** Thi thử: nghe mỗi đoạn 1 lần; không xem đáp án đến khi nộp.
- **BR-06** Nội dung bài tập tự soạn, không sao chép đề bản quyền.

## 6. Yêu cầu phi chức năng
| ID | Nội dung |
|---|---|
| NFR-01 | Chạy hoàn toàn phía client; không backend/database; triển khai GitHub Pages |
| NFR-02 | Dữ liệu lưu `localStorage`; có xuất/nhập để sao lưu |
| NFR-03 | Dùng được trên điện thoại (responsive) |
| NFR-04 | Không chứa token/khóa API; không thu thập dữ liệu cá nhân; escape mọi dữ liệu nhập vào |
| NFR-05 | TTS cần Chrome/Edge (chất lượng giọng phụ thuộc hệ điều hành) |
| NFR-06 | Không có console error ở các luồng chính |

## 7. Luồng chính
```mermaid
flowchart TD
  A[Mở tool] --> B[Xem nhiệm vụ hôm nay]
  B --> C{Chọn nhiệm vụ}
  C --> V[Thẻ từ vựng]
  C --> L[Part 2 / Part 3-4: nghe]
  C --> R[Part 5 / Part 7: đọc]
  L --> G[Chấm + giải thích + transcript]
  R --> G
  G -->|Sai| E[(Sổ lỗi)]
  G --> P[Cập nhật tiến độ ngày]
  E --> W[Làm lại câu sai]
  W --> P
  V --> P
  P --> M{Ngày mốc 1/10/20/30?}
  M -->|Có| T[Thi thử mini + điểm ước lượng]
  M -->|Không| B
```

## 8. Lộ trình 30 ngày (tóm tắt)
| Tuần | Trọng tâm | Khối lượng/ngày (≈) |
|---|---|---|
| 1 (ngày 1–7) | Từ loại, từ vựng công sở; làm quen Part 2/5/3 | 15 thẻ + 8 Part 2 + 8 Part 5 + 1 bộ Part 3/4 (~50–60') + học giải thích |
| 2 (8–14) | Thì, hòa hợp chủ vị, bị động; thêm Part 7 | + 1 bài Part 7, 2 bộ Part 3/4, ôn Sổ lỗi |
| 3 (15–21) | Giới từ, liên từ, mệnh đề quan hệ; đọc nhanh | 20 thẻ, 10 Part 2, 10 Part 5 |
| 4 (22–28) | Tổng ôn điểm yếu, bấm giờ | 12 Part 5, 2 bài Part 7 |
| 5 (29–30) | Nước rút, thi thử cuối | Thi thử + Sổ lỗi |
Ngày thi thử: 1, 10, 20, 30. Thời lượng hiển thị trong tool đã cộng ~15' để đọc giải thích và ghi chú; thực tế nên dành tổng 90–120'/ngày, thêm 20–30' nghe thụ động.

## 9. Mô hình dữ liệu (localStorage `toeic30_v1`)
```mermaid
erDiagram
  STATE ||--o{ VOCAB_CARD : has
  STATE ||--o{ QUESTION_STAT : has
  STATE ||--o{ DAY_COUNTER : has
  STATE ||--o{ MOCK_RESULT : has
  VOCAB_CARD { string word PK; int box; date due }
  QUESTION_STAT { string questionId PK; int correct; int wrong; long lastTime }
  DAY_COUNTER { date day PK; int vocab; int p2; int p5; int p34; int p7; int review; int mock }
  MOCK_RESULT { date day; int listeningEst; int readingEst; int total }
```

## 10. Rủi ro
| Rủi ro | Giảm thiểu |
|---|---|
| Kho câu hỏi còn nhỏ (101 từ, 24 Part 2, 8 bộ Part 3/4, 40 Part 5, 6 bài Part 7) → lặp lại | Bổ sung thêm theo đợt qua JSON; kết hợp đề ETS chính thức |
| TTS không giống giọng thi thật | Dùng Edge (giọng Natural), xoay accent, thêm file ghi âm thật vào `audio/`, nghe thêm podcast/video tiếng Anh |
| Điểm ước lượng lệch điểm thật | Gắn nhãn "tham khảo"; đối chiếu với đề ETS thật |
| Mất dữ liệu khi xóa cache | Xuất JSON định kỳ |
| Không đủ thời gian học | Ưu tiên Part 2 → Part 5 → Part 3 → Part 7 |

## 11. Câu hỏi mở
1. Có thể dành bao nhiêu phút mỗi ngày (giả định 90–120)?
2. Ngày thi dự kiến và có đề ETS chính thức để làm thi thử không?
3. Điểm 350 chia Listening/Reading thế nào (để chỉnh trọng tâm)?
4. Có cần bổ sung Part 1 (mô tả tranh) – cần ảnh, nên dùng nguồn ngoài?
5. Có cần đồng bộ nhiều thiết bị (cần Cloudflare Worker/KV hoặc Gist) không?
