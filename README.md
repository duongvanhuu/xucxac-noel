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
- **Máy yếu bị giật:** ⚙ → **Đồ hoạ** → **Nhẹ (máy yếu)** (tắt bóng đổ, giảm độ nét cảnh 3D, ít tuyết hơn).
  Vẫn giật thì chọn **Siêu nhẹ (máy rất yếu)**: không cảnh 3D (dùng hình vẽ tĩnh), không tuyết rơi, không sao băng,
  đèn và chữ đứng yên; vòng quay, ô trúng loé sáng và pháo giấy vẫn giữ. Mặc định là **Tự động**: máy chạy chậm sẽ tự
  hạ xuống Nhẹ, vẫn chậm thì xuống Siêu nhẹ, và nhớ cho lần mở sau. Việc hạ chỉ diễn ra giữa các lượt (không bao giờ
  lúc đang quay hay lúc thẻ kết quả đang mở), cảnh mới hiện dần chồng lên cảnh cũ nên không chớp.
- **Cây thông ảnh thật:** bỏ một file PNG nền trong suốt vào `public/assets/`,
  rồi điền `treeImage: "/assets/ten-file.png"` trong `src/config.js`.

## Luật đổi quà

Mỗi ô có thể có `rule` trong `src/config.js` (chỉ sửa ở file này):

| Ô | Khi trúng | Luật |
| --- | --- | --- |
| 1. Truyền quà | — | chỉ hiện luật |
| 2. Chọn quà yêu thích | bốc 1 người | dùng chung danh sách với ô 3–6 |
| 3. Đổi quà lớn nhất | bốc 1 người | như trên |
| 4. Đổi quà bé nhất | bốc 1 người | như trên |
| 5. Chọn 2 người đổi quà | bốc 1 người | như trên |
| 6. Chỉ định người mở quà | bốc 1 người | như trên |
| 7. Đổi quà tháng sinh | bốc 1 tháng 1–12 | tháng đã ra thì không lặp lại |
| 8. Ông già Noel đổi quà | — | chỉ hiện luật |
| 9. Mở quà cùng quê | bốc 1 quê trong `hometowns` | quê đã ra thì không lặp lại |

- **Ô 2–6:** vòng quay chỉ gọi tên 1 người; người đó chọn ai, có out hay không thì mọi người tự xử lý.
  5 ô dùng chung một danh sách nên cả ván không ai bị gọi tên 2 lần (người đã out cũng không bị gọi lại).
- **Vòng đầu:** mỗi ô ra đủ 1 lượt trước (thứ tự ngẫu nhiên), rồi vòng quay mới dừng ngẫu nhiên hoàn toàn — 9 ô thì
  9 lượt đầu ra đủ 9 ô. Lượt ở vòng đầu vẫn bốc người / tháng / quê và trừ lượt như mọi lượt khác.
  Ô đã hết lượt trước khi kịp ra thì bỏ qua. Ô thêm mới hoặc đổi tên giữa ván được tính là chưa ra.
- Ô hết lượt bị làm mờ, đóng dấu “HẾT LƯỢT”, và vòng quay không dừng ở đó nữa.
- Danh sách 50 người (`players`) và danh sách quê (`hometowns`) nằm trong `src/config.js`; cũng sửa được trong ⚙ (mỗi dòng một tên).
- ⚙ → **Tình hình ván** cho biết vòng đầu còn ô nào chưa ra, ai / tháng nào / quê nào đã ra; **Bắt đầu ván mới** xoá
  những thứ đó cùng lịch sử quay.
- Kết quả bốc được lưu trên trình duyệt ngay khi vòng quay dừng, tải lại trang không mất.
- Quay nhầm: trên thẻ kết quả bấm **Quay nhầm? Bỏ lượt này** (bấm 2 lần để chắc chắn) → lượt đó bị xoá khỏi lịch sử,
  người / tháng / quê vừa bốc được trả lại danh sách, ô vừa trúng lại tính là chưa ra ở vòng đầu.
- Chạy kiểm tra logic luật: `npm test`.

