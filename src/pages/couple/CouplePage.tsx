import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Heart, Link2, LogOut, Sparkles, UserCheck, XCircle } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { coupleService } from '@/services/coupleService';
import { getDaysTogether, formatViDate } from '@/utils/date';
import { Avatar } from '@/components/common/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';

export const CouplePage: React.FC<{ onRefreshContext: (uid: string) => Promise<void> }> = ({
  onRefreshContext,
}) => {
  const { user, profile, partner, couple, coupleSettings } = useAuthStore();
  const { addToast } = useUiStore();
  const queryClient = useQueryClient();

  const [coupleName, setCoupleName] = useState(couple?.name || 'Không gian của chúng mình');
  const [startDate, setStartDate] = useState(
    couple?.start_date || new Date().toISOString().slice(0, 10)
  );
  const [inviteEmail, setInviteEmail] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [leaveModal, setLeaveModal] = useState(false);

  const { data: pendingInvites = [] } = useQuery({
    queryKey: ['couple-invites', user?.id],
    queryFn: () => coupleService.getMyInvitations(),
    enabled: Boolean(user),
  });

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setLoading(true);
    try {
      const res = await coupleService.createInvite({
        coupleName,
        startDate,
        inviteeEmail: inviteEmail || undefined,
      });
      addToast({
        title: `Đã tạo mã ghép đôi: ${res.invite_code}`,
        description: 'Gửi mã này cho người ấy để kết nối!',
        variant: 'love',
      });
      queryClient.invalidateQueries({ queryKey: ['couple-invites', user.id] });
      await onRefreshContext(user.id);
    } catch (err) {
      addToast({ title: 'Không thể tạo mã', description: (err as Error).message, variant: 'error' });
      await onRefreshContext(user.id);
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !joinCode.trim()) return;
    setLoading(true);
    try {
      await coupleService.acceptInvite(joinCode);
      addToast({ title: 'Ghép đôi thành công! 💕', variant: 'love' });
      await onRefreshContext(user.id);
    } catch (err) {
      addToast({ title: 'Ghép đôi thất bại', description: (err as Error).message, variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveCouple = async () => {
    if (!couple || !user) return;
    setLoading(true);
    try {
      await coupleService.updateCouple(couple.id, { name: coupleName, start_date: startDate });
      addToast({ title: 'Đã cập nhật hồ sơ cặp đôi', variant: 'success' });
      await onRefreshContext(user.id);
    } catch (err) {
      addToast({ title: 'Lỗi cập nhật', description: (err as Error).message, variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleLeave = async () => {
    if (!user) return;
    setLoading(true);
    try {
      await coupleService.leaveCouple();
      setLeaveModal(false);
      addToast({ title: 'Đã rời khỏi cặp đôi', variant: 'default' });
      await onRefreshContext(user.id);
    } catch (err) {
      addToast({ title: 'Lỗi', description: (err as Error).message, variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    addToast({ title: `Đã sao chép mã ${code}`, variant: 'success' });
  };

  const isPaired = couple?.status === 'active';

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-serif font-bold text-slate-900 dark:text-white">
            {isPaired ? 'Hồ sơ cặp đôi' : 'Ghép đôi'}
          </h1>
          <p className="text-xs text-slate-500">
            {isPaired
              ? 'Không gian riêng tư được bảo vệ hai chiều'
              : 'Kết nối hai tài khoản để mở khóa toàn bộ tính năng'}
          </p>
        </div>
      </div>

      {isPaired ? (
        <>
          <Card className="text-center space-y-4">
            <div className="flex items-center justify-center gap-4">
              <Avatar src={profile?.avatar_url} name={profile?.display_name} size="xl" ring />
              <div className="h-10 w-10 rounded-full bg-rose-100 dark:bg-rose-500/20 flex items-center justify-center animate-pulse-heart">
                <Heart className="h-5 w-5 text-rose-500 fill-rose-500" />
              </div>
              <Avatar src={partner?.avatar_url} name={partner?.display_name || 'Người thương'} size="xl" ring />
            </div>
            <div>
              <h2 className="text-lg font-bold">
                {profile?.display_name || 'Bạn'} & {partner?.display_name || 'Người thương'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Yêu nhau từ {couple?.start_date ? formatViDate(couple.start_date) : '—'} •{' '}
                <span className="font-semibold text-rose-500">
                  {getDaysTogether(couple?.start_date)} ngày
                </span>
              </p>
            </div>
          </Card>

          <Card className="space-y-4">
            <h3 className="font-semibold text-sm">Thông tin cặp đôi</h3>
            <Input
              label="Tên không gian chung"
              value={coupleName}
              onChange={(e) => setCoupleName(e.target.value)}
            />
            <Input
              label="Ngày bắt đầu yêu"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <div className="grid grid-cols-3 gap-2 pt-1">
              {(['classic', 'minimal', 'polaroid'] as const).map((layout) => (
                <button
                  key={layout}
                  type="button"
                  onClick={async () => {
                    if (!couple) return;
                    await coupleService.updateCoupleSettings(couple.id, { home_layout: layout });
                    if (user) await onRefreshContext(user.id);
                    addToast({ title: `Đã đổi phong cách: ${layout}`, variant: 'success' });
                  }}
                  className={`py-2 px-3 rounded-xl text-xs font-medium border transition-all ${
                    coupleSettings?.home_layout === layout
                      ? 'border-rose-400 bg-rose-50 text-rose-600 dark:bg-rose-500/20'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {layout === 'classic' ? 'Cổ điển' : layout === 'minimal' ? 'Tối giản' : 'Polaroid'}
                </button>
              ))}
            </div>
            <Button onClick={handleSaveCouple} loading={loading} className="w-full">
              Lưu thay đổi
            </Button>
          </Card>

          <Card className="border-red-100 dark:border-red-900/40">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-red-600">Rời khỏi cặp đôi</p>
                <p className="text-xs text-slate-500">
                  Ngắt kết nối và khóa quyền truy cập dữ liệu chung
                </p>
              </div>
              <Button variant="danger" size="sm" onClick={() => setLeaveModal(true)}>
                <LogOut className="h-4 w-4" />
                Rời đi
              </Button>
            </div>
          </Card>
        </>
      ) : (
        <div className="space-y-4">
          <Card className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="h-10 w-10 rounded-2xl bg-rose-100 text-rose-500 flex items-center justify-center">
                <Link2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-semibold text-sm">Nhập mã từ người yêu</h2>
                <p className="text-xs text-slate-500">Nếu người ấy đã tạo mã, nhập tại đây</p>
              </div>
            </div>
            <form onSubmit={handleJoin} className="flex gap-2">
              <Input
                placeholder="VD: A1B2C3"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                className="uppercase tracking-widest font-semibold"
              />
              <Button type="submit" loading={loading} className="shrink-0">
                <UserCheck className="h-4 w-4" />
                Kết nối
              </Button>
            </form>
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="h-10 w-10 rounded-2xl bg-lavender-100 text-lavender-500 flex items-center justify-center">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-semibold text-sm">Tạo mã ghép đôi mới</h2>
                <p className="text-xs text-slate-500">Tạo không gian và gửi mã cho người ấy</p>
              </div>
            </div>
            <form onSubmit={handleCreateInvite} className="space-y-3">
              <Input
                label="Tên cặp đôi"
                value={coupleName}
                onChange={(e) => setCoupleName(e.target.value)}
              />
              <Input
                label="Ngày bắt đầu yêu"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
              <Input
                label="Email người yêu (tùy chọn)"
                type="email"
                placeholder="nguoiay@example.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
              />
              <Button type="submit" loading={loading} className="w-full">
                Tạo mã ghép đôi
              </Button>
            </form>
          </Card>

          {pendingInvites.length > 0 && (
            <Card className="space-y-3">
              <h3 className="text-sm font-semibold">Lời mời đang chờ</h3>
              {pendingInvites.map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between p-3 rounded-2xl bg-rose-50/70 dark:bg-slate-800/70"
                >
                  <div>
                    <p className="text-base font-bold tracking-widest text-rose-600">
                      {inv.invite_code}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Hết hạn: {formatViDate(inv.expires_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button size="sm" variant="soft" onClick={() => copyCode(inv.invite_code)}>
                      <Copy className="h-3.5 w-3.5" />
                      Chép
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        await coupleService.cancelInvite(inv.id);
                        queryClient.invalidateQueries({ queryKey: ['couple-invites', user?.id] });
                      }}
                    >
                      <XCircle className="h-4 w-4 text-slate-400" />
                    </Button>
                  </div>
                </div>
              ))}
            </Card>
          )}
        </div>
      )}

      <Modal open={leaveModal} onClose={() => setLeaveModal(false)} title="Xác nhận rời cặp đôi">
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Sau khi rời khỏi cặp đôi, cả hai sẽ không còn truy cập được dữ liệu chung của cặp đôi
            này nữa. Bạn có chắc chắn muốn tiếp tục?
          </p>
          <div className="flex gap-2 justify-end">
            <Button variant="ghost" onClick={() => setLeaveModal(false)}>
              Hủy
            </Button>
            <Button variant="danger" loading={loading} onClick={handleLeave}>
              Xác nhận rời đi
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
