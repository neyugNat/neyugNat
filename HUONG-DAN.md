# Hồ sơ GitHub của neyugNat

Mở `preview.html` trong trình duyệt để xem hai giao diện và bật hoặc tắt hiệu ứng. Tệp xem trước chạy được khi máy không có mạng. Các liên kết GitHub và Patchstack cần mạng khi mở.

## Nội dung công khai

- `README.md` sử dụng các thẻ trong `profile/cards/`. Giữ đủ cả thư mục để GitHub hiển thị đúng.
- `profile/config.json` lưu tên, vai trò, địa điểm, các mốc giới thiệu, công nghệ, bốn bản tin Patchstack và các nút liên kết. Sửa tại đây để thay đổi nội dung. README và SVG được tạo lại tự động.
- Mỗi thẻ CVE dẫn tới bản tin tương ứng trong [hồ sơ Patchstack](https://patchstack.com/database/researchers/29659c42-cb9d-4aaa-9245-7b86520256fb). Ngày trên thẻ là ngày công bố. Bản tin, mức CVSS và phiên bản đã vá được nhập thủ công từ Patchstack.
- Chân dung trong `profile/avatar.json` là lưới 180 × 180 ô. Ký tự `0` biểu thị nền. Các ký tự từ `1` đến `9` và từ `A` đến `V` lưu 31 mức sáng. Hai giao diện dùng chung lưới với bảng màu riêng. GitHub Actions chỉ cần tệp này để dựng chân dung.
- Phông JetBrains Mono được nhúng riêng cho từng thẻ. Giấy phép nằm ở `profile/OFL.txt`.

## Xem lại sau khi chỉnh sửa

Cần Node.js 22 trở lên. Chạy trong thư mục chứa `package.json`. Với Windows PowerShell, có thể dùng `npm.cmd` thay cho `npm`.

```sh
npm ci --ignore-scripts
npm run render
npm run check
```

Mở lại `preview.html`. Để lấy số liệu mới từ tài khoản đã đăng nhập GitHub CLI, chạy `npm run fetch -- --gh` trước khi render. Dữ liệu lưu tạm trong `profile/data/` và không được Git theo dõi. Khi chưa có dữ liệu, các thẻ liên quan có nhãn “Dữ liệu mẫu”.

## Thay chân dung

Nếu chỉ sửa thông tin hoặc cập nhật số liệu, hãy giữ nguyên `profile/avatar.json`. Để thay ảnh, chọn ảnh vuông, nền sáng hoặc trong suốt, đặt ngoài repo. Sau khi cài các gói ở bước trên, chạy lệnh dưới đây với đường dẫn ảnh của bạn.

```sh
node profile/avatar.mjs "D:/Anh/chan-dung.png"
npm run render
npm run check
```

Lệnh đầu ghi đè lưới chân dung hiện tại. Lưu lại `profile/avatar.json` nếu muốn khôi phục đúng khung hình và đường viền đã chọn cho ảnh này. Để dịch hình sang trái ba ô, thêm `-3` vào cuối lệnh đầu. Đặt `avatar.file` thành chuỗi rỗng trong `profile/config.json` nếu muốn dùng khiên pixel.

## Cập nhật trên GitHub

Workflow `Profile cards` trong `.github/workflows/profile-cards.yml` chạy trên GitHub khi thay đổi cấu hình trên nhánh `main`, khi bấm **Actions → Profile cards → Run workflow**, hoặc theo lịch 07:23 giờ Việt Nam mỗi ngày. Lịch này áp dụng cho số liệu GitHub. Muốn thêm báo cáo mới, sửa `projects` và `about` trong cấu hình.

Workflow sử dụng `GITHUB_TOKEN` tích hợp và chỉ ghi lại README cùng các thẻ khi có thay đổi. Trước những lần chỉnh sửa sau khi đã đăng, đồng bộ nhánh bằng `git pull --ff-only` để lấy bản cập nhật gần nhất.

## Phạm vi số liệu

Commit, PR và issue lấy theo lịch đóng góp. Sao và kho mã tính theo các repo công khai sở hữu trực tiếp, bỏ qua repo fork. Tỷ lệ ngôn ngữ tính theo số byte trong các repo này, bỏ qua chính repo hồ sơ. Mỗi ô đại diện khoảng 1%. Chuỗi dài nhất tính trong khung ngày đang hiển thị. Các mã rút gọn ở phần giới thiệu được tạo từ nội dung từng dòng để minh họa giao diện Git.
