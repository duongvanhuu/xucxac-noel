# Vòng Quay Giáng Sinh · Secomus × BOGOS

Minigame vòng quay may mắn (kiểu Wheel of Names) cho tiệc Noel: mỗi ô là một thử thách.
Viết bằng React + Vite.

## Chạy trên máy

```bash
npm install
npm run dev        # mở http://localhost:5173
npm run build      # tạo bản phát hành trong thư mục dist/
npm run preview    # xem thử bản build
```

## Đổi nội dung

- **Áp dụng cho mọi người:** sửa `src/config.js` (tiêu đề, danh sách ô 2–12 mục, giao diện mặc định) rồi deploy lại.
- **Sửa nhanh tại chỗ:** bấm ⚙ góc trên phải → sửa ô, thêm/xoá ô, đổi giao diện → Lưu.
  Chỉ lưu trên trình duyệt của máy đang mở (localStorage).
- **Mô tả luật của ô** (`desc`) chỉ là ghi chú cho MC trong ⚙, không hiện trên thẻ kết quả: thẻ chỉ hiện tên ô và
  người / tháng / quê được chọn.
- **Máy yếu bị giật:** ⚙ → **Đồ hoạ** → **Nhẹ (máy yếu)** (tắt bóng đổ, giảm độ nét cảnh 3D, ít tuyết hơn).
  Vẫn giật thì chọn **Siêu nhẹ (máy rất yếu)**: không cảnh 3D (dùng hình vẽ tĩnh), không tuyết rơi, không sao băng,
  đèn và chữ đứng yên; vòng quay, ô trúng loé sáng và pháo giấy vẫn giữ. Mặc định là **Tự động**: máy chạy chậm sẽ tự
  hạ xuống Nhẹ, vẫn chậm thì xuống Siêu nhẹ, và nhớ cho lần mở sau. Việc hạ chỉ diễn ra giữa các lượt (không bao giờ
  lúc đang quay hay lúc thẻ kết quả đang mở), cảnh mới hiện dần chồng lên cảnh cũ nên không chớp.
- **Cây thông ảnh thật:** bỏ một file PNG nền trong suốt vào `public/assets/`,
  rồi điền `treeImage: "/assets/ten-file.png"` trong `src/config.js`.
- **Nhạc nền:** `music` trong `src/config.js`. Lặp liên tục, bấm QUAY thì dừng, có kết quả và chuông kêu xong
  (khoảng 3 giây) thì phát lại từ đầu. Trình duyệt chặn tiếng khi chưa ai bấm gì, nên mở trang sẽ thấy màn
  **Bắt đầu**: bấm một cái là vào trang cùng nhạc. Máy nào cho trang tự phát tiếng thì vào thẳng, không có màn này.

## Luật đổi quà

Mỗi ô có thể có `rule` trong `src/config.js` (chỉ sửa ở file này):

| Ô | Khi trúng | Luật |
| --- | --- | --- |
| 1. Truyền quà | — | chỉ hiện tên ô |
| 2. Chọn quà yêu thích | bốc 1 người | dùng chung danh sách với ô 3–6 |
| 3. Đổi quà lớn nhất | bốc 1 người | như trên |
| 4. Đổi quà bé nhất | bốc 1 người | như trên |
| 5. Chọn 2 người đổi quà | bốc 1 người | như trên |
| 6. Chỉ định người mở quà | bốc 1 người | như trên |
| 7. Đổi quà tháng sinh | bốc 1 tháng 1–12 | tháng đã ra thì không lặp lại |
| 8. Ông già Noel đổi quà | — | chỉ hiện tên ô |
| 9. Mở quà cùng quê | bốc 1 quê trong `hometowns` | quê đã ra thì không lặp lại |
| 10. Quà từ ông già Noel | bốc 1 người (thẻ ghi “Người nhận quà”) | đúng **3 lần**, ở lượt 5, 13, 19 (xem dưới); chung danh sách với ô 2–6 |

- **Ô 2–6 và ô 10:** vòng quay chỉ gọi tên 1 người; người đó chọn ai, có out hay không thì mọi người tự xử lý.
  6 ô dùng chung một danh sách nên cả ván không ai bị gọi tên 2 lần (người đã out cũng không bị gọi lại).
