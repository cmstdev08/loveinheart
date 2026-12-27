import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Dices, Flame, Gamepad2, Play, RotateCw, Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { playCuteSound } from '@/utils/sound';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import type { GameCatalogItem, GameSession } from '@/types/database';

export const GamesPage: React.FC = () => {
  const { user, couple } = useAuthStore();
  const { addToast } = useUiStore();
  const queryClient = useQueryClient();

  const [activeSession, setActiveSession] = useState<GameSession | null>(null);
  const [activeGame, setActiveGame] = useState<GameCatalogItem | null>(null);
  const [spinResult, setSpinResult] = useState<string | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [wheelAngle, setWheelAngle] = useState(0);
  const [truthDareCard, setTruthDareCard] = useState<{ kind: 'Truth' | 'Dare'; text: string } | null>(null);
  const [bingoChecked, setBingoChecked] = useState<number[]>([]);
  const [answerInput, setAnswerInput] = useState('');

  const coupleId = couple?.id;

  const { data: games = [] } = useQuery({
    queryKey: ['games'],
    queryFn: async () => {
      const { data } = await supabase.from('games').select('*').eq('is_active', true);
      return (data as GameCatalogItem[]) ?? [];
    },
  });

  const startGame = async (g: GameCatalogItem) => {
    if (!user || !coupleId) return;
    const { data, error } = await supabase
      .from('game_sessions')
      .insert({
        couple_id: coupleId,
        game_id: g.id,
        started_by: user.id,
        state: { round: 0, bingo: [] },
      })
      .select()
      .single();
    if (error) {
      addToast({ title: 'Lỗi', description: error.message, variant: 'error' });
      return;
    }
    setActiveGame(g);
    setActiveSession(data as GameSession);
    setSpinResult(null);
    setTruthDareCard(null);
    setBingoChecked([]);
  };

  const handleSpinWheel = () => {
    if (spinning) return;
    const slices = (activeGame?.config?.slices as string[]) || [
      'Nấu ăn cùng nhau',
      'Ôm nhau 30 giây',
      'Xem phim lãng mạn',
    ];
    setSpinning(true);
    playCuteSound('sparkle');
    setWheelAngle((prev) => prev + 720 + Math.floor(Math.random() * 360));
    setTimeout(() => {
      const picked = slices[Math.floor(Math.random() * slices.length)];
      setSpinResult(picked);
      setSpinning(false);
      playCuteSound('heart');
      addToast({ title: `Kết quả: ${picked}`, variant: 'love' });
    }, 900);
  };

  const drawTruthOrDare = (kind: 'truths' | 'dares') => {
    const list = (activeGame?.config?.[kind] as string[]) || [];
    const picked = list[Math.floor(Math.random() * list.length)] || 'Nói một điều bạn thích nhất ở đối phương!';
    playCuteSound('pop');
    setTruthDareCard({ kind: kind === 'truths' ? 'Truth' : 'Dare', text: picked });
  };

  const toggleBingoCell = async (idx: number) => {
    const next = bingoChecked.includes(idx)
      ? bingoChecked.filter((i) => i !== idx)
      : [...bingoChecked, idx];
    setBingoChecked(next);
    playCuteSound(next.includes(idx) ? 'heart' : 'pop');
    if (activeSession) {
      await supabase
        .from('game_sessions')
        .update({ state: { bingo: next }, score: next.length * 10 })
        .eq('id', activeSession.id);
    }
  };

  const submitRoundAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession || !user || !coupleId || !answerInput.trim()) return;
    await supabase.from('game_answers').insert({
      session_id: activeSession.id,
      couple_id: coupleId,
      user_id: user.id,
      round_index: 0,
      answer: { text: answerInput.trim() },
    });
    setAnswerInput('');
    queryClient.invalidateQueries({ queryKey: ['game-sessions', coupleId] });
    playCuteSound('heart');
    addToast({ title: 'Đã gửi câu trả lời trong game!', variant: 'success' });
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Mini Game cặp đôi</h1>
        <p className="text-xs text-slate-500">Chơi cùng nhau và đồng bộ kết quả theo thời gian thực</p>
      </div>

      {activeGame && activeSession && (
        <Card className="space-y-4 border-rose-200 dark:border-rose-500/30">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base flex items-center gap-2">
              <Gamepad2 className="h-5 w-5 text-rose-500" />
              {activeGame.title}
            </h2>
            <Button size="sm" variant="ghost" onClick={() => setActiveSession(null)}>
              Đóng
            </Button>
          </div>

          {activeGame.game_type === 'spin_wheel' ? (
            <div className="text-center space-y-4 py-4">
              <motion.div
                animate={{ rotate: wheelAngle }}
                transition={{ duration: 0.9, ease: 'easeOut' }}
                className="mx-auto h-28 w-28 rounded-full bg-gradient-to-br from-rose-500 to-lavender-400 text-white shadow-glow flex items-center justify-center"
              >
                <Dices className="h-11 w-11" />
              </motion.div>
              {spinResult && <p className="text-base font-bold text-rose-500">🎉 {spinResult}</p>}
              <Button onClick={handleSpinWheel} loading={spinning}>
                <RotateCw className="h-4 w-4" />
                Quay ngay
              </Button>
            </div>
          ) : activeGame.game_type === 'truth_or_dare' ? (
            <div className="space-y-4 text-center">
              <div className="flex justify-center gap-3">
                <Button variant="secondary" onClick={() => drawTruthOrDare('truths')}>
                  <Sparkles className="h-4 w-4 text-sky-500" />
                  Thật lòng (Truth)
                </Button>
                <Button onClick={() => drawTruthOrDare('dares')}>
                  <Flame className="h-4 w-4" />
                  Thử thách (Dare)
                </Button>
              </div>
              {truthDareCard && (
                <div className="rounded-2xl bg-rose-50 dark:bg-rose-500/15 p-4 text-sm font-medium text-rose-700 dark:text-rose-200">
                  <span className="text-[10px] uppercase tracking-wider block mb-1 opacity-75">
                    {truthDareCard.kind}
                  </span>
                  {truthDareCard.text}
                </div>
              )}
            </div>
          ) : activeGame.game_type === 'couple_bingo' ? (
            <div className="grid grid-cols-3 gap-2">
              {((activeGame.config?.cells as string[]) || []).map((cell, idx) => {
                const checked = bingoChecked.includes(idx);
                return (
                  <button
                    key={cell}
                    onClick={() => toggleBingoCell(idx)}
                    className={`p-3 rounded-2xl border text-xs font-medium text-center flex flex-col items-center justify-center gap-1.5 min-h-20 transition-all ${
                      checked
                        ? 'bg-rose-500 text-white border-rose-500 shadow-sm'
                        : 'bg-[#fafaf9] dark:bg-[#151917] border-rose-100 dark:border-[#232926]'
                    }`}
                  >
                    {checked && <Check className="h-4 w-4" />}
                    <span>{cell}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <form onSubmit={submitRoundAnswer} className="space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {((activeGame.config?.rounds as string[])?.[0]) || activeGame.description}
              </p>
              <div className="flex gap-2">
                <Input
                  placeholder="Nhập câu trả lời của bạn..."
                  value={answerInput}
                  onChange={(e) => setAnswerInput(e.target.value)}
                  className="flex-1"
                />
                <Button type="submit">Gửi</Button>
              </div>
            </form>
          )}
        </Card>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {games.map((g) => (
          <Card key={g.id} className="flex flex-col justify-between gap-3">
            <div>
              <h3 className="font-semibold text-sm">{g.title}</h3>
              <p className="text-xs text-slate-500 mt-1">{g.description}</p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => startGame(g)} className="w-full">
              <Play className="h-3.5 w-3.5" />
              Bắt đầu chơi
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
};
