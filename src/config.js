/*
 * CẤU HÌNH MINIGAME — sửa file này để đổi nội dung mặc định.
 * (Trên trang web cũng có nút ⚙ để sửa nhanh; thay đổi đó chỉ lưu trên trình duyệt của máy đang mở.)
 *
 * tasks: từ 2 đến 12 mục — mỗi mục là một ô trên vòng quay (theo thứ tự 1, 2, 3…).
 * Tên nên ngắn (≤ 20 ký tự) để hiển thị đẹp trên vòng quay.
 * desc: ghi chú luật cho MC — chỉ hiện trong ⚙, không hiện trên thẻ kết quả (MC tự nói luật).
 *
 * rule (không bắt buộc) — luật của ô, chỉ sửa được ở file này:
 *   pick: "person" (bốc 1 người trong players), "month" (bốc 1 tháng 1–12), "hometown" (bốc 1 quê trong hometowns)
 *   pool: tên nhóm. Các ô cùng nhóm dùng chung danh sách "đã ra" → không lặp giữa các ô đó.
 *         Bỏ trống = nhóm riêng theo pick.
 *   max:  số lượt tối đa của nhóm. Hết lượt → ô bị làm mờ "Hết lượt", vòng quay không dừng ở đó nữa.
 * Ô không có rule: không bốc gì, thẻ kết quả chỉ hiện tên ô.
 *
 * limit (không bắt buộc): ô này ra tối đa N lần, hết thì làm mờ.
 * turns: [lượt, lượt…] (không bắt buộc): ô chỉ ra ở đúng các lượt này của ván (đếm từ lượt 1), và chắc chắn ra.
 * after: "tên ô khác" (không bắt buộc): lần đầu tiên ô này ra là ngay lượt sau khi ô kia ra.
 * window: [từ, đến] (không bắt buộc, đi cùng limit): các lần (còn lại) của ô chỉ ra trong khoảng lượt đó,
 *   đủ `limit` lần, rơi vào lượt ngẫu nhiên trong khoảng. Ô có turns / after / window không tính vào vòng đầu.
 * gap (đi cùng window): 2 lần trúng cách nhau ít nhất gap lượt. Mặc định 2 = không liền nhau; 3 = có ít nhất 2 lượt khác xen giữa.
 *
 * Vòng đầu (áp dụng cho mọi ô): mỗi ô ra đủ 1 lượt trước, rồi vòng quay mới dừng ngẫu nhiên hoàn toàn.
 * Ví dụ 6 ô → 6 lượt đầu ra đủ 6 ô. Lượt ở vòng đầu vẫn bốc và trừ lượt theo rule của ô như bình thường.
 * firstRoundOrder: các ô ra trước ở vòng đầu, đúng thứ tự này (ghi đúng tên ô); các ô còn lại của vòng đầu ra sau,
 * thứ tự ngẫu nhiên. Ghi một ô 2 lần thì ô đó ra 2 lần. Đổi tên ô thì sửa tên ở đây theo. Để [] = cả vòng đầu thứ tự ngẫu nhiên.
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

  // Nhạc nền (cả hai trang): lặp liên tục, bấm QUAY thì dừng, có kết quả và chuông kêu xong thì phát lại từ đầu.
  // Đổi bài: bỏ file mp3 vào public/assets/ rồi sửa src, và bỏ dòng loop (lặp cả file). Để src: "" = không có nhạc.
  //   volume: 0 → 1.
  //   loop: [từ giây, tới giây] — bài này đúng 32 phách ở nhịp 130 (14,769 giây), bỏ khoảng lặng ở hai đầu file mp3
  //         để vòng lặp không bị khựng.
  music: {
    src: "/assets/hot_dope-christmas-loop-127095.mp3",
    volume: 0.5,
    loop: [0.025, 14.794],
  },

  // 47 người tham gia — mỗi dòng một người (cũng sửa được trong ⚙)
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
    "Bùi Hạnh Dung",
    "Nguyễn Hoàng Bảo Trân",
    "Nguyễn Trần Phương Linh",
    "Trần Huy Hoàng",
    "Trần Thị Hồng Ngọc",
    "Hồng Thùy Linh",
    "Nguyễn Thục Anh",
    "Lê Mai Ngọc Diệp",
    "Trần Thị Phước Hải",
  ],

  // các quê cho ô "Mở quà cùng quê" — mỗi quê một dòng, không lặp (cũng sửa được trong ⚙).
  // Không có Hà Nội: quá nhiều người (11) cùng mở quà một lúc.
  // Tên tỉnh sau sáp nhập (1/7/2025): Hải Dương → Hải Phòng, Nam Định → Ninh Bình, Thái Bình → Hưng Yên,
  // Bắc Giang → Bắc Ninh, Vĩnh Phúc / Hoà Bình → Phú Thọ. Số trong ngoặc: số người cùng quê.
  hometowns: [
    "Bắc Ninh", // 5
    "Hải Phòng", // 5
    "Ninh Bình", // 4
    "Hưng Yên", // 3
    "Nghệ An", // 3
    "Phú Thọ", // 3
  ],

  // Vòng 1 (11 lượt, có đủ mọi ô):
  //   lượt 1 Truyền quà → 2 Đổi quà tháng sinh → 3 Ông già Noel đổi quà → 4 Mở quà cùng quê
  //   → 5 Quà từ ông già Noel (nằm ở `turns` của ô 10, không ghi ở đây) → 6 Truyền quà lần nữa
  //   → lượt 7–11 là 5 ô bốc người theo thứ tự ngẫu nhiên.
  // Từ lượt 12 (vòng 2 trở đi) quay ngẫu nhiên, trừ 2 lượt định sẵn của ô 10.
  firstRoundOrder: ["Truyền quà", "Đổi quà tháng sinh", "Ông già Noel đổi quà", "Mở quà cùng quê", "Truyền quà"],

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
    // Ô 10: ra đúng 3 lần, ở các lượt định sẵn (turns, đếm từ lượt 1 của ván):
    //   lượt 5 — vòng 1; lượt 13 và 19 — lượt #2 và #8 của vòng 2 (vòng 1 có 11 lượt nên vòng 2 bắt đầu từ lượt 12).
    // Thêm / bớt ô hoặc sửa firstRoundOrder làm vòng 1 dài ngắn khác đi thì sửa turns theo.
    // Bốc chung danh sách người với 5 ô bốc người nên không gọi lại ai đã được chọn.
    {
      title: "Quà từ ông già Noel",
      desc: "Chúc mừng bạn đã nhận được món quà từ ông già Noel!",
      rule: { pick: "person" },
      limit: 3,
      turns: [5, 13, 19],
      pickLabel: "Người nhận quà",
    },
  ],
};

export default config;

/*
 * VÒNG QUAY THỬ THÁCH ÔNG GIÀ NOEL — mở ở đường dẫn /santa (ví dụ https://ten-mien.vercel.app/santa).
 * Ván chơi, lịch sử và những gì sửa trong ⚙ của trang này lưu riêng, không ảnh hưởng vòng quay đổi quà ở trang chính.
 *
 * Trang này không bốc tên: quay trúng ô nào thì thẻ kết quả chỉ hiện tên ô đó, MC tự gọi người lên chơi.
 *
 *   id:     mã riêng của ô (cần khi nhiều ô trùng tên), dùng để nhớ ô nào đã ra.
 *   limit:  số lần tối đa vòng quay được dừng ở ô đó. Trúng đủ số lần thì ô bị làm mờ "HẾT LƯỢT"
 *           và vòng quay không bao giờ dừng ở đó nữa.
 *           Ô quà: 4 lần. Mỗi ô trò chơi: 1 lần.
 *   desc:   ghi chú luật cho MC, chỉ hiện trong ⚙.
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
  subtitle: "Quay một vòng — xem Ông già Noel có gì cho bạn!",
  firstRound: false, // ngẫu nhiên hoàn toàn, xem chú thích ở trên

  // không ô nào bốc người, nhưng vẫn giữ danh sách cho đủ dữ liệu (⚙ của trang này không hiện ô nhập danh sách)
  players: config.players,
  hometowns: [],

  tasks: [
    {
      id: "qua",
      title: "Quà từ ông già Noel",
      desc: "Chúc mừng bạn đã nhận được món quà từ ông già Noel!",
      limit: 4,
    },
    {
      id: "ho-ho-ho",
      title: "Santa Ho Ho Ho",
      desc: "Bốc 3 người, bắt chước tiếng cười và biểu cảm của ông già Noel. Mọi người vote ai diễn giống hoặc hài hước nhất thì được nhận quà.",
      limit: 1,
    },
    {
      id: "dau-mat",
      title: "Đấu mắt",
      desc: "Bốc 2 người, được làm biểu cảm để chọc cười đối phương nhưng không được chạm vào nhau. Ai cười trước thì thua.",
      limit: 1,
    },
    {
      id: "santa-says",
      title: "Santa says",
      desc: "Bốc 3 người, làm theo yêu cầu của MC (kiểu “Tôi cần, tôi cần!” – “Cần gì, cần gì?”). Ai lấy nhanh nhất được tính điểm.",
      limit: 1,
    },
    {
      id: "doc-nhanh",
      title: "Đọc nhanh không vấp",
      desc: "Bốc 3 người, mỗi người đọc nhanh 1 đoạn. Ai đọc nhanh nhất và không vấp thì được nhận quà.",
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
