# Trời đêm + Ngân Hà đẹp hơn (giao diện Đêm tuyết)

## Vì sao
Vòng quay chiếu cho cả phòng xem ở tiệc Giáng sinh. Trời đêm hiện tại: Ngân Hà chỉ là một vệt mờ xám xanh (khó nhận ra, lại bị khung "Kết quả" che), nền trời một màu navy, chân trời không có chiều sâu. Người dùng muốn trời đêm và Ngân Hà thật đẹp, trông như thật; ưu tiên đẹp.

## Mục tiêu
- Ngân Hà kiểu ảnh chụp phong cảnh đêm: lõi vàng cam sáng nằm trên dãy núi ở khoảng trời trống, né khung kết quả kể cả khi khung đã đầy lượt quay (màn hình rộng: khe giữa cây thông trái và vòng quay, dải vươn lên sau trăng; màn hình hẹp: bên phải); mây sao lổn nhổn, vệt bụi tối dạng sợi, vài đám tinh vân hồng, hàng chục nghìn sao li ti dày lên trong dải.
- Trời: đỉnh gần đen, xanh dần xuống, dải sáng rất nhạt sát chân trời.
- Sao nhiều màu (xanh / trắng / vàng / cam), sao sáng có quầng + tia; chòm Orion ở khoảng trống giữa tiêu đề và thẻ BOGOS; khoảng 200 sao lấp lánh; không sao nào nằm trên đĩa trăng.
- Trăng lưỡi liềm (phần tối có ánh tro), trên bên trái giữa thẻ logo và tiêu đề (cùng phía nguồn sáng của cảnh 3D), quầng nhỏ lại.
- 2–3 lớp núi tuyết xa mờ dần trong sương, nằm sau cây thông / tuyết 3D.
- Đêm tuyết là giao diện mặc định cho mọi máy (kể cả máy từng chọn giao diện khác).

## Không làm
- Không cực quang, không cho trời quay liên tục (WebGL toàn màn hình).
- Không đổi sao băng (mưa sao băng là lựa chọn trước đó của người dùng), xe tuần lộc, cảnh 3D, vòng quay.
- Đỏ Noel và Xanh thông giữ nguyên trời như cũ.

## Chống mục tiêu
- Màn mở đầu bị khựng, hoặc laptop yếu chậm đi.
- Ngân Hà làm khó đọc tiêu đề / khung kết quả.
- Vân ô vuông / phân tầng màu trên nền trời tối (lý do code cũ tự cộng điểm ảnh thay vì dùng gradient canvas).

## Ràng buộc
- Chế độ đồ hoạ Nhẹ: ít sao hơn, độ phân giải thấp hơn, sao đứng yên.
- prefers-reduced-motion: sao không lấp lánh.
- Màn hình hẹp (≤ 1100px, ≤ 860px) vẫn đẹp: bố cục theo tỉ lệ màn hình.

## Cách làm (đã chọn A)
- **A. Vẽ một lần, tính trong Web Worker (chọn).** Hàm thuần (không DOM) tính ảnh Ngân Hà + núi + danh sách sao; worker chạy nó để không chặn luồng chính; nếu không tạo được worker thì chạy thẳng. Mỗi khung hình gần như không tốn gì; chỉ một canvas nhỏ vẽ lại ~200 sao lấp lánh (~24 hình/giây).
- B. Shader WebGL chạy liên tục: chuyển động được nhưng tốn GPU toàn màn hình mỗi khung hình, tranh với cảnh 3D trên laptop yếu.
- C. Ảnh chụp Ngân Hà thật: bản quyền, bố cục cố định không vừa mọi tỉ lệ, lệch tông với cảnh 3D.

## Quyết định của người xây (Claude)
- Đổi khoá lưu giao diện sang `xxnoel.theme.v2` để mọi máy về Đêm tuyết một lần.
- Hàm sinh trời đặt trong module thuần, có test bằng `node --test` (tính tất định theo hạt giống, kích thước buffer, sao không nằm dưới núi).
- Toạ độ lõi Ngân Hà, Orion, đường núi tính theo tỉ lệ khung nhìn, chỉnh bằng ảnh chụp màn hình ở 1600×900, 1920×1080, 1280×800, 1024×768.