## Vòng quay thứ hai: Thử thách Ông già Noel (`/santa`)

Mở `http://localhost:5173/santa` (bản deploy: `https://<tên-miền>/santa`). Nội dung nằm ở `santa` trong `src/config.js`.

| Ô | Khi trúng |
| --- | --- |
| 1. Quà từ ông già Noel | bốc 1 người — “Chúc mừng bạn đã nhận được món quà từ ông già Noel!”; tối đa **4 lượt** |
| 2. Santa Ho Ho Ho | bốc 3 người; **1 lượt** |
| 3. Đấu mắt | bốc 2 người; **1 lượt** |
| 4. Santa says | bốc 3 người; **1 lượt** |
| 5. Đọc nhanh không vấp | bốc 3 người; **1 lượt** |

- **Tách riêng khỏi trang chính:** ô, ván chơi, lịch sử và phần sửa trong ⚙ lưu bằng khoá riêng (`xxsanta.*`),
  chơi trang này không ảnh hưởng ván đổi quà. Danh sách người chơi vẫn là 50 người trong `config.players`.
- **Ai đã được gọi tên thì bị loại luôn:** cả 5 ô dùng chung một danh sách, người đã ra ở bất kỳ ô nào không bao giờ
  bị gọi lại. Khung bên phải hiện “Còn N/50 người chưa được gọi tên”; ⚙ → Tình hình ván liệt kê những người đã ra.
- **Mỗi ô ra có hạn:** ô quà có `limit: 4`, mỗi ô trò chơi có `limit: 1`. Ô trúng đủ số lần thì bị làm mờ, đóng dấu
  “HẾT LƯỢT” và vòng quay không bao giờ dừng ở đó nữa. Cả ván có đúng **8 lượt**. Một ván gọi tên 15 người
  (4 người nhận quà, 3 + 2 + 3 + 3 người chơi trò chơi).
- **Ngẫu nhiên hoàn toàn** (`firstRound: false`, không có vòng đầu như trang chính): mỗi lượt như rút 1 lá thăm trong
  các lá còn lại — 4 lá quà + 4 lá trò chơi. Ô quà còn 4 lượt thì dễ trúng gấp 4 lần một ô trò chơi; lượt nào (kể cả
  lượt cuối) cũng có khoảng 1/2 khả năng ra quà, nên tới lượt cuối vẫn chưa biết trước ô nào.
- Quay nhầm → **Bỏ lượt này**: người vừa bốc được trả lại danh sách, ô quà vừa trúng được trả lại 1 lượt.
- Trường mới trong ô (dùng được ở cả hai trang): `id` (mã riêng, cần khi nhiều ô trùng tên), `rule.count`
  (số người bốc một lượt), `limit` (số lần tối đa ô được trúng), `pickLabel` (nhãn trên tên được bốc).
- Thêm đường dẫn mới: khai báo trong `src/games.js` và thêm vào `vercel.json` (để Vercel trả về `index.html`).

## Phím tắt

- `Space` hoặc bấm vào vòng quay: quay
- `F`: bật/tắt toàn màn hình (dùng cho máy chiếu)
- `M`: bật/tắt âm thanh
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
src/lib/sound.js            ← âm thanh tổng hợp (không cần file nhạc)
src/styles.css              ← toàn bộ CSS, gồm 3 bộ giao diện
```

Kết quả dùng `crypto.getRandomValues` nên mỗi ô có xác suất bằng nhau.

## Nguồn tài nguyên

- Mô hình người tuyết 3D: [“Winter Snowman”](https://greyfroggames.itch.io/winter-snowman) © 2024 GreyFrogGames, giấy phép [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). File gốc (87,7 MB) đã được nén còn ~1 MB (texture WebP 512px, nén lưới meshopt) thành `src/assets/models/snowman.glb`. Trong cảnh, tuyết được giảm độ bóng, và mũ, khăn của người tuyết nhỏ được đổi từ đỏ sang xanh lá. Dòng ghi nguồn cũng hiện trong hộp Cài đặt.
