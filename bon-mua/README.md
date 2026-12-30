# Bốn Mùa

Trò đánh bài cho 2 đến 8 người: đánh lá **trùng mùa** hoặc **trùng số** với lá trên bàn, ai hết bài trước thì thắng. Mỗi người một điện thoại, vào phòng bằng mã 5 số và tên. Không tài khoản, không cài ứng dụng. Thiếu người thì thêm người máy, chơi một mình với máy cũng được.

Tên, bộ bài và hình lá bài của trò này là làm riêng, không lấy từ trò chơi nào khác.

## Chạy

Cần [Node.js](https://nodejs.org) bản 18 trở lên. Không cần cài thêm gì.

- **Windows:** bấm đúp `chay.bat`.
- **Máy khác:** mở cửa sổ lệnh trong thư mục này rồi gõ `node server.js`.

Cửa sổ sẽ in ra địa chỉ để mở:

- Trên chính máy đó: `http://localhost:3001`
- Các máy cùng wifi: địa chỉ dạng `http://192.168.x.x:3001`

Muốn chơi với người khác mạng: giữ `chay.bat` đang mở, bấm đúp thêm `online.bat` rồi gửi link `https://....trycloudflare.com` hiện ra. Link mới tạo có thể cần một hai phút mới mở được.

Trò này dùng cổng 3001 nên chạy cùng lúc với Ma Sói (cổng 3000) được.

## Cách chơi

1. Một người bấm **Tạo phòng mới** rồi gửi mã cho cả nhóm. Thiếu người thì **Thêm người máy**.
2. Chủ phòng chọn cách chơi nếu muốn, rồi **Bắt đầu ván**.
3. Đến lượt, chạm một lá đang nhô lên để đánh. Lá hợp là lá cùng mùa với mùa đang đánh, cùng số (hoặc cùng loại, với lá chức năng) với lá trên bàn, hoặc lá không mùa.
4. Không có lá hợp thì **Rút bài**. Lá vừa rút mà hợp thì được đánh ngay hoặc giữ lại.
5. Còn một lá thì phải bấm **Báo**. Quên báo mà bị người khác bấm **Bắt** trước khi người kế tiếp đánh thì rút 2 lá. Báo trước khi đánh lá áp chót cũng được.
6. Ai hết bài trước thì thắng ván, nhận điểm bằng tổng bài còn lại của mọi người: lá số tính đúng số, lá chức năng 10, Đổi mùa 15, Bão và Tráo bài 20.

Hết giờ mà chưa đánh thì máy tự rút giúp. Rớt mạng thì mở lại link và bấm **Vào lại phòng**, hoặc nhập đúng tên cũ từ máy khác. Ai vào giữa ván thì ngồi xem và được chia bài từ ván sau.

## Bộ bài

100 lá. Mỗi mùa (Xuân, Hạ, Thu, Đông) có 23 lá: số 1 đến 8 mỗi số hai lá, cùng 7 lá chức năng. Thêm 8 lá không mùa.

| Lá | Số lượng | Tác dụng |
| --- | --- | --- |
| Nghỉ | 2 mỗi mùa | Người kế tiếp mất lượt. |
| Quay | 2 mỗi mùa | Đảo chiều đánh. Bàn hai người thì người đánh được đi tiếp. Quay mùa nào cũng đỡ được Rút 2: số lá phạt dội ngược về người vừa đánh (chủ phòng tắt được). |
| Rút 2 | 2 mỗi mùa | Người kế tiếp rút 2 lá và mất lượt, trừ khi họ đỡ được: bằng một lá Rút 2 khác (số lá phạt dồn sang người sau) hoặc bằng một lá Quay (phạt dội ngược lại). |
| Tặng | 1 mỗi mùa | Chọn một lá khác trên tay và tặng cho một người tuỳ ý. |
| Đổi mùa | 4, không mùa | Đánh lúc nào cũng được. Chọn mùa tiếp theo. |
| Bão | 2, không mùa | Đánh lúc nào cũng được. Chọn mùa, mọi người khác rút 1 lá. |
| Tráo bài | 2, không mùa | Đánh lúc nào cũng được. Chọn mùa và đổi toàn bộ bài trên tay với một người. |

## Lựa chọn của chủ phòng

| Lựa chọn | Giá trị |
| --- | --- |
| Số lá chia đầu ván | 5, 7 (mặc định) hoặc 9 |
| Lá Rút 2 | được cộng dồn (mặc định) hoặc không |
| Lá Quay | đỡ được Rút 2 (mặc định) hoặc không |
| Khi không có lá hợp | rút 1 lá (mặc định) hoặc rút đến khi đánh được |
| Còn một lá | phải báo (mặc định) hoặc không cần báo |
| Giờ mỗi lượt | 15, 30 (mặc định), 45, 60 giây hoặc không giới hạn |

Chủ phòng bấm **⋯** cạnh tên một người để trao quyền chủ phòng hay mời người đó ra. Phòng tự ghi bảng điểm qua các ván.

## Sửa

| Muốn đổi | Ở đâu |
| --- | --- |
| Bộ bài, điểm từng lá, các lựa chọn | đầu file `game.js` (`DECK`, `WORTH`, `OPT`) |
| Luật đánh, rút, báo, tính điểm | lớp `Room` trong `game.js` |
| Chữ trên màn hình, lời mô tả lá | `public/app.js` |
| Hình lá bài, màu bốn mùa | `public/art.js` |
| Màu nền, nút, bố cục | `public/style.css` |

Sửa xong phải tắt máy chủ rồi chạy lại: máy chủ đọc toàn bộ giao diện một lần lúc khởi động. Nếu trang báo "Máy chủ đang chạy bản cũ hơn trang này" thì cũng làm vậy.

`npm test` (hoặc `node test.js`) kiểm tra từng luật và cho máy tự chơi 600 ván, soi sau mỗi nước rằng bộ bài còn đủ 100 lá và không ai thấy bài của người khác.

Phông chữ Phudu và Be Vietnam Pro dùng giấy phép SIL OFL; `public/qrcode.js` của Kazuhiko Arase dùng giấy phép MIT.
