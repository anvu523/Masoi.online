# Ma Sói

Mỗi người một điện thoại, vào phòng bằng mã 5 số và tên. Không tài khoản, không cài ứng dụng. Máy chủ làm quản trò: chia vai, chạy đêm, đếm giờ, kiểm phiếu, xét thắng thua.

## Chạy

Cần [Node.js](https://nodejs.org) 18 trở lên. Không phải cài thêm thư viện nào.

```
npm start
```

Trên Windows có thể bấm đúp `chay.bat`. Cửa sổ lệnh sẽ in ra địa chỉ. Tường lửa hỏi thì chọn cho phép.

**Cùng wifi:** mọi người mở địa chỉ dạng `http://192.168.x.x:3000`, hoặc quét mã QR trong phòng chờ.

**Khác mạng, chơi ngay:** để `npm start` chạy, mở thêm một cửa sổ lệnh:

```
npm run online
```

Lệnh này mở đường hầm Cloudflare miễn phí, không cần tài khoản, và in ra một link `https://….trycloudflare.com`. Chủ phòng cũng nên mở bằng link này để mã QR và link mời đúng địa chỉ. Tắt cửa sổ là link hết hiệu lực, lần sau sẽ là link khác.

**Link cố định:** đưa thư mục này lên GitHub, rồi tạo Web Service trên [Render](https://render.com) với Build Command `npm install`, Start Command `npm start`, gói Free. Gói Free tự ngủ sau 15 phút không có ai truy cập, lần mở kế tiếp chờ khoảng một phút.

## Cách chơi

1. Một người bấm **Tạo phòng mới**, gửi mã cho cả nhóm. Từ 5 đến 20 người; thiếu thì **Thêm người máy**.
2. Chủ phòng chỉnh vai và luật nếu muốn, rồi **Bắt đầu ván**. Từ đây máy tự chạy. Có 14 vai; thanh **Sắp xếp** xếp các thẻ vai theo phe, theo tên hoặc đưa vai đang dùng lên trước.
3. Ban đêm ai cũng phải chạm chọn một nhà, kể cả dân làng, nên ngồi cạnh nhau cũng không lộ vai.
4. Ban ngày: thảo luận, bỏ phiếu, người bị nhiều phiếu nhất biện hộ, cả làng quyết định xử hay tha.

Rớt mạng thì mở lại link và bấm **Vào lại phòng**, hoặc nhập đúng tên cũ từ máy khác. Hết giờ mà chưa chọn thì máy bỏ qua lượt đó.

Chủ phòng bấm **Sửa thông tin phòng** để đặt tên phòng, lời nhắn cho cả phòng, số người tối đa (5 đến 20) và khoá phòng không nhận người mới. Chủ phòng bấm **⋯** trên nhà của một người (hoặc mở **Menu**) để trao quyền chủ phòng hay mời người đó ra. Phòng tự ghi **bảng điểm** thắng/thua qua các ván; màn hết ván xếp được theo người thắng, theo phe, theo vai hoặc theo tên.

## Các vai

| Phe | Vai |
| --- | --- |
| Sói | Ma sói, Sói con (chết thì đêm sau bầy cắn hai người), Sói đầu đàn (Tiên tri soi không ra) |
| Làng | Tiên tri, Bảo vệ, Phù thủy, Thợ săn, Cupid, Bán sói, Già làng, Hoàng tử (lần đầu bị xử thì được tha), Người bệnh (bị cắn chết thì đêm sau Sói không cắn được), Dân làng |
| Một mình | Chú hề |

Mô tả đầy đủ nằm trong **Menu → Luật các vai** ngay trong trò chơi.

## Chat và lịch sử

- **Kênh chat kín:** bầy Sói có kênh *Hang Sói*, cặp đôi của Cupid có kênh *Cặp đôi*; chỉ người trong nhóm đọc được. Mặc định kênh kín mở vào ban đêm; chủ phòng có thể cho mở cả ngày ở mục **Cách chơi**. Người thuộc nhiều kênh chọn kênh ở hàng **Gửi tới** phía trên ô nhắn. Người đã chết trò chuyện với nhau ở kênh *Bên kia sông*.
- **Lịch sử hành động của bạn:** nút **Vai của tôi** ghi lại từng việc bạn đã làm (đêm chọn ai, soi ra gì, bỏ phiếu cho ai, xử hay tha). Chỉ mình bạn xem được.

## Sửa

| Muốn đổi | Ở đâu |
| --- | --- |
| Thời gian từng bước | `TIME` đầu file `game.js` |
| Bộ vai gợi ý theo số người | `preset()` trong `game.js` |
| Lời mô tả vai, chữ trên màn hình | `public/app.js` |
| Hình mặt nạ của từng vai | `public/art.js` |

Sửa xong phải tắt máy chủ rồi chạy lại. Máy chủ đọc toàn bộ giao diện một lần lúc khởi động, để giao diện luôn khớp với luật đang chạy. Nếu trang báo "Máy chủ đang chạy bản cũ hơn trang này" thì cũng làm vậy.
| Màu sắc | đầu file `public/style.css` |
| Ảnh khi gửi link, biểu tượng | `public/thumbnail.jpg`, `public/icon-*.png` |

`npm test` cho máy tự chơi hơn 250 ván để kiểm tra luật và việc giữ kín vai.

Phòng nằm trong bộ nhớ máy chủ: khởi động lại máy chủ là mất các phòng đang chơi. Phòng vắng người 30 phút sẽ tự xoá.

Phông chữ Phudu và Be Vietnam Pro theo giấy phép SIL OFL; `qrcode.js` của Kazuhiko Arase theo giấy phép MIT.
