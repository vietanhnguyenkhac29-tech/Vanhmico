# VANHMICO — Đồng hành luyện phát âm, ký hiệu tay & giao tiếp AAC

> **Một màn hình — Một nhiệm vụ — Dịu mắt — Không cần đăng nhập — Dùng được cả khi mất mạng.**

**VANHMICO** là ứng dụng web tối giản, thân thiện và hoàn toàn miễn phí được thiết kế dành riêng cho **người chậm nói, người mắc hội chứng Down, bệnh nhân phục hồi chức năng sau tai biến/chấn thương và những ai gặp khó khăn trong giao tiếp hằng ngày**.

---

## Vì sao VANHMICO khác biệt?

- **Siêu tối giản, không gây xao nhãng**: Không mạng xã hội, không bảng xếp hạng, không quảng cáo, không bắt buộc đăng nhập.
- **Thân thiện thao tác tay**: Nút bấm lớn (tối thiểu 52px–74px), bo góc mềm, khoảng cách rộng giúp người yếu tay hoặc vận động tinh kém dễ chạm chính xác.
- **Dịu mắt & tương phản cao**: Tông màu pastel ấm ít chói, chữ rõ nét, phản hồi nhẹ nhàng (không báo lỗi gắt).
- **Bảo vệ tuyệt đối thao tác nhầm**: **Chế độ Người đồng hành** được khóa sau thao tác **nhấn giữ 3 giây**, tránh người tập vô tình bấm thay đổi cài đặt hoặc xóa thẻ.
- **Chạy đa nền tảng & Offline (PWA)**: Hoạt động mượt trên điện thoại, máy tính bảng và máy tính (từ 320px đến 2560px). Có thể cài thẳng ra màn hình chính để dùng mọi lúc kể cả khi không có Internet.
- **Ưu tiên quyền riêng tư**: Toàn bộ hình ảnh camera gương soi, bản thu âm luyện tập và thẻ ảnh thật trong bảng giao tiếp đều được **xử lý và lưu cục bộ trên thiết bị** — không gửi đi bất kỳ máy chủ bên ngoài nào.

---

## Ba chức năng cốt lõi

### 1. Luyện phát âm (`pronunciation.html`)
- **3 nấc bài tập tăng dần theo trình tự tiếp thu tiếng Việt** (**60 bài**):
  1. *Âm đơn & Nguyên âm* (**22 bài**): nguyên âm sớm (`A, O, Ô, Ơ, U, Ư, I, E, Ê`) → âm môi & mũi dễ quan sát (`M, B, P, N`) → âm đầu lưỡi & ngạc mềm (`T, Đ, TH, L, C/K, H`) → âm giai đoạn sau (`CH, X/S, NH`).
  2. *Từ quen thuộc 1–2 âm tiết* (**20 bài**): ưu tiên thanh điệu cơ bản (ngang, huyền, sắc, nặng) trước thanh hỏi/ngã (`Mẹ, Ba, Bà, Bé, Cá, Đi, Ăn, Cơm, Nước, Uống, Ngủ, Đau, Ho...`).
  3. *Câu ngắn chức năng 2–3 từ* (**18 bài**): dùng ngay trong sinh hoạt và phục hồi chức năng (`Xin chào, Cảm ơn, Có ạ, Không đâu, Uống nước, Giúp tôi, Đau đầu, Nghỉ ngơi, Đi vệ sinh...`).
- Minh họa khẩu hình miệng trực quan + gợi ý đặt môi/lưỡi (*Knowledge of Performance*) và khung **Cơ sở khoa học** thu gọn.
- Chế độ **Gương soi** chia đôi màn hình (mẫu bên trái, camera trước lật ngang bên phải).
- Gạt tốc độ **Chậm (0.6x)** / **Thường (1.0x)**.
- Cụm 3 nút lớn ở đáy: **Nghe mẫu** · **Thu âm** · **Nghe lại**.

### 2. Ký hiệu tay sinh hoạt (`sign-language.html`)
- **48 ký hiệu sinh hoạt thiết yếu** chia 4 nhóm (mỗi nhóm 12 ký hiệu): *Chào hỏi - Giao tiếp*, *Ăn uống - Sinh hoạt*, *Cảm xúc*, *Đau ốm - Khẩn cấp*.
- Áp dụng nguyên tắc **Ký hiệu từ khóa (Key Word Signing / Makaton)**: luôn nói từ thành tiếng đồng thời khi làm ký hiệu.
- Hướng dẫn từng bước rõ ràng với chế độ mô phỏng **tự lặp lại (loop)**, mặc định chạy chậm **0.75x** (có thể chọn `0.5x` / `0.75x` / `1.0x`).
- Kết hợp nút **Nghe từ**, **Gương soi** và chế độ **Nhận diện tay (AI MediaPipe Hands)** vẽ khung xương 21 khớp tay trực tiếp lên camera, hiển thị trạng thái 5 ngón tay và gợi ý mức độ khớp tư thế theo thời gian thực ngay trên trình duyệt (cần kết nối mạng lần đầu để tải mô hình, không gửi ảnh/video đi đâu).

