import React from 'react';
import { motion } from 'framer-motion';
import { Heart, Sparkles } from 'lucide-react';

interface RomanticLoaderProps {
  label?: string;
  fullScreen?: boolean;
}

export const RomanticLoader: React.FC<RomanticLoaderProps> = ({
  label = 'Đang đồng bộ không gian tình yêu...',
  fullScreen = false,
}) => {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-4 ${
        fullScreen ? 'min-h-screen bg-[#fff8fa] dark:bg-[#0e1110] p-6' : 'py-16'
      }`}
    >
      <div className="relative flex items-center justify-center h-24 w-24">
        {/* Expanding rose ripple rings */}
        <motion.span
          animate={{ scale: [0.85, 1.55], opacity: [0.55, 0] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
          className="absolute inset-2 rounded-full bg-rose-400/35 dark:bg-rose-500/25"
        />
        <motion.span
          animate={{ scale: [0.85, 1.8], opacity: [0.4, 0] }}
          transition={{ duration: 1.8, repeat: Infinity, delay: 0.45, ease: 'easeOut' }}
          className="absolute inset-2 rounded-full bg-pink-300/35 dark:bg-pink-500/20"
        />

        {/* Floating sparkle */}
        <motion.div
          animate={{ y: [-3, 3, -3], opacity: [0.6, 1, 0.6] }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-0.5 right-1 text-rose-400"
        >
          <Sparkles className="h-4 w-4" />
        </motion.div>

        {/* Beating gradient heart */}
        <motion.div
          animate={{ scale: [1, 1.15, 0.98, 1.12, 1] }}
          transition={{ duration: 1.35, repeat: Infinity, ease: 'easeInOut' }}
          className="relative z-10 h-14 w-14 rounded-2xl bg-gradient-to-br from-rose-500 to-pink-400 shadow-glow flex items-center justify-center"
        >
          <Heart className="h-7 w-7 text-white fill-white" />
        </motion.div>
      </div>

      <div className="text-center space-y-1">
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Love In Heart</p>
        <p className="text-xs text-rose-500/90 dark:text-rose-300/90">{label}</p>
      </div>
    </div>
  );
};
