import React, { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Edit3,
  Heart,
  Image as ImageIcon,
  Mic,
  Palette,
  Pin,
  Reply,
  RotateCcw,
  Search,
  Send,
  Smile,
  Square,
  Users,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { uploadPrivateFile, validateMediaFile, createSignedUrl } from '@/utils/media';
import { formatRelativeVi } from '@/utils/date';
import { playCuteSound } from '@/utils/sound';
import { Avatar } from '@/components/common/Avatar';
import { PrivateImage } from '@/components/common/PrivateImage';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { CrossCoupleChat } from './CrossCoupleChat';
import type { ChatMessage } from '@/types/database';

const STICKERS = ['🥰', '😘', '🫂', '💐', '🍓', '🧸', '✨', '💍'];
const REACTIONS = ['❤️', '😘', '😂', '🥺', '🔥'];

export const ChatPage: React.FC = () => {
  const { user, partner, couple, coupleSettings, setCoupleSettings } = useAuthStore();
  const { addToast } = useUiStore();
  const queryClient = useQueryClient();

  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [showStickers, setShowStickers] = useState(false);
  const [bgModalOpen, setBgModalOpen] = useState(false);
  const [chatBgUrl, setChatBgUrl] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [partnerOnline, setPartnerOnline] = useState(false);
  const [recording, setRecording] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [chatTab, setChatTab] = useState<'private' | 'couples'>('private');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);
  const typingChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const coupleId = couple?.id;

  useEffect(() => {
    let active = true;
    const path = coupleSettings?.chat_wallpaper_url;
    if (!path) {
      setChatBgUrl(null);
      return;
    }
    createSignedUrl('chat-media', path).then((url) => {
      if (active) setChatBgUrl(url);
    });
    return () => {
      active = false;
    };
  }, [coupleSettings?.chat_wallpaper_url]);

  const selectChatPreset = async (preset: string) => {
    if (!coupleId) return;
    const { data } = await supabase
      .from('couple_settings')
      .update({ chat_theme_preset: preset, chat_wallpaper_url: null })
      .eq('couple_id', coupleId)
      .select()
      .single();
    if (data) setCoupleSettings(data);
    setBgModalOpen(false);
    addToast({ title: 'Đã đổi nền hộp thoại!', variant: 'love' });
  };

  const handleChatWallpaperUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !coupleId) return;
    const err = validateMediaFile(file, 'image');
    if (err) {
      addToast({ title: err, variant: 'error' });
      return;
    }
    const uploaded = await uploadPrivateFile({ bucket: 'chat-media', folder: coupleId, file, compress: true });
    const { data } = await supabase
      .from('couple_settings')
      .update({ chat_wallpaper_url: uploaded.path })
      .eq('couple_id', coupleId)
      .select()
      .single();
    if (data) setCoupleSettings(data);
    setBgModalOpen(false);
    addToast({ title: 'Đã đổi ảnh nền hộp thoại!', variant: 'love' });
  };

  const chatPresetClass: Record<string, string> = {
    default: 'bg-[#fafaf9] dark:bg-[#0e1110]',
    'soft-pink': 'bg-gradient-to-b from-[#fff1f3] to-[#ffe4e8] dark:from-[#1f1218] dark:to-[#140d11]',
    lavender: 'bg-gradient-to-b from-[#f6f4ff] to-[#ede9fe] dark:from-[#171324] dark:to-[#100e18]',
    'starry-night': 'bg-gradient-to-b from-[#0f172a] to-[#1e1b4b] text-white',
  };
  const activeChatBg = chatPresetClass[coupleSettings?.chat_theme_preset || 'default'] || chatPresetClass.default;

  const { data: messages = [] } = useQuery({
    queryKey: ['messages', coupleId],
    enabled: Boolean(coupleId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('messages')
        .select('*, reactions:message_reactions(*), attachments:message_attachments(*)')
        .eq('couple_id', coupleId!)
        .order('created_at', { ascending: true })
        .limit(80);
      if (error) throw error;
      return (data as ChatMessage[]) ?? [];
    },
  });

  // Presence & Typing indicator channel
  useEffect(() => {
    if (!coupleId || !user) return;
    const ch = supabase.channel(`chat-presence:${coupleId}`, {
      config: { presence: { key: user.id } },
    });

    ch.on('presence', { event: 'sync' }, () => {
      const state = ch.presenceState();
      setPartnerOnline(Boolean(partner?.id && state[partner.id]));
    })
      .on('broadcast', { event: 'typing' }, (payload) => {
        if (payload.payload?.userId !== user.id) {
          setPartnerTyping(Boolean(payload.payload?.typing));
        }
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await ch.track({ online_at: new Date().toISOString() });
        }
      });

    typingChannelRef.current = ch;
    return () => {
      supabase.removeChannel(ch);
      typingChannelRef.current = null;
    };
  }, [coupleId, user, partner?.id]);

  // Mark incoming messages as read
  useEffect(() => {
    if (!user || !coupleId || messages.length === 0) return;
    const unreadIds = messages
      .filter((m) => m.sender_id !== user.id && !m.read_at)
      .map((m) => m.id);
    if (unreadIds.length > 0) {
      supabase
        .from('messages')
        .update({ read_at: new Date().toISOString() })
        .in('id', unreadIds)
        .then(() => {});
    }
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, user, coupleId]);

  const emitTyping = (isTyping: boolean) => {
    typingChannelRef.current?.send({
      type: 'broadcast',
      event: 'typing',
      payload: { userId: user?.id, typing: isTyping },
    });
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!user || !coupleId || !text.trim()) return;

    if (editingMsg) {
      await supabase
        .from('messages')
        .update({ content: text.trim(), edited_at: new Date().toISOString() })
        .eq('id', editingMsg.id);
      setEditingMsg(null);
      setText('');
      queryClient.invalidateQueries({ queryKey: ['messages', coupleId] });
      return;
    }

    const isHeart = text.trim() === '❤️' || text.toLowerCase().includes('yêu');
    const { error } = await supabase.from('messages').insert({
      couple_id: coupleId,
      sender_id: user.id,
      content: text.trim(),
      message_type: isHeart ? 'heart_effect' : 'text',
      reply_to_id: replyTo?.id ?? null,
    });

    if (error) {
      addToast({ title: 'Không thể gửi tin nhắn', description: error.message, variant: 'error' });
      return;
    }
    setText('');
    setReplyTo(null);
    emitTyping(false);
    if (partner) {
      await supabase.from('notifications').insert({
        user_id: partner.id,
        couple_id: coupleId,
        actor_id: user.id,
        type: 'new_message',
        title: 'Tin nhắn mới 💬',
        body: text.trim().slice(0, 80),
        action_url: '/chat',
      });
    }
    queryClient.invalidateQueries({ queryKey: ['messages', coupleId] });
  };

  const sendQuickHeartMsg = async () => {
    if (!user || !coupleId) return;
    playCuteSound('heart');
    await supabase.from('messages').insert({
      couple_id: coupleId,
      sender_id: user.id,
      content: 'Gửi bạn một nhịp đập trái tim ❤️',
      message_type: 'heart_effect',
    });
    queryClient.invalidateQueries({ queryKey: ['messages', coupleId] });
  };

  const sendSticker = async (sticker: string) => {
    if (!user || !coupleId) return;
    await supabase.from('messages').insert({
      couple_id: coupleId,
      sender_id: user.id,
      content: sticker,
      message_type: 'sticker',
    });
    setShowStickers(false);
    queryClient.invalidateQueries({ queryKey: ['messages', coupleId] });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user || !coupleId) return;
    const err = validateMediaFile(file, 'any');
    if (err) {
      addToast({ title: err, variant: 'error' });
      return;
    }

    setUploading(true);
    try {
      const uploaded = await uploadPrivateFile({
        bucket: 'chat-media',
        folder: coupleId,
        file,
      });
      const isVideo = file.type.startsWith('video/');
      const { data: msg, error } = await supabase
        .from('messages')
        .insert({
          couple_id: coupleId,
          sender_id: user.id,
          content: isVideo ? 'Đã gửi một video' : 'Đã gửi một ảnh',
          message_type: isVideo ? 'video' : 'image',
        })
        .select()
        .single();
      if (error) throw error;

      await supabase.from('message_attachments').insert({
        message_id: msg.id,
        couple_id: coupleId,
        storage_path: uploaded.path,
        file_type: isVideo ? 'video' : 'image',
        file_size: uploaded.size,
      });

      queryClient.invalidateQueries({ queryKey: ['messages', coupleId] });
    } catch (uploadErr) {
      addToast({
        title: 'Upload thất bại',
        description: (uploadErr as Error).message,
        variant: 'error',
      });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const toggleVoiceRecording = async () => {
    if (!user || !coupleId) return;
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => audioChunksRef.current.push(ev.data);
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const file = new File([blob], `voice-${Date.now()}.webm`, { type: 'audio/webm' });
        const uploaded = await uploadPrivateFile({
          bucket: 'chat-media',
          folder: coupleId,
          file,
          compress: false,
        });
        const { data: msg } = await supabase
          .from('messages')
          .insert({
            couple_id: coupleId,
            sender_id: user.id,
            content: '🎙️ Tin nhắn thoại',
            message_type: 'voice',
          })
          .select()
          .single();
        if (msg) {
          await supabase.from('message_attachments').insert({
            message_id: msg.id,
            couple_id: coupleId,
            storage_path: uploaded.path,
            file_type: 'audio',
            file_size: uploaded.size,
          });
          queryClient.invalidateQueries({ queryKey: ['messages', coupleId] });
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      addToast({ title: 'Không có quyền truy cập micro', variant: 'error' });
    }
  };

  const toggleReaction = async (messageId: string, emoji: string) => {
    if (!user || !coupleId) return;
    await supabase.from('message_reactions').upsert(
      { message_id: messageId, couple_id: coupleId, user_id: user.id, emoji },
      { onConflict: 'message_id,user_id,emoji' }
    );
    queryClient.invalidateQueries({ queryKey: ['messages', coupleId] });
  };

  const recallMessage = async (msg: ChatMessage) => {
    await supabase
      .from('messages')
      .update({ is_recalled: true, content: 'Tin nhắn đã được thu hồi' })
      .eq('id', msg.id);
    queryClient.invalidateQueries({ queryKey: ['messages', coupleId] });
  };

  const togglePin = async (msg: ChatMessage) => {
    await supabase.from('messages').update({ is_pinned: !msg.is_pinned }).eq('id', msg.id);
    queryClient.invalidateQueries({ queryKey: ['messages', coupleId] });
  };

  const pinnedMessages = messages.filter((m) => m.is_pinned && !m.is_recalled);
  const filteredMessages = search.trim()
    ? messages.filter((m) => m.content.toLowerCase().includes(search.toLowerCase()))
    : messages;

  return (
    <div className="space-y-3">
      <div className="inline-flex rounded-xl bg-[#f5f6f4] dark:bg-[#151917] p-1 border border-[#e8eae6] dark:border-[#232926]">
        <button
          onClick={() => setChatTab('private')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
            chatTab === 'private'
              ? 'bg-white dark:bg-[#232926] shadow-sm text-fern-600'
              : 'text-slate-500'
          }`}
        >
          <Heart className="h-3.5 w-3.5" />
          Riêng tư (Hai đứa)
        </button>
        <button
          onClick={() => setChatTab('couples')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
            chatTab === 'couples'
              ? 'bg-white dark:bg-[#232926] shadow-sm text-fern-600'
              : 'text-slate-500'
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          Giữa các cặp đôi
        </button>
      </div>

      {chatTab === 'couples' ? (
        <CrossCoupleChat />
      ) : (
        <div className="flex flex-col h-[calc(100vh-14.5rem)] glass-card rounded-2xl overflow-hidden">
      {/* Chat Header */}
      <div className="px-4 py-3 border-b border-[#e8eae6] dark:border-[#232926] flex items-center justify-between bg-white dark:bg-[#151917]">
        <div className="flex items-center gap-2.5">
          <Avatar src={partner?.avatar_url} name={partner?.display_name} size="sm" />
          <div>
            <p className="text-sm font-semibold">{partner?.display_name || 'Người thương'}</p>
            <p className="text-[11px] text-slate-500">
              {partnerTyping ? (
                <span className="text-fern-600 font-medium">Đang nhập...</span>
              ) : partnerOnline ? (
                <span className="text-emerald-600">● Đang trực tuyến</span>
              ) : (
                'Ngoại tuyến'
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setBgModalOpen(true)}
            title="Đổi nền hộp thoại"
            className="p-2 rounded-xl hover:bg-rose-50 dark:hover:bg-slate-800 text-rose-500"
          >
            <Palette className="h-4 w-4" />
          </button>
          <button
            onClick={() => setShowSearch((s) => !s)}
            className="p-2 rounded-xl hover:bg-[#f5f6f4] dark:hover:bg-slate-800 text-slate-500"
          >
            <Search className="h-4 w-4" />
          </button>
        </div>
      </div>

      {showSearch && (
        <div className="px-4 py-2 border-b border-[#e8eae6] dark:border-[#232926] bg-[#fafaf9] dark:bg-[#111513]">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm trong cuộc trò chuyện..."
            className="w-full text-xs bg-transparent focus:outline-none"
          />
        </div>
      )}

      {pinnedMessages.length > 0 && (
        <div className="px-4 py-2 bg-rose-50 dark:bg-rose-500/10 border-b border-rose-100 dark:border-[#232926] flex items-center gap-2 text-xs">
          <Pin className="h-3.5 w-3.5 text-fern-600 shrink-0" />
          <span className="truncate font-medium">
            Đã ghim: {pinnedMessages[pinnedMessages.length - 1].content}
          </span>
        </div>
      )}

      {/* Messages Feed */}
      <div
        className={`relative flex-1 overflow-y-auto p-4 space-y-3 bg-cover bg-center ${activeChatBg}`}
        style={chatBgUrl ? { backgroundImage: `url(${chatBgUrl})` } : undefined}
      >
        {filteredMessages.map((msg) => {
          const isMe = msg.sender_id === user?.id;
          return (
            <div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
              <div
                className={`group max-w-[78%] rounded-2xl px-3.5 py-2.5 text-sm ${
                  msg.is_recalled
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 italic'
                    : isMe
                    ? 'bg-fern-600 text-white'
                    : 'bg-white dark:bg-[#151917] border border-[#e8eae6] dark:border-[#232926] text-slate-900 dark:text-white'
                }`}
              >
                {msg.message_type === 'sticker' ? (
                  <span className="text-4xl">{msg.content}</span>
                ) : (
                  <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                )}

                {msg.message_type === 'heart_effect' && !msg.is_recalled && (
                  <div className="mt-1 flex items-center gap-1 text-[10px] opacity-85">
                    <Heart className="h-3 w-3 fill-current" />
                    <span>Hiệu ứng trái tim</span>
                  </div>
                )}

                {!msg.is_recalled &&
                  msg.attachments?.map((att) =>
                    att.file_type === 'image' ? (
                      <PrivateImage
                        key={att.id}
                        bucket="chat-media"
                        path={att.storage_path}
                        className="mt-2 rounded-xl max-h-56 object-cover"
                      />
                    ) : null
                  )}

                {msg.reactions && msg.reactions.length > 0 && (
                  <div className="flex gap-1 mt-1.5">
                    {msg.reactions.map((r) => (
                      <span
                        key={r.id}
                        className="px-1.5 py-0.5 rounded-full bg-black/10 text-[11px]"
                      >
                        {r.emoji}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Quick Actions */}
              {!msg.is_recalled && (
                <div className="flex items-center gap-1.5 mt-1 px-1 text-[10px] text-slate-400">
                  <span>{formatRelativeVi(msg.created_at)}</span>
                  {isMe && msg.read_at && <span>• Đã xem</span>}
                  {REACTIONS.slice(0, 3).map((em) => (
                    <button
                      key={em}
                      onClick={() => toggleReaction(msg.id, em)}
                      className="hover:scale-125 transition-transform"
                    >
                      {em}
                    </button>
                  ))}
                  <button onClick={() => setReplyTo(msg)} title="Trả lời">
                    <Reply className="h-3 w-3" />
                  </button>
                  <button onClick={() => togglePin(msg)} title="Ghim">
                    <Pin className="h-3 w-3" />
                  </button>
                  {isMe && (
                    <>
                      <button
                        onClick={() => {
                          setEditingMsg(msg);
                          setText(msg.content);
                        }}
                        title="Sửa"
                      >
                        <Edit3 className="h-3 w-3" />
                      </button>
                      <button onClick={() => recallMessage(msg)} title="Thu hồi">
                        <RotateCcw className="h-3 w-3" />
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Sticker Drawer */}
      {showStickers && (
        <div className="px-4 py-2.5 border-t border-[#e8eae6] dark:border-[#232926] bg-white dark:bg-[#151917] flex gap-3 overflow-x-auto">
          {STICKERS.map((s) => (
            <button
              key={s}
              onClick={() => sendSticker(s)}
              className="text-2xl hover:scale-125 transition-transform"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Reply / Edit Banner */}
      {(replyTo || editingMsg) && (
        <div className="px-4 py-1.5 bg-rose-50 dark:bg-[#1a1f1c] text-xs flex items-center justify-between">
          <span className="truncate">
            {editingMsg ? `Đang sửa: ${editingMsg.content}` : `Trả lời: ${replyTo?.content}`}
          </span>
          <button
            onClick={() => {
              setReplyTo(null);
              setEditingMsg(null);
              setText('');
            }}
            className="text-rose-500 font-medium"
          >
            Hủy
          </button>
        </div>
      )}

      {/* Input Bar */}
      <form
        onSubmit={handleSend}
        className="p-2.5 border-t border-[#e8eae6] dark:border-[#232926] bg-white dark:bg-[#151917] flex items-center gap-1.5"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*"
          className="hidden"
          onChange={handleFileChange}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="p-2 rounded-xl hover:bg-[#f5f6f4] text-slate-500"
          title="Gửi ảnh/video"
        >
          <ImageIcon className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => setShowStickers((s) => !s)}
          className="p-2 rounded-xl hover:bg-[#f5f6f4] text-slate-500"
          title="Sticker"
        >
          <Smile className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={toggleVoiceRecording}
          className={`p-2 rounded-xl ${
            recording ? 'bg-rose-500 text-white animate-pulse' : 'hover:bg-[#f5f6f4] text-slate-500'
          }`}
          title="Tin nhắn thoại"
        >
          {recording ? <Square className="h-4 w-4" /> : <Mic className="h-5 w-5" />}
        </button>
        <input
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            emitTyping(e.target.value.length > 0);
          }}
          placeholder="Nhắn gì đó ngọt ngào..."
          className="flex-1 rounded-xl border border-[#e8eae6] dark:border-[#232926] bg-[#fafaf9] dark:bg-[#0e1110] px-3.5 py-2 text-sm focus:outline-none focus:border-fern-500"
        />
        <Button type="button" variant="soft" size="icon" onClick={sendQuickHeartMsg} title="Gửi trái tim">
          <Heart className="h-4 w-4 fill-rose-500" />
        </Button>
        <Button type="submit" size="icon" disabled={!text.trim()}>
          <Send className="h-4 w-4" />
        </Button>
      </form>
        </div>
      )}

      <Modal open={bgModalOpen} onClose={() => setBgModalOpen(false)} title="Nền hộp thoại tình yêu">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { id: 'default', label: 'Mặc định', preview: 'bg-[#fafaf9]' },
              { id: 'soft-pink', label: 'Hồng ngọt ngào', preview: 'bg-gradient-to-r from-[#fff1f3] to-[#fecdd6]' },
              { id: 'lavender', label: 'Tím Lavender', preview: 'bg-gradient-to-r from-[#f6f4ff] to-[#ddd6fe]' },
              { id: 'starry-night', label: 'Đêm sao', preview: 'bg-gradient-to-r from-[#0f172a] to-[#312e81]' },
            ].map((p) => (
              <button
                key={p.id}
                onClick={() => selectChatPreset(p.id)}
                className="p-2.5 rounded-2xl border border-rose-100 dark:border-[#232926] text-left space-y-1.5 hover:border-rose-400"
              >
                <div className={`h-10 rounded-xl border border-black/5 ${p.preview}`} />
                <p className="text-xs font-medium">{p.label}</p>
              </button>
            ))}
          </div>
          <div className="space-y-1.5 pt-2 border-t border-rose-100 dark:border-[#232926]">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Hoặc chọn ảnh riêng làm nền chat
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={handleChatWallpaperUpload}
              className="block w-full text-xs text-slate-500"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
};
