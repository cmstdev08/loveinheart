import React, { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { HeartHandshake, MessageSquarePlus, Send, Users } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { formatRelativeVi } from '@/utils/date';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

interface DiscoverCouple {
  id: string;
  name: string;
  start_date: string;
}

interface CrossRoom {
  id: string;
  couple_a_id: string;
  couple_b_id: string;
  created_at: string;
}

interface CrossMessage {
  id: string;
  room_id: string;
  sender_couple_id: string;
  sender_id: string;
  content: string;
  created_at: string;
}

export const CrossCoupleChat: React.FC = () => {
  const { user, couple } = useAuthStore();
  const { addToast } = useUiStore();
  const queryClient = useQueryClient();

  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [targetCode, setTargetCode] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  const myCoupleId = couple?.id;

  const { data: couples = [] } = useQuery({
    queryKey: ['discover-couples'],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('list_discoverable_couples');
      if (error) throw error;
      return ((data as DiscoverCouple[]) ?? []).filter((c) => c.id !== myCoupleId);
    },
  });

  const { data: rooms = [] } = useQuery({
    queryKey: ['cross-rooms', myCoupleId],
    enabled: Boolean(myCoupleId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('cross_couple_rooms')
        .select('*')
        .order('updated_at', { ascending: false });
      if (error) throw error;
      return (data as CrossRoom[]) ?? [];
    },
  });

  const { data: messages = [] } = useQuery({
    queryKey: ['cross-messages', selectedRoomId],
    enabled: Boolean(selectedRoomId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('cross_couple_messages')
        .select('*')
        .eq('room_id', selectedRoomId!)
        .order('created_at', { ascending: true })
        .limit(80);
      if (error) throw error;
      return (data as CrossMessage[]) ?? [];
    },
  });

  useEffect(() => {
    if (!selectedRoomId) return;
    const ch = supabase
      .channel(`cross-room:${selectedRoomId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'cross_couple_messages',
          filter: `room_id=eq.${selectedRoomId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ['cross-messages', selectedRoomId] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(ch);
    };
  }, [selectedRoomId, queryClient]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const openRoomWith = async (targetCoupleId: string) => {
    try {
      const { data, error } = await supabase.rpc('open_cross_couple_room', {
        p_target_couple_id: targetCoupleId,
      });
      if (error) throw error;
      setSelectedRoomId(data as string);
      queryClient.invalidateQueries({ queryKey: ['cross-rooms', myCoupleId] });
    } catch (err) {
      addToast({ title: 'Không thể mở phòng chat', description: (err as Error).message, variant: 'error' });
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoomId || !user || !myCoupleId || !text.trim()) return;
    const { error } = await supabase.from('cross_couple_messages').insert({
      room_id: selectedRoomId,
      sender_couple_id: myCoupleId,
      sender_id: user.id,
      content: text.trim(),
    });
    if (error) {
      addToast({ title: 'Lỗi gửi tin nhắn', description: error.message, variant: 'error' });
      return;
    }
    setText('');
    queryClient.invalidateQueries({ queryKey: ['cross-messages', selectedRoomId] });
  };

  const getCoupleName = (id: string) =>
    couples.find((c) => c.id === id)?.name || `Cặp đôi ${id.slice(0, 6)}`;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 h-[calc(100vh-14.5rem)]">
      {/* Left: Active Couple Rooms & Discover */}
      <Card className="md:col-span-1 flex flex-col gap-3 overflow-y-auto">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5" />
            Các cặp đôi
          </h3>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (targetCode.trim()) openRoomWith(targetCode.trim());
          }}
          className="flex gap-1.5"
        >
          <input
            value={targetCode}
            onChange={(e) => setTargetCode(e.target.value)}
            placeholder="Dán ID cặp đôi..."
            className="flex-1 rounded-xl border border-[#e8eae6] dark:border-[#232926] bg-[#fafaf9] dark:bg-[#0e1110] px-2.5 py-1.5 text-xs focus:outline-none"
          />
          <Button type="submit" size="sm" variant="secondary">
            <MessageSquarePlus className="h-3.5 w-3.5" />
          </Button>
        </form>

        <div className="space-y-1.5">
          {rooms.map((r) => {
            const otherId = r.couple_a_id === myCoupleId ? r.couple_b_id : r.couple_a_id;
            return (
              <button
                key={r.id}
                onClick={() => setSelectedRoomId(r.id)}
                className={`w-full text-left px-3 py-2 rounded-xl text-xs font-medium transition-colors flex items-center gap-2 ${
                  selectedRoomId === r.id
                    ? 'bg-[#ebf0ec] text-fern-600 dark:bg-fern-600/20'
                    : 'hover:bg-[#f5f6f4] dark:hover:bg-[#1c221f]'
                }`}
              >
                <HeartHandshake className="h-4 w-4 shrink-0 text-rose-500" />
                <span className="truncate">{getCoupleName(otherId)}</span>
              </button>
            );
          })}

          {couples.length > 0 && (
            <div className="pt-2 border-t border-[#e8eae6] dark:border-[#232926]">
              <p className="text-[10px] font-semibold uppercase text-slate-400 mb-1.5">
                Kết nối cặp đôi khác
              </p>
              {couples.map((c) => (
                <button
                  key={c.id}
                  onClick={() => openRoomWith(c.id)}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-slate-600 dark:text-slate-300 hover:bg-[#f5f6f4] dark:hover:bg-[#1c221f] truncate"
                >
                  + {c.name}
                </button>
              ))}
            </div>
          )}

          {rooms.length === 0 && couples.length === 0 && (
            <p className="text-xs text-slate-400 py-4 text-center">
              Chưa có cặp đôi nào khác đang hoạt động.
            </p>
          )}
        </div>
      </Card>

      {/* Right: Conversation */}
      <Card padded={false} className="md:col-span-2 flex flex-col overflow-hidden">
        {selectedRoomId ? (
          <>
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-[#fafaf9] dark:bg-[#0e1110]">
              {messages.map((m) => {
                const isMyCouple = m.sender_couple_id === myCoupleId;
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${isMyCouple ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${
                        isMyCouple
                          ? 'bg-fern-600 text-white'
                          : 'bg-white dark:bg-[#151917] border border-[#e8eae6] dark:border-[#232926]'
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">{m.content}</p>
                    </div>
                    <span className="text-[10px] text-slate-400 mt-0.5 px-1">
                      {formatRelativeVi(m.created_at)}
                    </span>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            <form
              onSubmit={handleSend}
              className="p-2.5 border-t border-[#e8eae6] dark:border-[#232926] flex gap-2 bg-white dark:bg-[#151917]"
            >
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Nhắn tin với cặp đôi này..."
                className="flex-1 rounded-xl border border-[#e8eae6] dark:border-[#232926] bg-[#fafaf9] dark:bg-[#0e1110] px-3.5 py-2 text-sm focus:outline-none"
              />
              <Button type="submit" size="icon" disabled={!text.trim()}>
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center p-6 text-center text-xs text-slate-400">
            Chọn một cặp đôi ở danh sách bên trái để bắt đầu trò chuyện.
          </div>
        )}
      </Card>
    </div>
  );
};
