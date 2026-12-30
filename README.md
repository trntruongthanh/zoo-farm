# Nông Trại Nắng (zoo-farm)

Game quản lý nông trại 3D chạy trên trình duyệt, viết bằng JavaScript thuần và Three.js. Không cần bước build.

## Chạy trên máy

Cần Node.js 18 trở lên. Trên Windows, bấm đúp `chay-game.bat`. Hoặc:

```
npm start
```

rồi mở http://localhost:5180. Mở thẳng `index.html` sẽ không chạy vì trình duyệt chặn module từ `file://`.

Đưa lên web: đây là trang tĩnh, dùng được với GitHub Pages, Netlify, Vercel.

## Điều khiển

| Việc | Chuột và phím | Cảm ứng |
| --- | --- | --- |
| Di chuyển | Kéo chuột trái, W A S D | Kéo một ngón |
| Xoay | Kéo chuột phải, Q E | Xoay hai ngón |
| Phóng to | Cuộn | Chụm hai ngón |
| Mở mục xây dựng | 1 đến 7 | Bấm thanh dưới |
| Xoay công trình | R | Nút Xoay |
| Hoàn tác, tạm dừng, ẩn giao diện | Ctrl + Z, phím cách, H | Nút trên màn hình |

## Version

Số version hiện ở góc trái trong game, trang giới thiệu và bảng Cài đặt. Không cần sửa tay: mỗi lần mở `chay-game.bat` (hoặc `npm start`), nếu game có thay đổi thì số cuối tự tăng và ghi vào `src/version.js`. Muốn tăng mà không mở game thì chạy `npm run version`. Nhớ commit cả `src/version.js` và `package.json`.

## Mã nguồn

| File | Nội dung |
| --- | --- |
| `src/data.js` | Giá, loài thú, công trình, nhiệm vụ. Muốn cân bằng game thì sửa ở đây |
| `src/game.js` | Luật chơi, không phụ thuộc phần hình |
| `src/world.js` | Nền, đường, hàng rào, công trình, cỏ |
| `src/models.js`, `build.js`, `plants.js` | Mẫu 3D dựng bằng code |
| `src/road.js`, `traffic.js` | Đường chính, sân trước cổng, bãi giữ xe và xe chạy |
| `src/animals.js`, `people.js` | Thú, khách và người làm |
| `src/render.js` | Ánh sáng, ngày đêm, camera, hậu kỳ |
| `src/input.js`, `ui.js`, `audio.js` | Điều khiển, giao diện, âm thanh |
| `src/main.js` | Khởi động, trang giới thiệu và vòng lặp |
| `index.html`, `style.css`, `assets/intro` | Trang giới thiệu (phần `#home`), giao diện và ảnh |
| `tools/version.js` | Tự tăng version |

Game tự lưu vào `localStorage`. Mã lưu trong phần Cài đặt dùng để chuyển sang máy khác.

## Nguồn tài nguyên

- Mẫu thú: Quaternius, CC0. Gà và vịt dựng bằng code.
- Ảnh bề mặt trong `assets/tex`: Poly Haven, CC0.
- `vendor/`: Three.js r180, giấy phép MIT (`vendor/three-LICENSE.txt`).
