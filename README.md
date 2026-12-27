# Love In Heart 💕

Ứng dụng dành riêng cho các cặp đôi yêu nhau (kết hợp tính năng của Bump, Love8 và InLove), sử dụng kiến trúc **React + TypeScript + Tailwind CSS + Supabase + Capacitor**.

---

## 1. Chạy dự án Local

```bash
# 1. Cài đặt thư viện
npm install

# 2. Tạo file biến môi trường từ mẫu
cp .env.example .env
# Điền VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY vào .env

# 3. Khởi động dev server
npm run dev
```

## 2. Cấu hình Supabase Cloud

1. Tạo project mới trên [Supabase Dashboard](https://supabase.com/dashboard).
2. Vào **SQL Editor** và chạy lần lượt các file trong `supabase/migrations/`:
   - `20261227000001_core_schema_and_auth.sql`
   - `20261227000002_features_schema.sql`
   - `20261227000003_rls_and_functions.sql`
   - `20261227000004_storage_buckets.sql`
3. Chạy `supabase/seed.sql` để nạp danh mục `pet_items`, `questions`, và `games`.
4. (Tùy chọn) Bật Google / Apple OAuth trong **Authentication -> Providers**.
5. Deploy Edge Functions (nếu dùng xuất dữ liệu & push notification):
   ```bash
   supabase functions deploy export-user-data
   supabase functions deploy send-push-notification
   ```
6. Để cấp quyền Admin cho tài khoản của bạn, thêm `user_id` vào bảng `public.admin_roles` trực tiếp từ SQL Editor (người dùng không thể tự nâng quyền từ frontend).

## 3. Deploy lên Vercel

1. Đẩy mã nguồn lên GitHub/GitLab.
2. Import project vào [Vercel](https://vercel.com).
3. Thêm Environment Variables trên Vercel:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. `vercel.json` đã cấu hình sẵn SPA rewrite và security headers. Nhấn **Deploy**.

## 4. Build ứng dụng iOS (.ipa)

### Cách A: Build tự động trên GitHub Actions (Không cần máy Mac)
Repo đã có sẵn workflow [.github/workflows/build-ios-ipa.yml](.github/workflows/build-ios-ipa.yml):
1. Vào GitHub Repo -> **Settings -> Secrets and variables -> Actions -> New repository secret**, thêm 2 biến:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
2. Vào tab **Actions -> Build iOS IPA -> Run workflow**.
3. Sau khi chạy xong (~3–5 phút), tải file **`LoveInHeart-unsigned-ipa`** ở mục **Artifacts** (có thể cài lên iPhone qua Sideloadly / AltStore / TrollStore, hoặc ký bằng chứng chỉ Apple Developer).

### Cách B: Build trực tiếp bằng Xcode trên macOS

> Lưu ý: Build `.ipa` yêu cầu máy macOS có cài đặt **Xcode** và tài khoản Apple Developer.

```bash
# 1. Build web bundle
npm run build

# 2. Thêm platform iOS & Android (chạy 1 lần)
npx cap add ios
npx cap add android

# 3. Đồng bộ mã nguồn vào native project
npx cap sync

# 4. Mở Xcode
npx cap open ios
```

### Quyền hệ thống & Chạy nền iOS (.ipa) cần khai báo trong `ios/App/App/Info.plist`:
- Xem mẫu đầy đủ tại `ios-widget-extension/Info.plist.snippet`:
  - `UIBackgroundModes`: `location`, `fetch`, `remote-notification` (Trong Xcode: **Signing & Capabilities -> + Capability -> Background Modes -> tích chọn `Location updates`**).
  - `NSLocationWhenInUseUsageDescription`: Chia sẻ vị trí hiện tại với người yêu.
  - `NSLocationAlwaysAndWhenInUseUsageDescription`: Cho phép cập nhật vị trí nền khi khóa màn hình với 4G/5G/WiFi (chọn quyền **Always / Luôn luôn** trên iPhone).
  - `NSCameraUsageDescription`: Chụp ảnh kỷ niệm và avatar.
  - `NSPhotoLibraryUsageDescription`: Chọn ảnh/video tải lên thư viện chung.
  - `NSMicrophoneUsageDescription`: Ghi âm tin nhắn thoại trong Love Chat.

### Thêm iOS Home Screen Widget (WidgetKit):
1. Trong Xcode: **File -> New -> Target -> Widget Extension** (`LoveInHeartWidget`).
2. Bật **App Groups** (`group.com.loveinheart.app`) cho cả target `App` và `LoveInHeartWidget`.
3. Thay nội dung widget bằng mã nguồn trong `ios-widget-extension/LoveInHeartWidget.swift`.
4. Chọn **Product -> Archive -> Distribute App** để xuất file `.ipa`.

## 5. Ghi chú bảo mật & API thực tế

- **Không hardcode `service_role` key** ở frontend.
- Tất cả 41 bảng đều bật **Row Level Security (RLS)**; dữ liệu cặp đôi được kiểm tra thông qua `private.is_couple_member(couple_id)` ở PostgreSQL.
- Toàn bộ ảnh/video riêng tư nằm trong **Private Buckets** và truy cập qua **Signed URL** có thời hạn.
- **Love Battery**: Chỉ đọc pin qua `navigator.getBattery()` khi trình duyệt/thiết bị hỗ trợ; trên iOS Safari/WebView sẽ hiển thị trạng thái *không hỗ trợ* thay vì giả lập số liệu.