- **Vòng 1 (11 lượt):** mọi ô đều ra, 6 lượt đầu theo thứ tự định sẵn:
  1. Truyền quà
  2. Đổi quà tháng sinh
  3. Ông già Noel đổi quà
  4. Mở quà cùng quê
  5. Quà từ ông già Noel
  6. Truyền quà (lần 2)

  Lượt 7–11 là 5 ô bốc người (ô 2–6), thứ tự ngẫu nhiên. Từ lượt 12 (vòng 2 trở đi) quay ngẫu nhiên, trừ 2 lượt
  định sẵn của ô 10. Thứ tự nằm ở `firstRoundOrder` trong `src/config.js` (ghi một ô 2 lần thì ra 2 lần); riêng ô 10
  nằm ở `turns` của ô đó.
  Lượt ở vòng đầu vẫn bốc người / tháng / quê và trừ lượt như mọi lượt khác.
  Ô đã hết lượt trước khi kịp ra thì bỏ qua. Ô thêm mới hoặc đổi tên giữa ván được tính là chưa ra.
- **Ô 10 Quà từ ông già Noel** ra đúng 3 lần, ở các lượt định sẵn (`turns: [5, 13, 19]` trong `src/config.js`):
  - lượt 5: vòng 1.
  - lượt 13 và 19: lượt #2 và #8 của vòng 2 (vòng 1 có 11 lượt nên vòng 2 bắt đầu từ lượt 12).
  - Ngoài các lượt đó, vòng quay không dừng ở ô 10. Đủ 3 lần thì ô bị làm mờ.
  - Thêm / bớt ô làm vòng 1 dài ngắn khác đi thì sửa `turns` theo.
  - Lịch đếm theo lượt của ván, nên trước giờ chơi nhớ bấm ⚙ → **Bắt đầu ván mới** để đếm lại từ lượt 1.
- Ô hết lượt bị làm mờ, đóng dấu “HẾT LƯỢT”, và vòng quay không dừng ở đó nữa.
- Danh sách 47 người (`players`) và danh sách quê (`hometowns`) nằm trong `src/config.js`; cũng sửa được trong ⚙ (mỗi dòng một tên).
- ⚙ → **Tình hình ván** cho biết vòng đầu còn ô nào chưa ra, ai / tháng nào / quê nào đã ra; **Bắt đầu ván mới** xoá
  những thứ đó cùng lịch sử quay.
- Kết quả bốc được lưu trên trình duyệt ngay khi vòng quay dừng, tải lại trang không mất.
- Bỏ lượt: trên thẻ kết quả bấm nút bỏ lượt (bấm 2 lần để chắc chắn) → lượt đó bị xoá khỏi lịch sử, ô vừa trúng
  **không bị trừ lượt** (ví dụ ô quà vẫn còn đủ 3 lượt), người / tháng / quê vừa bốc được trả lại danh sách.
  - Ô có bốc (nút ghi **Bỏ lượt này, quay lại để bốc lại**): lượt quay tiếp theo **dừng đúng ô cũ**, chỉ bốc lại —
    không bốc lại người / tháng / quê vừa bị bỏ (bỏ nhiều lần liền thì tránh hết những người đã bỏ). Người bị bỏ vẫn
    còn trong danh sách cho các lượt sau.
  - Ô không bốc gì (nút ghi **Quay nhầm? Bỏ lượt này**): lượt quay tiếp theo quay bình thường.
- Chạy kiểm tra logic luật: `npm test`.

## Vòng quay thứ hai: Thử thách Ông già Noel (`/santa`)

Mở `http://localhost:5173/santa` (bản deploy: `https://<tên-miền>/santa`). Nội dung nằm ở `santa` trong `src/config.js`.

Trang này **không bốc tên**: quay trúng ô nào thì thẻ kết quả chỉ hiện tên ô đó, MC tự gọi người lên chơi.