### 3. Bảng giao tiếp chạm AAC (`aac-board.html`)
- **48 thẻ giao tiếp mặc định** kết hợp **Từ vựng cốt lõi (Core Vocabulary)** và **Từ vựng sinh hoạt (Fringe Vocabulary)** chia 5 nhóm màu pastel:
  - *Từ cốt lõi* (**12 thẻ**): `Tôi, Bạn, Có, Không, Muốn, Cần, Thêm nữa, Dừng lại, Xong rồi, Giúp tôi, Đi, Xem`
  - *Nhu cầu* (**10 thẻ**) · *Cảm xúc* (**10 thẻ**) · *Sức khỏe* (**8 thẻ**) · *Người thân* (**8 thẻ**)
- Lưới tự động thích nghi: **2 cột** (điện thoại), **3 cột** (máy tính bảng), **4 cột** (màn hình lớn), giữ cố định vị trí thẻ để hỗ trợ trí nhớ vận động (*Motor Planning*).
- **Thanh ghép câu thông minh**: Chạm thẻ → phát âm ngay + xếp lên thanh ngang (ví dụ: `[Tôi] + [Muốn] + [Uống nước]`), bấm **Đọc cả câu** để máy đọc tuần tự và tô sáng từng thẻ.
- **Chế độ Người đồng hành (nhấn giữ 3 giây)**: Cho phép người nhà chụp hoặc tải ảnh thật để tạo thẻ mới, tự nén ảnh nhẹ nhàng và lưu thẳng vào **IndexedDB** ngay trên thiết bị.

---

## Cơ sở khoa học & Nguồn tham khảo

Nội dung bài tập, thứ tự sắp xếp và gợi ý đồng hành trong VANHMICO được xây dựng dựa trên các nguyên tắc thực hành có bằng chứng (Evidence-Based Practice) trong âm ngữ trị liệu và giao tiếp hỗ trợ:

1. **Thứ tự tiếp thu âm vị & thanh điệu tiếng Việt**: Nguyên âm và phụ âm môi dễ quan sát (`/m, p, b/`) ổn định sớm hơn âm xát phức tạp; thanh ngang, huyền, sắc, nặng dễ hơn thanh hỏi/ngã; luôn tôn trọng khác biệt phương ngữ Bắc / Trung / Nam.
   - *Phạm, B., & McLeod, S. (2019).* Vietnamese-Speaking Children's Acquisition of Consonants, Semivowels, Vowels, and Tones in Northern Viet Nam. *Journal of Speech, Language, and Hearing Research*.
   - *Crowe, K., & McLeod, S. (2020).* Children's English Consonant Acquisition in the United States: A Review. *American Journal of Speech-Language Pathology*.
2. **Nguyên lý học vận động lời nói (Principles of Motor Learning)**: Chia buổi tập ngắn đều đặn (*distributed practice*), chờ **5–10 giây** (*wait time*) để não lập kế hoạch vận động, và phản hồi rõ cách đặt môi/lưỡi (*knowledge of performance*).
   - *ASHA Practice Portal — Speech Sound Disorders & Principles of Motor Learning.*
3. **Ký hiệu từ khóa (Key Word Signing / Makaton)**: Nghiên cứu cho thấy ký hiệu tay hỗ trợ **không làm chậm nói**, mà giúp giảm bức xúc giao tiếp và tận dụng thế mạnh xử lý hình ảnh để làm cầu nối sang lời nói.
   - *Down Syndrome Education International (DSE)* — Speech, Language and Signing Guidelines.
   - *Makaton Charity* — Multimodal Communication Framework (Sign + Symbol + Speech).
4. **Từ vựng cốt lõi & Làm mẫu AAC (Core Vocabulary + Aided Language Stimulation)**: Giao tiếp hằng ngày dựa chủ yếu vào một nhóm nhỏ từ cốt lõi tần suất cao kết hợp từ vựng tình huống; người đồng hành vừa nói tự nhiên vừa chạm thẻ làm mẫu và giữ vị trí thẻ ổn định.
   - *Banajee, M., DiCarlo, C., & Buras Stricklin, S. (2003).* Core Vocabulary Determination for Toddlers. *Augmentative and Alternative Communication*.
   - *Beukelman, D., & Light, J. (2020).* *Augmentative and Alternative Communication: Supporting Children and Adults with Complex Communication Needs*.
   - *ASHA Practice Portal — Augmentative and Alternative Communication.*

