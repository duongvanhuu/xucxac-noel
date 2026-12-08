/*
 * CẤU HÌNH MINIGAME — sửa file này để đổi nội dung mặc định.
 * (Trên trang web cũng có nút ⚙ để sửa nhanh; thay đổi đó chỉ lưu trên trình duyệt của máy đang mở.)
 *
 * tasks: từ 2 đến 12 mục — mỗi mục là một ô trên vòng quay (theo thứ tự 1, 2, 3…).
 * Tên nên ngắn (≤ 20 ký tự) để hiển thị đẹp trên vòng quay.
 */
const config = {
  merry: "Merry Christmas 2026",
  title: "Vòng Quay Giáng Sinh",
  subtitle: "Quay một vòng — nhận ngay thử thách của Ông già Noel!",

  // giao diện mặc định: "noel" (đỏ), "night" (đêm tuyết xanh), "pine" (xanh thông)
  theme: "noel",

  // Cây thông lớn bên trái mặc định được vẽ bằng code (lá kim, đèn, quả châu).
  // Muốn dùng ảnh cây thông thật: bỏ file PNG nền trong suốt vào public/assets/
  // rồi điền đường dẫn, ví dụ "/assets/cay-thong.png". Để trống = dùng cây vẽ.
  treeImage: "",

  tasks: [
    {
      title: "Hát Noel",
      desc: "Hát một đoạn bài hát Giáng sinh bất kỳ, ít nhất 2 câu.",
    },
    {
      title: "Ho Ho Ho!",
      desc: "Hoá thân Ông già Noel: cười “Ho ho ho” thật to và chúc cả phòng một câu.",
    },
    {
      title: "Nhảy cùng tuần lộc",
      desc: "Nhảy một điệu bất kỳ trong 15 giây, cả phòng vỗ tay theo nhịp.",
    },
    {
      title: "Kết nối hai nhà",
      desc: "Gửi lời chúc Giáng sinh tới một đồng nghiệp công ty bên kia và chụp chung một tấm ảnh.",
    },
    {
      title: "Chuyền thử thách",
      desc: "Chỉ định một người bất kỳ làm thay bạn một thử thách do chính bạn nghĩ ra.",
    },
    {
      title: "Quà may mắn",
      desc: "Chúc mừng! Bạn được nhận một phần quà Giáng sinh từ ban tổ chức.",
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
