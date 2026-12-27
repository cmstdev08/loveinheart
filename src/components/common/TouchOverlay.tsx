import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Heart, Sparkles } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';

const TOUCH_LABELS: Record<string, { emoji: string; text: string }> = {
  heart: { emoji: '❤️', text: 'đã gửi cho bạn một trái tim' },
  kiss: { emoji: '😘', text: 'đã gửi cho bạn một nụ hôn' },
  hug: { emoji: '🫂', text: 'đang ôm bạn thật chặt' },
  miss_you: { emoji: '🥺', text: 'đang rất nhớ bạn' },
  buzz: { emoji: '💓', text: 'đã chạm nhẹ để gọi bạn' },
  sparkle: { emoji: '✨', text: 'đã gửi phép màu lấp lánh' },
  quick_note: { emoji: '💌', text: 'đã gửi lời nhắn nhanh' },
};

export const TouchOverlay: React.FC = () => {
  const { activeTouchEffect, clearTouchEffect } = useUiStore();
  const meta = activeTouchEffect ? TOUCH_LABELS[activeTouchEffect.type] ?? TOUCH_LABELS.heart : null;

  return (
    <AnimatePresence>
      {activeTouchEffect && meta && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={clearTouchEffect}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-rose-500/20 backdrop-blur-md p-6"
        >
          <motion.div
            initial={{ scale: 0.6, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            className="glass-card rounded-4xl p-8 max-w-sm w-full text-center shadow-glow space-y-3"
          >
            <motion.div
              animate={{ scale: [1, 1.25, 1] }}
              transition={{ repeat: Infinity, duration: 1.1 }}
              className="text-6xl"
            >
              {meta.emoji}
            </motion.div>
            <div className="flex items-center justify-center gap-1.5 text-rose-500 text-xs font-medium uppercase tracking-wider">
              <Heart className="h-3.5 w-3.5 fill-rose-500" />
              <span>Love Touch</span>
              <Sparkles className="h-3.5 w-3.5" />
            </div>
            <p className="text-base font-semibold text-slate-900 dark:text-white">
              {activeTouchEffect.senderName} {meta.text}
            </p>
            {activeTouchEffect.message && (
              <p className="text-sm text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/10 rounded-2xl px-4 py-2">
                "{activeTouchEffect.message}"
              </p>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