---

## Công nghệ sử dụng

- **HTML5 + CSS3 thuần + JavaScript (ES6 Modules)** — không cần build step, không phụ thuộc framework nặng.
- **PWA** (`manifest.json` + `sw.js`) hỗ trợ cài đặt ra màn hình chính và hoạt động offline.
- **Đa ngôn ngữ (`VI` / `EN` / `JA`) & Trợ năng**: Chuyển ngôn ngữ giao diện/học tập, cỡ chữ (`Vừa / Lớn / Rất lớn`), tương phản cao, giảm chuyển động, bật/tắt ảnh nền **Shenhe pastel** (có sẵn bộ ảnh riêng cho Avatar, PC và Điện thoại để tải về).
- **LocalStorage** (lưu cài đặt & bộ nhớ đệm bản dịch) & **IndexedDB** (lưu thẻ ảnh thật ở Bảng AAC).
- **Web Speech API (`vi-VN` / `en-US` / `ja-JP`)** + **MediaRecorder API** (thu âm/nghe lại) + **getUserMedia** (gương soi camera trước).
- **API miễn phí tùy chọn (không cần API key)**:
  - **MyMemory Translation API** — dịch từ/câu sang tiếng Anh & tiếng Nhật (tự cache cục bộ để dùng offline lần sau).
  - **Free Dictionary API** — tra phiên âm IPA & phát âm tiếng Anh chuẩn (khi có mạng).

---

## Cách chạy trên máy cục bộ

> **Lưu ý**: Vì trình duyệt yêu cầu chạy qua `http://localhost` hoặc `https://` để tải dữ liệu JSON, bật Service Worker và xin quyền micro/camera, bạn không nên mở trực tiếp bằng đường dẫn `file://`.

Bạn có thể mở bằng một trong các cách sau:

1. **VS Code Live Server**: Mở thư mục dự án trong VS Code → chuột phải vào `index.html` → chọn **Open with Live Server**.
2. **Python (nếu đã cài)**:
   ```bash
   python -m http.server 8000
   ```
   Sau đó mở `http://localhost:8000` trên trình duyệt.
3. **Node.js**:
   ```bash
   npx serve .
   ```

---

## Bổ sung giọng đọc & video thật

Bạn có thể dễ dàng thay giọng đọc tự động hoặc minh họa bằng file thu âm/video thật của người thân hoặc chuyên gia:

- **Quy ước đặt tên**: dùng đúng `id` của bài học trong file JSON (viết thường, không dấu, nối bằng gạch ngang, ví dụ `uong-nuoc.mp3`).
- **Thư mục chứa media**:
  - `assets/media/pronunciation/images/` — Ảnh minh họa khẩu hình/đồ vật (`.webp`, `.jpg`, `.png`)
  - `assets/media/pronunciation/videos/` — Video/clip khẩu hình (`.mp4`)
  - `assets/media/pronunciation/audio/` — Giọng đọc người thật (`.mp3`)
  - `assets/media/sign-language/videos/` — Video ký hiệu tay nửa thân trên (`.mp4`)
  - `assets/media/sign-language/thumbnails/` — Ảnh đại diện ký hiệu
  - `assets/media/aac-board/images/` — Ảnh thẻ AAC mặc định
  - `assets/media/aac-board/audio/` — Âm thanh phát khi chạm thẻ
- Sau khi thêm file, điền đường dẫn tương đối tương ứng (ví dụ `"assets/media/pronunciation/audio/uong-nuoc.mp3"`) vào trường `audio`, `image` hoặc `video` trong file JSON ở thư mục `data/`.

---

## Lưu ý chuyên môn & Quyền riêng tư

- **Lưu ý chuyên môn**: VANHMICO là công cụ hỗ trợ luyện tập và giao tiếp tại nhà, **không thay thế phác đồ chẩn đoán hoặc điều trị** của bác sĩ và chuyên gia âm ngữ trị liệu.
- **Quyền riêng tư**: Ứng dụng không thu thập dữ liệu người dùng, không tích hợp mã theo dõi, không gửi hình ảnh camera hay bản ghi âm ra bên ngoài. Dự án không chứa thông tin cá nhân, mật khẩu hoặc khóa bảo mật nào.
