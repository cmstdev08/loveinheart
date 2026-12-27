import React, { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BellRing, Camera, Download, ImagePlus, LogOut, Moon, Smartphone, Sun } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { authService } from '@/services/authService';
import {
  getNotificationDiagnostic,
  requestSystemNotificationPermission,
  showSystemPhoneNotification,
} from '@/services/notificationService';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { uploadPrivateFile, validateMediaFile } from '@/utils/media';
import { Avatar } from '@/components/common/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input, Textarea } from '@/components/ui/Input';

export const SettingsPage: React.FC<{ onRefreshContext: (uid: string) => Promise<void> }> = ({
  onRefreshContext,
}) => {
  const { user, profile, couple, coupleSettings, userSettings, setCoupleSettings } = useAuthStore();
  const { themeMode, setThemeMode, addToast } = useUiStore();

  const [displayName, setDisplayName] = useState(profile?.display_name || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [birthDate, setBirthDate] = useState(profile?.birth_date || '');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [notifDiag, setNotifDiag] = useState(() => getNotificationDiagnostic());
  const avatarRef = useRef<HTMLInputElement>(null);

  const { data: devices = [] } = useQuery({
    queryKey: ['devices', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data } = await supabase
        .from('devices')
        .select('*')
        .eq('user_id', user!.id)
        .order('last_active_at', { ascending: false })
        .limit(5);
      return data ?? [];
    },
  });

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await authService.updateProfile(user.id, {
        display_name: displayName.trim(),
        bio: bio.trim(),
        birth_date: birthDate || null,
      });
      await onRefreshContext(user.id);
      addToast({ title: 'Đã lưu hồ sơ cá nhân', variant: 'success' });
    } catch (err) {
      addToast({ title: 'Lỗi', description: (err as Error).message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    const err = validateMediaFile(file, 'image');
    if (err) {
      addToast({ title: err, variant: 'error' });
      return;
    }
    try {
      await authService.uploadAvatar(user.id, file);
      await onRefreshContext(user.id);
      addToast({ title: 'Đã cập nhật ảnh đại diện', variant: 'success' });
    } catch (uploadErr) {
      addToast({ title: 'Lỗi tải ảnh', description: (uploadErr as Error).message, variant: 'error' });
    }
  };

  const changeTheme = async (mode: 'light' | 'dark' | 'system') => {
    setThemeMode(mode);
    if (user) {
      await supabase.from('user_settings').update({ theme_mode: mode }).eq('user_id', user.id);
    }
  };

  const changeAppPreset = async (preset: string) => {
    if (!user) return;
    await supabase
      .from('user_settings')
      .update({ app_theme_preset: preset, app_wallpaper_url: null })
      .eq('user_id', user.id);
    await onRefreshContext(user.id);
    addToast({ title: 'Đã đổi nền ứng dụng!', variant: 'love' });
  };

  const handleAppWallpaperUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    const err = validateMediaFile(file, 'image');
    if (err) {
      addToast({ title: err, variant: 'error' });
      return;
    }
    const uploaded = await uploadPrivateFile({ bucket: 'avatars', folder: user.id, file, compress: true });
    await supabase
      .from('user_settings')
      .update({ app_wallpaper_url: uploaded.path })
      .eq('user_id', user.id);
    await onRefreshContext(user.id);
    addToast({ title: 'Đã cập nhật ảnh nền ứng dụng!', variant: 'love' });
  };

  const handleExport = async () => {
    const { data, error } = await supabase.functions.invoke('export-user-data');
    if (error) {
      addToast({ title: 'Không thể xuất dữ liệu', description: error.message, variant: 'error' });
      return;
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `love-in-heart-export.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePasswordChange = async () => {
    if (newPassword.length < 6) {
      addToast({ title: 'Mật khẩu mới phải từ 6 ký tự', variant: 'error' });
      return;
    }
    try {
      await authService.updatePassword(newPassword);
      setNewPassword('');
      addToast({ title: 'Đã đổi mật khẩu thành công', variant: 'success' });
    } catch (err) {
      addToast({ title: 'Lỗi', description: (err as Error).message, variant: 'error' });
    }
  };

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold">Cài đặt & Tài khoản</h1>

      <Card className="space-y-4">
        <div className="flex items-center gap-4">
          <div className="relative">
            <Avatar src={profile?.avatar_url} name={profile?.display_name} size="xl" />
            <input
              ref={avatarRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarChange}
            />
            <button
              onClick={() => avatarRef.current?.click()}
              className="absolute bottom-0 right-0 h-7 w-7 rounded-full bg-fern-600 text-white flex items-center justify-center shadow"
              title="Đổi avatar"
            >
              <Camera className="h-3.5 w-3.5" />
            </button>
          </div>
          <div>
            <p className="font-semibold">{profile?.display_name}</p>
            <p className="text-xs text-slate-500">{user?.email}</p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-3">
          <Input
            label="Tên hiển thị"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
          <Input
            label="Ngày sinh"
            type="date"
            value={birthDate}
            onChange={(e) => setBirthDate(e.target.value)}
          />
          <Textarea
            label="Giới thiệu bản thân"
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
          />
          <Button type="submit" loading={saving}>
            Lưu hồ sơ
          </Button>
        </form>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-sm font-semibold">Giao diện</h2>
        <div className="grid grid-cols-3 gap-2">
          <Button
            variant={themeMode === 'light' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => changeTheme('light')}
          >
            <Sun className="h-4 w-4" />
            Sáng
          </Button>
          <Button
            variant={themeMode === 'dark' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => changeTheme('dark')}
          >
            <Moon className="h-4 w-4" />
            Tối
          </Button>
          <Button
            variant={themeMode === 'system' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => changeTheme('system')}
          >
            Hệ thống
          </Button>
        </div>
        <p className="text-[11px] text-slate-500">
          Ngôn ngữ hiện tại: {userSettings?.language === 'en' ? 'English' : 'Tiếng Việt'}
        </p>

        <div className="pt-3 border-t border-rose-100 dark:border-[#232926] space-y-2.5">
          <p className="text-xs font-semibold flex items-center gap-1.5">
            <ImagePlus className="h-4 w-4 text-rose-500" />
            Background ứng dụng
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: 'romantic-pink', label: 'Hồng Pastel' },
              { id: 'sakura-blush', label: 'Hoa Anh Đào' },
              { id: 'lavender-dream', label: 'Tím Mộng Mơ' },
              { id: 'sunset-rose', label: 'Hoàng Hôn' },
            ].map((p) => (
              <Button
                key={p.id}
                size="sm"
                variant={userSettings?.app_theme_preset === p.id ? 'primary' : 'secondary'}
                onClick={() => changeAppPreset(p.id)}
              >
                {p.label}
              </Button>
            ))}
          </div>
          <label className="block text-[11px] text-slate-500 pt-1">
            Hoặc tải ảnh nền riêng cho toàn ứng dụng:
            <input
              type="file"
              accept="image/*"
              onChange={handleAppWallpaperUpload}
              className="mt-1 block w-full text-xs"
            />
          </label>
        </div>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <BellRing className="h-4 w-4 text-rose-500" />
          Thông báo màn hình điện thoại
        </h2>
        <p className="text-xs text-slate-500">
          Nhận banner thông báo tin nhắn, cảnh báo vượt tốc độ, Love Touch và cảm xúc ngay trên màn hình khóa.
        </p>
        <div className="text-[11px] rounded-xl bg-rose-50/70 dark:bg-white/5 px-3 py-2 text-slate-600 dark:text-slate-300 space-y-1">
          <p>
            Trạng thái quyền:{' '}
            <strong className="text-rose-600">
              {notifDiag.permission === 'granted' || notifDiag.permission === 'native'
                ? 'Đã bật'
                : notifDiag.permission === 'denied'
                ? 'Đang bị chặn trong Cài đặt'
                : notifDiag.permission === 'unsupported'
                ? 'Trình duyệt chưa hỗ trợ'
                : 'Chưa cấp quyền (hãy bấm nút bên dưới)'}
            </strong>
          </p>
          {notifDiag.isIosSafariTab && (
            <p className="text-amber-600 dark:text-amber-400">
              Trên iPhone Safari: bấm <strong>Chia sẻ (⬆️) -&gt; Thêm vào MH chính</strong> rồi mở từ icon ngoài màn hình chính thì iOS mới cho phép hiện thông báo!
            </p>
          )}
        </div>
        <Button
          size="sm"
          variant="soft"
          onClick={async () => {
            const ok = await requestSystemNotificationPermission();
            setNotifDiag(getNotificationDiagnostic());
            if (ok) {
              await showSystemPhoneNotification({
                title: 'Love In Heart 💕',
                body: 'Đã bật thông báo ra màn hình điện thoại thành công!',
              });
              addToast({ title: 'Đã bật thông báo hệ thống!', variant: 'love' });
            } else {
              addToast({
                title: 'Chưa cấp quyền thông báo',
                description: 'Hãy bật quyền Thông báo cho Love In Heart trong Cài đặt thiết bị/trình duyệt.',
                variant: 'error',
              });
            }
          }}
        >
          <BellRing className="h-4 w-4" />
          Bật & thử thông báo màn hình
        </Button>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-sm font-semibold">Quyền riêng tư & Dữ liệu vị trí</h2>
        {couple && (
          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span>Lưu vệt lịch sử di chuyển trong ngày</span>
            <input
              type="checkbox"
              checked={Boolean(coupleSettings?.allow_location_history)}
              onChange={async (e) => {
                const { data } = await supabase
                  .from('couple_settings')
                  .update({ allow_location_history: e.target.checked })
                  .eq('couple_id', couple.id)
                  .select()
                  .single();
                if (data) setCoupleSettings(data);
                addToast({
                  title: e.target.checked ? 'Đã bật lưu lịch sử di chuyển' : 'Đã tắt lưu lịch sử di chuyển',
                  variant: 'success',
                });
              }}
            />
          </label>
        )}
      </Card>

      <Card className="space-y-3">
        <h2 className="text-sm font-semibold">Bảo mật & Đổi mật khẩu</h2>
        <div className="flex gap-2">
          <Input
            type="password"
            placeholder="Mật khẩu mới (>= 6 ký tự)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="flex-1"
          />
          <Button variant="secondary" onClick={handlePasswordChange}>
            Đổi
          </Button>
        </div>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-fern-600" />
          Thiết bị đăng nhập gần đây
        </h2>
        <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
          {devices.map((d: { id: string; device_name: string; platform: string }) => (
            <div key={d.id} className="flex justify-between py-1 border-b last:border-b-0 border-[#e8eae6] dark:border-[#232926]">
              <span>{d.device_name}</span>
              <span className="uppercase text-slate-400">{d.platform}</span>
            </div>
          ))}
        </div>
      </Card>

      <div className="flex flex-col sm:flex-row gap-3">
        <Button variant="secondary" onClick={handleExport} className="flex-1">
          <Download className="h-4 w-4" />
          Xuất dữ liệu cá nhân (JSON)
        </Button>
        <Button
          variant="danger"
          onClick={() => authService.signOut()}
          className="flex-1"
        >
          <LogOut className="h-4 w-4" />
          Đăng xuất
        </Button>
      </div>
    </div>
  );
};
