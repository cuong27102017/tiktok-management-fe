# InoxTik Finance — Frontend (ReactJS + Vite + TypeScript)

Ứng dụng Web quản lý Sản phẩm, Đơn hàng, Sổ cái tài chính & Tính toán Doanh thu / Lợi nhuận TikTok Shop (Ngành hàng Trang sức Inox), triển khai đầy đủ các hạng mục Frontend (`FE-01` – `FE-09`) theo **Engineering Spec v1.0**.

## Stack công nghệ

- **React 19 + Vite 6 + TypeScript 5.8**
- **Tailwind CSS + shadcn/ui (Radix UI primitives)**
- **TanStack Query v5** (data fetching & cache invalidation)
- **TanStack Table v8** (sorting, pagination)
- **Recharts** (biểu đồ cột `EXPECTED` vs `ACTUAL`, hỗ trợ giá trị âm)
- **MSW v2** (Mock Service Worker mô phỏng đầy đủ API & Financial Ledger)

## Chạy local

```bash
npm install
npm run dev
```

Mở trình duyệt tại `http://localhost:3000`.

### Chế độ Mock (MSW) vs Backend thật

Cấu hình trong file `.env`:

```env
VITE_API_BASE_URL=http://localhost:4000
VITE_ENABLE_MOCK=true
```

- **`VITE_ENABLE_MOCK=true`**: Dùng MSW mock cục bộ (tài khoản đăng nhập demo: `admin` / `admin123`).
- **`VITE_ENABLE_MOCK=false`**: Kết nối trực tiếp tới Backend NestJS tại `VITE_API_BASE_URL` (sử dụng JWT Access Token + HttpOnly Refresh Cookie).

## Đóng gói Production (Docker / Nginx)

```bash
docker build \
  --build-arg VITE_API_BASE_URL=https://api.yourdomain.com \
  --build-arg VITE_ENABLE_MOCK=false \
  -t inoxtik-fe:latest .

docker run -p 3000:80 inoxtik-fe:latest
```