| Ô | Số lượt |
| --- | --- |
| 1. Quà từ ông già Noel | tối đa **4 lượt** |
| 2. Santa Ho Ho Ho | **1 lượt** |
| 3. Đấu mắt | **1 lượt** |
| 4. Santa says | **1 lượt** |
| 5. Đọc nhanh không vấp | **1 lượt** |

- **Tách riêng khỏi trang chính:** ô, ván chơi, lịch sử và phần sửa trong ⚙ lưu bằng khoá riêng (`xxsanta.*`),
  chơi trang này không ảnh hưởng ván đổi quà.
- **Mỗi ô ra có hạn:** ô quà có `limit: 4`, mỗi ô trò chơi có `limit: 1`. Ô trúng đủ số lần thì bị làm mờ, đóng dấu
  “HẾT LƯỢT” và vòng quay không bao giờ dừng ở đó nữa. Cả ván có đúng **8 lượt**.
- **Ngẫu nhiên hoàn toàn** (`firstRound: false`, không có vòng đầu như trang chính): mỗi lượt như rút 1 lá thăm trong
  các lá còn lại — 4 lá quà + 4 lá trò chơi. Ô quà còn 4 lượt thì dễ trúng gấp 4 lần một ô trò chơi; lượt nào (kể cả
  lượt cuối) cũng có khoảng 1/2 khả năng ra quà, nên tới lượt cuối vẫn chưa biết trước ô nào.
- Quay nhầm → **Bỏ lượt này**: ô vừa trúng được trả lại 1 lượt.
- Luật từng trò chơi (bốc mấy người, ai thắng) ghi ở `desc` của ô, chỉ hiện trong ⚙ cho MC đọc.
- Trường mới trong ô (dùng được ở cả hai trang): `id` (mã riêng, cần khi nhiều ô trùng tên), `rule.count`
  (số người bốc một lượt), `limit` (số lần tối đa ô được trúng), `pickLabel` (nhãn trên tên được bốc),
  `turns` (các lượt ô bắt buộc ra, xem ô 10 trang chính), `after` / `window` (lịch riêng kiểu khác, xem đầu `src/config.js`).
- Thêm đường dẫn mới: khai báo trong `src/games.js` và thêm vào `vercel.json` (để Vercel trả về `index.html`).

## Phím tắt

- `Space` hoặc bấm vào vòng quay: quay
- `F`: bật/tắt toàn màn hình (dùng cho máy chiếu)
- `M`: bật/tắt âm thanh (cả nhạc nền)
- Rê chuột lên các nút góc trên phải để xem tên nút và phím tắt
- `Esc`: đóng thẻ kết quả

## Deploy lên Vercel (miễn phí)

Vercel tự nhận ra dự án Vite (Build Command `npm run build`, Output Directory `dist`).

```bash
npx vercel          # lần đầu: đăng nhập, giữ nguyên các thiết lập gợi ý
npx vercel --prod
```

Hoặc đẩy lên GitHub rồi vào vercel.com → Add New → Project → Import repo → Deploy.

## Cấu trúc

