import React, { useMemo } from 'react';
import { motion } from 'framer-motion';

interface RomanticParticlesProps {
  enabled: boolean;
}

export const RomanticParticles: React.FC<RomanticParticlesProps> = ({ enabled }) => {
  const particles = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        id: i,
        left: `${(i * 8.5 + 4) % 96}%`,
        delay: (i * 0.7) % 5,
        duration: 7 + (i % 4) * 1.8,
        symbol: i % 3 === 0 ? '🌸' : i % 3 === 1 ? '💗' : '✨',
        size: i % 2 === 0 ? 'text-sm' : 'text-xs',
      })),
    []
  );

  if (!enabled) return null;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden select-none">
      {particles.map((p) => (
        <motion.span
          key={p.id}
          initial={{ y: '-8vh', opacity: 0 }}
          animate={{
            y: '105vh',
            opacity: [0, 0.75, 0.75, 0],
            x: [0, 18, -14, 10],
            rotate: [0, 25, -20, 15],
          }}
          transition={{
            duration: p.duration,
            delay: p.delay,
            repeat: Infinity,
            ease: 'linear',
          }}
          style={{ left: p.left }}
          className={`absolute top-0 ${p.size}`}
        >
          {p.symbol}
        </motion.span>
      ))}
    </div>
  );
};
