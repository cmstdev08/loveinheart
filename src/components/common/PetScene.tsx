import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { PetSpecies } from '@/types/database';

interface PetSceneProps {
  species: PetSpecies;
  name: string;
  activeAction: 'idle' | 'feed' | 'bath' | 'play' | 'sleep' | 'heal';
  hasCrown?: boolean;
  hasRibbon?: boolean;
  hasCloudLamp?: boolean;
  onPetTap?: () => void;
}

const SPECIES_COLORS: Record<PetSpecies, { body: string; ear: string; belly: string }> = {
  cat: { body: '#ffd6e0', ear: '#ff9ebb', belly: '#fff5f8' },
  dog: { body: '#fde2b8', ear: '#e6b88a', belly: '#fff8ec' },
  bunny: { body: '#ffffff', ear: '#ffc2d4', belly: '#fff5f8' },
  bear: { body: '#e6ccb2', ear: '#b08968', belly: '#f5ebe0' },
  fox: { body: '#ffb5a7', ear: '#f28482', belly: '#fff1e6' },
};

export const PetScene: React.FC<PetSceneProps> = ({
  species,
  name,
  activeAction,
  hasCrown = false,
  hasRibbon = false,
  hasCloudLamp = false,
  onPetTap,
}) => {
  const palette = SPECIES_COLORS[species];

  return (
    <div className="relative h-64 w-full rounded-3xl overflow-hidden bg-gradient-to-b from-[#fff0f4] via-[#fff7f9] to-[#ffe4ec] dark:from-[#1f1318] dark:via-[#181216] dark:to-[#22151b] border border-rose-100 dark:border-[#2a1d23] flex flex-col items-center justify-center select-none">
      {/* Room Window / Decor */}
      <div className="absolute top-4 left-5 h-12 w-12 rounded-2xl bg-white/60 dark:bg-white/5 border border-rose-100/80 dark:border-white/10 flex items-center justify-center text-lg">
        {activeAction === 'sleep' ? '🌙' : '🌤️'}
      </div>

      {/* Cloud Lamp Decor if owned */}
      {hasCloudLamp && (
        <motion.div
          animate={{ y: [-2, 2, -2] }}
          transition={{ duration: 3, repeat: Infinity }}
          className="absolute top-4 right-5 px-2.5 py-1 rounded-full bg-amber-100/90 dark:bg-amber-500/20 text-amber-600 text-xs font-semibold shadow-sm"
        >
          ☁️✨ Đèn mây
        </motion.div>
      )}

      {/* Action Floating Particles */}
      <AnimatePresence>
        {activeAction === 'bath' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: -18 }}
            exit={{ opacity: 0 }}
            className="absolute top-10 text-2xl pointer-events-none"
          >
            🫧 🫧 🫧
          </motion.div>
        )}
        {activeAction === 'feed' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1.1, y: -12 }}
            exit={{ opacity: 0 }}
            className="absolute top-10 text-2xl pointer-events-none"
          >
            🍓 💖 🍰
          </motion.div>
        )}
        {activeAction === 'play' && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: -16 }}
            exit={{ opacity: 0 }}
            className="absolute top-10 text-2xl pointer-events-none"
          >
            ✨ 🧶 ✨
          </motion.div>
        )}
        {activeAction === 'sleep' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: [0.4, 1, 0.4], y: [-4, -18] }}
            transition={{ duration: 1.8, repeat: Infinity }}
            className="absolute top-10 right-1/3 text-lg font-bold text-indigo-400 pointer-events-none"
          >
            Zzz...
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cute Vector Pet Character */}
      <motion.button
        type="button"
        onClick={onPetTap}
        animate={
          activeAction === 'play'
            ? { y: [0, -14, 0], rotate: [-3, 3, -3, 0] }
            : activeAction === 'sleep'
            ? { scale: [1, 1.03, 1] }
            : { y: [0, -5, 0] }
        }
        transition={{
          duration: activeAction === 'play' ? 0.6 : 2.6,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="relative z-10 focus:outline-none cursor-pointer"
        title={`Chạm để nựng ${name}`}
      >
        <svg width="146" height="140" viewBox="0 0 146 140" fill="none">
          {/* Crown accessory */}
          {hasCrown && (
            <path
              d="M52 24L59 10L73 19L87 10L94 24H52Z"
              fill="#fbbf24"
              stroke="#f59e0b"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          )}

          {/* Ears */}
          {species === 'bunny' ? (
            <>
              <ellipse cx="52" cy="30" rx="10" ry="24" fill={palette.body} stroke="#f9a8d4" strokeWidth="2" />
              <ellipse cx="52" cy="30" rx="5" ry="15" fill={palette.ear} />
              <ellipse cx="94" cy="30" rx="10" ry="24" fill={palette.body} stroke="#f9a8d4" strokeWidth="2" />
              <ellipse cx="94" cy="30" rx="5" ry="15" fill={palette.ear} />
            </>
          ) : (
            <>
              <circle cx="44" cy="38" r="16" fill={palette.ear} />
              <circle cx="102" cy="38" r="16" fill={palette.ear} />
            </>
          )}

          {/* Body */}
          <ellipse cx="73" cy="96" rx="38" ry="32" fill={palette.body} />
          <ellipse cx="73" cy="100" rx="22" ry="20" fill={palette.belly} />

          {/* Head */}
          <ellipse cx="73" cy="64" rx="40" ry="34" fill={palette.body} />

          {/* Blush cheeks */}
          <ellipse cx="47" cy="70" rx="6" ry="3.5" fill="#fb718d" fillOpacity="0.45" />
          <ellipse cx="99" cy="70" rx="6" ry="3.5" fill="#fb718d" fillOpacity="0.45" />

          {/* Eyes */}
          {activeAction === 'sleep' ? (
            <>
              <path d="M52 62Q57 66 62 62" stroke="#334155" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M84 62Q89 66 94 62" stroke="#334155" strokeWidth="2.5" strokeLinecap="round" />
            </>
          ) : (
            <>
              <circle cx="57" cy="60" r="4.5" fill="#1e293b" />
              <circle cx="55.5" cy="58.5" r="1.5" fill="#ffffff" />
              <circle cx="89" cy="60" r="4.5" fill="#1e293b" />
              <circle cx="87.5" cy="58.5" r="1.5" fill="#ffffff" />
            </>
          )}

          {/* Nose & Smile */}
          <ellipse cx="73" cy="67" rx="3.5" ry="2.5" fill="#f43f67" />
          <path d="M67 72Q73 77 79 72" stroke="#334155" strokeWidth="2.2" strokeLinecap="round" />

          {/* Ribbon accessory */}
          {hasRibbon && (
            <g transform="translate(73, 88)">
              <path d="M0 0L-11 -6V6L0 0Z" fill="#f43f67" />
              <path d="M0 0L11 -6V6L0 0Z" fill="#f43f67" />
              <circle cx="0" cy="0" r="3" fill="#ffe4e8" />
            </g>
          )}
        </svg>
      </motion.button>

      {/* Floor Shadow */}
      <div className="h-3 w-28 rounded-full bg-rose-300/30 dark:bg-black/30 -mt-2" />
    </div>
  );
};
