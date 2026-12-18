/*
 * CẤU HÌNH MINIGAME — sửa file này để đổi nội dung mặc định.
 * (Trên trang web cũng có nút ⚙ để sửa nhanh; thay đổi đó chỉ lưu trên trình duyệt của máy đang mở.)
 *
 * tasks: từ 2 đến 12 mục — mỗi mục là một ô trên vòng quay (theo thứ tự 1, 2, 3…).
 * Tên nên ngắn (≤ 20 ký tự) để hiển thị đẹp trên vòng quay.
 *
 * rule (không bắt buộc) — luật của ô, chỉ sửa được ở file này:
 *   pick: "person" (bốc 1 người trong players), "month" (bốc 1 tháng 1–12), "hometown" (bốc 1 quê trong hometowns)
 *   pool: tên nhóm. Các ô cùng nhóm dùng chung danh sách "đã ra" → không lặp giữa các ô đó.
 *         Bỏ trống = nhóm riêng theo pick.
 *   max:  số lượt tối đa của nhóm. Hết lượt → ô bị làm mờ "Hết lượt", vòng quay không dừng ở đó nữa.
 * Ô không có rule: chỉ hiện mô tả.
 *
 * Vòng đầu (áp dụng cho mọi ô): mỗi ô ra đủ 1 lượt trước, thứ tự ngẫu nhiên, rồi vòng quay mới dừng ngẫu nhiên
 * hoàn toàn. Ví dụ 6 ô → 6 lượt đầu ra đủ 6 ô. Lượt ở vòng đầu vẫn bốc và trừ lượt theo rule của ô như bình thường.
 */
const config = {
  merry: "Merry Christmas 2026",
  title: "Vòng Quay Giáng Sinh",
  subtitle: "Quay một vòng — nhận ngay thử thách của Ông già Noel!",

  // giao diện mặc định: "noel" (đỏ), "night" (đêm tuyết xanh), "pine" (xanh thông)
  theme: "night",

  // Cây thông lớn bên trái mặc định được vẽ bằng code (lá kim, đèn, quả châu).
  // Muốn dùng ảnh cây thông thật: bỏ file PNG nền trong suốt vào public/assets/
  // rồi điền đường dẫn, ví dụ "/assets/cay-thong.png". Để trống = dùng cây vẽ.
  treeImage: "",

  // 50 người tham gia — mỗi dòng một người (cũng sửa được trong ⚙)
  players: [
    "Boss Tiến",
    "Mai Diệu Ly",
    "Nguyễn Thị Trà My",
    "Nguyễn Thanh Ly",
    "Phạm Hồng Sơn",
    "Vũ Duy Huy",
    "Đàm Thị Thảo Oanh",
    "Trần Thị Lệ Quyên",
    "Nguyễn Thị Kim Chi",
    "Trần Thảo Nhi",
    "Nông Đình Chiến",
    "Đỗ Khánh Linh",
    "Nguyễn Xuân Sơn",
    "Cung Thị Thu Trang",
    "Phạm Tuấn Đức",
    "Đinh Thị Hồng Lâm",
    "Trần Quang Thắng",
    "Nguyễn Tiến Đạt",
    "Ngô Văn Lương",
    "Dương Văn Hữu",
    "Nguyễn Thị Hà Ngân",
    "Đoàn Đình Phúc",
    "Nguyễn Văn Dũng",
    "Nguyễn Thị Hậu",
    "Đào Thị Hường",
    "Tống Mạnh Long",
    "Lê Văn Hương",
    "Vũ Duy Hoàng",
    "Tô Thị Thanh Huyền",
    "Nguyễn Duy Thành",
    "Lê Văn Cường",
    "Đồng Xuân Phong",
    "Tăng Mạnh Đạt",
    "Nguyễn Huy Hoàng",
    "Vũ Đức Minh",
    "Ngô Văn Chiến",
    "Nguyễn Công Phương Anh",
    "Nguyễn Lê Minh Anh",
    "Trần Minh Quân",
    "Bùi Hạnh Dung",
    "Nguyễn Hoàng Bảo Trân",
    "Nguyễn Hà Trang",
    "Nguyễn Trần Phương Linh",
    "Trần Huy Hoàng",
    "Trần Thị Hồng Ngọc",
    "Hồng Thùy Linh",
    "Nguyễn Thục Anh",
    "Lê Mai Ngọc Diệp",
    "Trần Thị Phước Hải",
    "Nguyễn Gia Linh",
  ],

  // các quê cho ô "Mở quà cùng quê" — mỗi quê một dòng, không lặp (cũng sửa được trong ⚙).
  // Không có Hà Nội: quá nhiều người (11) cùng mở quà một lúc.
  hometowns: [
    "Bắc Ninh",
    "Hải Dương",
    "Nghệ An",
    "Lào Cai",
    "Thái Bình",
    "Phú Thọ",
    "Nam Định",
    "Thanh Hóa",
    "Quảng Ninh",
  ],

  // 5 ô bốc người (ô 2–6) dùng chung một danh sách: ai đã được gọi tên ở 1 ô thì không bị gọi lại ở cả 5 ô
  // (người đã out cũng không bị gọi nữa). Vòng quay chỉ hiện 1 người, người đó chọn ai / out hay không thì tự xử lý.
  tasks: [
    {
      title: "Truyền quà",
      desc: "Mọi người cùng truyền món quà đang cầm cho người bên cạnh.",
    },
    {
      title: "Chọn quà yêu thích",
      desc: "Người được gọi tên chọn món quà mình thích nhất, giữ luôn món đó và out.",
      rule: { pick: "person" },
    },
    {
      title: "Đổi quà lớn nhất",
      desc: "Người được gọi tên đổi quà của mình lấy phần quà lớn nhất.",
      rule: { pick: "person" },
    },
    {
      title: "Đổi quà bé nhất",
      desc: "Người được gọi tên đổi quà của mình lấy phần quà bé nhất.",
      rule: { pick: "person" },
    },
    {
      title: "Chọn 2 người đổi quà",
      desc: "Người được gọi tên chọn 2 người đổi quà cho nhau.",
      rule: { pick: "person" },
    },
    {
      title: "Chỉ định người mở quà",
      desc: "Người được gọi tên chỉ định một người mở quà (có thể cho người đó out).",
      rule: { pick: "person" },
    },
    {
      title: "Đổi quà tháng sinh",
      desc: "Ai sinh vào tháng này thì đổi quà cho nhau.",
      rule: { pick: "month" },
    },
    {
      title: "Ông già Noel đổi quà",
      desc: "Cả phòng nhắm mắt lại. Ông già Noel đi đổi quà của mọi người — mở mắt ra mới biết mình đang cầm quà nào!",
    },
    {
      title: "Mở quà cùng quê",
      desc: "Ai có quê ở đây thì mở món quà mình đang cầm.",
      rule: { pick: "hometown" },
    },
  ],
};

export default config;

export const THEMES = [
  { id: "noel", label: "Đỏ Noel", swatch: "linear-gradient(135deg, #d5323c, #7f111a)" },
  { id: "night", label: "Đêm tuyết", swatch: "linear-gradient(135deg, #24508f, #06142f)" },
  { id: "pine", label: "Xanh thông", swatch: "linear-gradient(135deg, #1f8a52, #062a17)" },
];

export const MIN_TASKS = 2;
export const MAX_TASKS = 12;
