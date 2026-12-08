# Luật đổi quà cho vòng quay — thiết kế ngắn

Ngày: 2026-12-08

## Mục đích

Vòng quay dùng cho trò đổi quà của 50 người trong tiệc Noel Secomus × BOGOS. Quay trúng ô nào thì app làm theo luật của ô đó: bốc 1 người, 1 tháng hoặc 1 quê, rồi hiện kết quả lên màn hình chiếu. App phải nhớ ai, tháng nào, quê nào đã ra để không bị lặp.

## Sáu ô và luật

| Ô | Tên trên vòng quay | Khi trúng | Luật |
|---|---|---|---|
| 1 | Chỉ định người mở quà | Bốc 1 người | Dùng chung nhóm `chosen` với ô 3: ai đã ra ở ô 1 hoặc ô 3 thì không ra lại ở cả hai ô |
| 2 | Đổi quà cùng tháng sinh | Bốc 1 tháng (1–12) | Tháng đã ra thì không ra lại |
| 3 | Chọn quà mình thích | Bốc 1 người | Nhóm `chosen` (như ô 1) |
| 4 | Quà từ ông già Noel | Bốc 1 người | Nhóm `santa` riêng, tối đa 6 lượt; ai đã nhận thì không ra lại ở ô này. Người đã ra ở ô 1/3 vẫn có thể ra ở ô 4 |
| 5 | Truyền quà sang phải | Không bốc | Chỉ hiện luật |
| 6 | Đổi quà cùng quê | Bốc 1 quê trong danh sách quê | Quê đã ra thì không ra lại *(mình đề xuất, bạn chưa phản đối)* |

**Khi ô hết lượt** (ô 4 đủ 6 lần, ô 2 hết 12 tháng, ô 6 hết quê, ô 1/3 hết 50 người): ô vẫn nằm trên vòng quay nhưng làm mờ, có chữ "Hết lượt", và vòng quay không bao giờ dừng ở đó nữa. Vòng quay chọn đều giữa các ô còn lượt. *(Bạn đã chọn)*

## Cách làm: luật ghi vào từng ô trong `config.js` (bạn đã chọn cách A)

Các cách đã cân nhắc:

- **A. Luật ghi vào từng ô trong `config.js`.** Phần code xử lý luật dùng chung cho mọi ô. Trong ⚙ vẫn sửa được tên và mô tả ô. ← **đã chọn**
- B. Viết cứng 6 ô vào code. Ít code nhất nhưng mất tính năng sửa ô.
- C. Cho chọn luật ngay trong ⚙. Phần cài đặt rối hơn hẳn, trong khi chỉ cần chỉnh một lần trước tiệc.

Ví dụ khai báo:

```js
players: ["Boss Tiến", "Mai Diệu Ly", /* … 50 người */],
hometowns: [],   // bạn sẽ gửi sau
tasks: [
  { title: "Chỉ định người mở quà", desc: "…", rule: { pick: "person", pool: "chosen" } },
  { title: "Đổi quà cùng tháng sinh", desc: "…", rule: { pick: "month" } },
  { title: "Chọn quà mình thích", desc: "…", rule: { pick: "person", pool: "chosen" } },
  { title: "Quà từ ông già Noel", desc: "…", rule: { pick: "person", pool: "santa", max: 6 } },
  { title: "Truyền quà sang phải", desc: "…" },
  { title: "Đổi quà cùng quê", desc: "…", rule: { pick: "hometown" } },
]
```

- `pick`: kiểu bốc, gồm `person`, `month` hoặc `hometown`. Ô không có `rule` thì không bốc gì.
- `pool`: tên nhóm dùng để theo dõi những gì đã ra. Các ô cùng `pool` thì dùng chung một danh sách đã ra. Nếu không ghi thì lấy tên nhóm bằng `pick`.
- `max`: số lượt tối đa của nhóm (không bắt buộc).

## Hoạt động