```
index.html                  ← trang gốc của Vite
public/assets/              ← logo Secomus, BOGOS
vercel.json                 ← cho Vercel trả về index.html ở đường dẫn /santa
src/config.js               ← nội dung, giao diện mặc định (trang chính + `santa` cho trang /santa)
src/games.js                ← chọn vòng quay theo đường dẫn, khoá lưu trình duyệt riêng của từng vòng quay
src/App.jsx                 ← bố cục trang, trạng thái chung
src/components/Wheel.jsx    ← vòng quay (vành kim loại, mặt sơn bóng, chốt), kim chỉ, logic quay, ô trúng sáng lên
src/components/Scene3D.jsx  ← khung chứa cảnh trang trí 3D (tự chuyển sang SVG nếu máy không có WebGL)
src/three/scene.js          ← dựng cảnh 3D (Three.js): ánh sáng, bóng đổ, bố cục theo màn hình, hoạt ảnh
src/three/tree.js           ← cây thông linh sam (cả cây lớn bên trái): tầng cành, tuyết đọng, quả châu, chuỗi hạt, dây đèn, ngôi sao
src/three/gifts.js          ← hộp quà bo góc, giấy gói, ruy băng, nơ hoa, hộp tròn, kẹo gậy
src/three/snowground.js     ← nền tuyết 3D: ụ tuyết, gợn gió, chỗ trũng ánh xanh, ụ tuyết quanh chân vật, hạt lấp lánh
src/three/sleigh.js         ← ông già Noel, xe trượt và 5 tuần lộc bay ngang trời
src/three/drops.js          ← quà rơi từ xe tuần lộc (mỗi lần 1–3 hộp), nảy trên tuyết rồi lún dần
src/three/decor.js          ← hai người tuyết (tải từ mô hình GLB, dự phòng bằng code), vòng nguyệt quế, dây thông
src/three/common.js         ← vật liệu, tán lá, đèn, nơ dùng chung
src/three/textures.js       ← texture vẽ bằng canvas: cành thông, giấy gói, tuyết
src/components/Sky.jsx      ← bầu trời: Đêm tuyết dùng NightSky; giao diện khác: trời sao + Ngân Hà mờ, trăng tròn (xe tuần lộc vẽ phẳng chỉ dùng khi không có 3D)
src/components/NightSky.jsx ← trời Đêm tuyết: nhận ảnh từ worker, sao sáng lấp lánh, dãy núi xa
src/components/ShootingStars.jsx ← mưa sao băng trên canvas: 3 cỡ sao, đuôi nhiều lớp, đầu sao 4 cánh, bụi sao, đợt mưa sao băng
src/components/Scenery.jsx  ← bản trang trí SVG dự phòng
src/components/SnowCanvas.jsx ← tuyết rơi nhiều tầng xa gần (hạt mềm, tinh thể, bokeh, gió giật), pháo giấy hai mặt bắn từ hai bên vòng quay
src/components/ResultsPanel.jsx ← khung "Kết quả đã quay" bên phải
src/components/Dialogs.jsx  ← thẻ kết quả, lịch sử, cài đặt
src/lib/wheel.js            ← hình học vòng quay: lật chữ ở nửa trái cho đọc xuôi, chọn 1 hay 2 dòng cho tên ô (có kiểm tra trong npm test)
src/lib/nightsky.js         ← vẽ trời sao, Ngân Hà, mặt trăng (tròn / lưỡi liềm) trên canvas (chỉ vẽ một lần, không tốn gì mỗi khung hình)
src/lib/galaxy.js           ← trời Đêm tuyết như ảnh chụp: Ngân Hà lõi vàng, bụi tối, tinh vân, chòm Orion, núi tuyết xa (tính trong galaxy.worker.js, có kiểm tra trong npm test)
src/lib/skyjob.js           ← điều phối worker vẽ trời: bỏ việc cũ khi cửa sổ đổi cỡ, tự vẽ trên luồng chính nếu worker hỏng (có kiểm tra trong npm test)
src/lib/math.js             ← hàm toán nhỏ dùng chung (clamp01, smooth)
src/lib/pine.js             ← vẽ lá kim bằng SVG cho bản dự phòng
src/components/StartScreen.jsx ← màn Bắt đầu, chỉ hiện khi trình duyệt chặn tiếng lúc mở trang
src/lib/sound.js            ← tiếng quay, chuông kết quả (tổng hợp) và nhạc nền (file mp3)
src/styles.css              ← toàn bộ CSS, gồm 3 bộ giao diện
```

Kết quả dùng `crypto.getRandomValues` nên mỗi ô có xác suất bằng nhau.

## Nguồn tài nguyên

- Mô hình người tuyết 3D: [“Winter Snowman”](https://greyfroggames.itch.io/winter-snowman) © 2024 GreyFrogGames, giấy phép [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). File gốc (87,7 MB) đã được nén còn ~1 MB (texture WebP 512px, nén lưới meshopt) thành `src/assets/models/snowman.glb`. Trong cảnh, tuyết được giảm độ bóng, và mũ, khăn của người tuyết nhỏ được đổi từ đỏ sang xanh lá. Dòng ghi nguồn cũng hiện trong hộp Cài đặt.
