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
- **Máy yếu bị giật:** ⚙ → **Đồ hoạ** → **Nhẹ (máy yếu)**. Mặc định là **Tự động**: máy chạy chậm sẽ tự chuyển
  sang Nhẹ (tắt bóng đổ, giảm độ nét cảnh 3D, ít tuyết hơn) và nhớ cho lần mở sau.
- **Cây thông ảnh thật:** bỏ một file PNG nền trong suốt vào `public/assets/`,
  rồi điền `treeImage: "/assets/ten-file.png"` trong `src/config.js`.

## Luật đổi quà

Mỗi ô có thể có `rule` trong `src/config.js` (chỉ sửa ở file này):

| Ô | Khi trúng | Luật |
| --- | --- | --- |
| 1. Chỉ định người mở quà | bốc 1 người | chung nhóm `chosen` với ô 3: ai đã ra ở 1 trong 2 ô thì không lặp lại |
| 2. Đổi quà cùng tháng sinh | bốc 1 tháng 1–12 | tháng đã ra thì không lặp lại |
| 3. Chọn quà mình thích | bốc 1 người | nhóm `chosen` |
| 4. Quà từ ông già Noel | bốc 1 người | nhóm `santa`, tối đa 6 lượt |
| 5. Truyền quà sang phải | — | chỉ hiện luật |
| 6. Đổi quà cùng quê | bốc 1 quê trong `hometowns` | quê đã ra thì không lặp lại |

- Ô hết lượt bị làm mờ, đóng dấu “HẾT LƯỢT”, và vòng quay không dừng ở đó nữa.
- Danh sách 50 người (`players`) và danh sách quê (`hometowns`) nằm trong `src/config.js`; cũng sửa được trong ⚙ (mỗi dòng một tên).
- ⚙ → **Tình hình ván** cho biết ai / tháng nào / quê nào đã ra; **Bắt đầu ván mới** xoá những thứ đó cùng lịch sử quay.
- Kết quả bốc được lưu trên trình duyệt ngay khi vòng quay dừng, tải lại trang không mất.
- Quay nhầm: trên thẻ kết quả bấm **Quay nhầm? Bỏ lượt này** (bấm 2 lần để chắc chắn) → lượt đó bị xoá khỏi lịch sử,
  người / tháng / quê vừa bốc được trả lại danh sách.
- Chạy kiểm tra logic luật: `npm test`.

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
src/config.js               ← nội dung, giao diện mặc định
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
src/lib/wheel.js            ← hình học vòng quay: lật chữ ở nửa trái cho đọc xuôi (có kiểm tra trong npm test)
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