1. **Quay:** vòng quay chỉ chọn trong các ô còn lượt. Mỗi ô còn lượt có xác suất bằng nhau (vẫn dùng `crypto.getRandomValues`).
2. **Bốc:** khi vòng quay dừng, app bốc ngay 1 giá trị trong những giá trị còn lại của nhóm, rồi ghi vào danh sách đã ra. Vì ghi ngay lúc dừng nên lỡ tải lại trang cũng không bị mất kết quả.
3. **Thẻ kết quả:** hiện tên ô, sau đó tên người, tháng hoặc quê chạy lướt khoảng 2 giây kèm tiếng tích tắc, rồi dừng ở giá trị đã bốc, kèm tiếng chuông. Cuối cùng là mô tả và nút "Tiếp tục". Ở chế độ giảm chuyển động thì hiện thẳng kết quả.
4. **Lịch sử:** khung "Kết quả đã quay" và hộp lịch sử ghi thêm kết quả bốc, ví dụ "Quà từ ông già Noel · Boss Tiến" hoặc "Đổi quà cùng tháng sinh · Tháng 7".
5. **Hết sạch:** chỉ xảy ra khi ⚙ không còn ô nào không có luật. Lúc đó nút QUAY bị khoá và hiện lời nhắc "Bắt đầu ván mới".

## Cài đặt (⚙)

- Thêm mục **Người chơi**: một ô để dán tên, mỗi dòng một người, có hiện số người (ví dụ "50 người"). Mặc định là 50 người bạn đã gửi.
- Thêm mục **Danh sách quê**: dán giống như trên. Khi danh sách còn trống, ô 6 chỉ hiện luật, không bốc và không bị làm mờ. *(mình tự quyết)*
- Thêm mục **Tình hình ván**, ví dụ: "Đã gọi (ô 1, 3): 12/50 · Quà Noel: 2/6 · Tháng đã ra: 3, 7 · Quê đã ra: …".
- Thêm nút **Bắt đầu ván mới** (có hỏi xác nhận): xoá danh sách đã ra và lịch sử, giữ nguyên danh sách người, danh sách quê và các ô.
- Mỗi ô trong phần sửa có thêm nhãn nhỏ ghi luật, chỉ để đọc, ví dụ "Bốc 1 người · nhóm chosen · tối đa 6". Ô mới thêm thì không có luật. "Khôi phục mặc định" lấy lại cả luật trong `config.js`.

## Lưu trữ

Mọi thứ lưu trên trình duyệt (localStorage) của máy chiếu:

- `xxnoel.tasks.v2`: các ô kèm luật. *(Đổi từ v1 lên v2 để máy đang lưu 6 ô cũ không có luật tự lấy bản mới.)*
- `xxnoel.players.v1`, `xxnoel.hometowns.v1`: danh sách người và danh sách quê.
- `xxnoel.game.v1`: những gì đã ra theo từng nhóm, ví dụ `{ chosen: ["Boss Tiến"], santa: [], month: [7], hometown: [] }`.
- Nếu sửa danh sách người giữa ván thì tên đã ra mà không còn trong danh sách sẽ bị bỏ qua.

## Phạm vi file

- `src/config.js`: danh sách người, danh sách quê, 6 ô mới kèm luật.
- `src/lib/game.js` (mới): logic thuần, gồm kiểm tra ô còn lượt và bốc giá trị. Không dùng React nên kiểm tra được bằng Node.
- `src/App.jsx`: thêm state ván chơi, bốc giá trị khi dừng, nối các phần với nhau.
- `src/components/Wheel.jsx`: chỉ chọn trong các ô còn lượt, vẽ ô "Hết lượt".
- `src/components/Dialogs.jsx`: thẻ kết quả có hiệu ứng tên chạy, thêm các mục mới trong cài đặt, lịch sử ghi kết quả bốc.
- `src/components/ResultsPanel.jsx`: ghi kết quả bốc.
- `src/game.css` (mới, import trong `main.jsx`): CSS cho phần mới. *(Mình tự quyết: để riêng file vì `styles.css` đang có thay đổi chưa commit của bạn.)*
- Không động vào `Sky.jsx`, `ShootingStars.jsx` hay cảnh 3D.

## Ngoài phạm vi

- **Bốc lại khi người được gọi vắng mặt.** Hiện tại ai đã ra thì tính luôn. Nếu bạn muốn có nút "Bốc lại" trên thẻ kết quả thì nói mình.
- Gắn tháng sinh hoặc quê cho từng người. Không cần, vì người trong phòng tự biết mình thuộc tháng nào, quê nào.
- Đồng bộ giữa nhiều máy.

## Kiểm tra

- Chạy `src/lib/game.js` bằng Node để kiểm tra: ô 4 hết sau 6 lượt, ô 1/3 không lặp tên của nhau, tháng không lặp, vòng quay không bao giờ chọn ô đã hết lượt.
- `npm run build` phải chạy được.
- Mở app, quay thử vài lượt, xem thẻ kết quả, lịch sử, cài đặt và nút "Bắt đầu ván mới".
