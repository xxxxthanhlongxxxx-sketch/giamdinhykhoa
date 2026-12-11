# giamdinhykhoa.github.io
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Quản Lý Giám Định Y Khoa</title>
  <link rel="stylesheet" href="https://jsdelivr.net" />
</head>
<body>
  <div id="root"></div>
  <script src="https://jsdelivr.net"></script>
  <script>
    stlite.mount({
      requirements: ["requests"], // Thư viện gọi API kết nối GitHub / Google Drive
      entrypoint: "app.py",
      files: {
        "app.py": `
import streamlit as st

st.set_page_config(page_title="Giám Định Y Khoa", layout="centered")
st.title("🏥 Hệ Thống Giám Định Y Khoa")

# Đăng nhập phân quyền 3 tài khoản
role = st.selectbox("Chọn vai trò đăng nhập:", [
    "1. Đón tiếp & Cấp phiếu hẹn",
    "2. Tạo biên bản (Hội chẩn / Hội đồng / Giám định)",
    "3. Kiểm tra & Duyệt biên bản"
])

st.divider()

if "1." in role:
    st.subheader("Tiếp nhận hồ sơ mới")
    ho_ten = st.text_input("Họ và tên đối tượng (Bấm micro bàn phím để nói):")
    loai_gd = st.selectbox("Loại hình giám định (11 loại):", [
        "01. Giám định Tai nạn lao động",
        "02. Giám định Bệnh nghề nghiệp",
        "03. Giám định Khả năng lao động",
        "04. Giám định Người khuyết tật",
        "05. Giám định Thương binh",
        "06. Giám định Chất độc hóa học",
        "07. Giám định Tuất",
        "08. Giám định BHXH một lần",
        "09. Giám định Bệnh binh",
        "10. Giám định Tổng hợp",
        "11. Giám định Theo yêu cầu"
    ])
    if st.button("Lưu hồ sơ & Xuất phiếu hẹn", use_container_width=True):
        st.success(f"Đã tạo hồ sơ cho {ho_ten} - Mẫu phiếu hẹn: {loai_gd}")

elif "2." in role:
    st.subheader("Soạn thảo 3 loại biên bản")
    loai_bb = st.radio("Chọn biên bản:", ["Biên bản Hội chẩn", "Biên bản Hội đồng", "Biên bản Giám định Y khoa"])
    noi_dung = st.text_area("Nội dung biên bản (Dùng giọng nói trên điện thoại để nhập):", height=200)
    if st.button("Chuyển sang bộ phận Kiểm tra", use_container_width=True):
        st.info("Đã gửi biên bản chờ kiểm tra!")

elif "3." in role:
    st.subheader("Rà soát & Phê duyệt")
    st.write("Hồ sơ đang chờ kiểm tra: **Nguyễn Văn A**")
    ghi_chu = st.text_input("Lý do trả lại (nếu có sai sót):")
    col1, col2 = st.columns(2)
    with col1:
        if st.button("↩️ Trả lại sửa", use_container_width=True):
            st.warning("Đã trả lại cho tài khoản Tạo biên bản!")
    with col2:
        if st.button("✅ Phê duyệt xong", use_container_width=True):
            st.success("Hồ sơ đã hoàn tất!")
`
      }
    }, document.getElementById("root"));
  </script>
</body>
</html>
