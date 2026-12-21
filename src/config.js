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
  // Tên tỉnh sau sáp nhập (1/7/2025): Hải Dương → Hải Phòng, Nam Định → Ninh Bình, Thái Bình → Hưng Yên,
  // Bắc Giang → Bắc Ninh, Vĩnh Phúc / Hoà Bình → Phú Thọ, Yên Bái → Lào Cai. Số trong ngoặc: số người cùng quê.
  hometowns: [
    "Bắc Ninh", // 5
    "Hải Phòng", // 5
    "Ninh Bình", // 4
    "Hưng Yên", // 3
    "Nghệ An", // 3
    "Phú Thọ", // 3
    "Lào Cai", // 2
    "Quảng Ninh", // 1
    "Thanh Hóa", // 1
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

/*
 * VÒNG QUAY THỬ THÁCH ÔNG GIÀ NOEL — mở ở đường dẫn /santa (ví dụ https://ten-mien.vercel.app/santa).
 * Ván chơi, lịch sử và những gì sửa trong ⚙ của trang này lưu riêng, không ảnh hưởng vòng quay đổi quà ở trang chính.
 *
 * Mọi ô bốc người từ cùng một danh sách: ai đã được gọi tên ở bất kỳ ô nào thì bị loại khỏi danh sách,
 * không bao giờ bị gọi lại nữa (kể cả ở ô khác). Bấm "Quay nhầm? Bỏ lượt này" thì người vừa bốc được trả lại.
 *
 *   id:          mã riêng của ô (cần khi nhiều ô trùng tên), dùng để nhớ ô nào đã ra.
 *   rule.count:  số người bốc cùng lúc.
 *   limit:       số lần tối đa vòng quay được dừng ở ô đó. Trúng đủ số lần thì ô bị làm mờ "HẾT LƯỢT"
 *                và vòng quay không bao giờ dừng ở đó nữa.
 *                Ô quà: 4 lần → tối đa 4 người nhận quà. Mỗi ô trò chơi: 1 lần.
 *                Ô không có limit thì quay vào bao nhiêu lần cũng được, tới khi không còn đủ người.
 *   pickLabel:   nhãn trên tên được bốc (mặc định: "Người được gọi tên").
 *
 * Ngẫu nhiên hoàn toàn (firstRound: false — không có "vòng đầu mỗi ô ra 1 lần trước" như trang chính):
 * mỗi lượt như rút 1 lá thăm trong các lá còn lại — 4 lá quà + 4 lá trò chơi. Ô quà còn 4 lượt thì dễ trúng gấp 4 lần
 * một ô trò chơi (lượt đầu: 4/8 cơ hội ra quà), nên quà rải ngẫu nhiên trong cả ván, tới lượt cuối vẫn chưa biết ô nào.
 * Cả ván đúng 8 lượt; hết 8 lượt thì mọi ô mờ, trang báo ván đã xong.
 */

export const santa = {
  pageTitle: "Vòng Quay Ông Già Noel · Secomus × BOGOS",
  merry: "Merry Christmas 2026",
  title: "Vòng Quay Ông Già Noel",
  subtitle: "Quay một vòng — xem Ông già Noel gọi tên ai!",
  showPeopleLeft: true, // khung bên phải hiện số người chưa được gọi tên
  firstRound: false, // ngẫu nhiên hoàn toàn, xem chú thích ở trên

  // cùng 50 người với trang chính (sửa riêng được trong ⚙ của trang /santa)
  players: config.players,
  hometowns: [],

  tasks: [
    {
      id: "qua",
      title: "Quà từ ông già Noel",
      desc: "Chúc mừng bạn đã nhận được món quà từ ông già Noel!",
      rule: { pick: "person" },
      limit: 4,
      pickLabel: "Người nhận quà",
    },
    {
      id: "ho-ho-ho",
      title: "Santa Ho Ho Ho",
      desc: "Bắt chước tiếng cười và biểu cảm của ông già Noel. Mọi người vote ai diễn giống hoặc hài hước nhất thì được nhận quà.",
      rule: { pick: "person", count: 3 },
      limit: 1,
    },
    {
      id: "dau-mat",
      title: "Đấu mắt",
      desc: "Được làm biểu cảm để chọc cười đối phương nhưng không được chạm vào nhau. Ai cười trước thì thua.",
      rule: { pick: "person", count: 2 },
      limit: 1,
    },
    {
      id: "santa-says",
      title: "Santa says",
      desc: "Làm theo yêu cầu của MC (kiểu “Tôi cần, tôi cần!” – “Cần gì, cần gì?”). Ai lấy nhanh nhất được tính điểm.",
      rule: { pick: "person", count: 3 },
      limit: 1,
    },
    {
      id: "doc-nhanh",
      title: "Đọc nhanh không vấp",
      desc: "Mỗi người đọc nhanh 1 đoạn. Ai đọc nhanh nhất và không vấp thì được nhận quà.",
      rule: { pick: "person", count: 3 },
      limit: 1,
    },
  ],
};

export const THEMES = [
  { id: "noel", label: "Đỏ Noel", swatch: "linear-gradient(135deg, #d5323c, #7f111a)" },
  { id: "night", label: "Đêm tuyết", swatch: "linear-gradient(135deg, #24508f, #06142f)" },
  { id: "pine", label: "Xanh thông", swatch: "linear-gradient(135deg, #1f8a52, #062a17)" },
];

export const MIN_TASKS = 2;
export const MAX_TASKS = 12;
