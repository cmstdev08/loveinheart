import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Dices, Gamepad2, Play, RotateCw } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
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
        state: { round: 0 },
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
  };

  const handleSpinWheel = () => {
    const slices = (activeGame?.config?.slices as string[]) || [
      'Nấu ăn cùng nhau',
      'Ôm nhau 30 giây',
      'Xem phim lãng mạn',
    ];
    const picked = slices[Math.floor(Math.random() * slices.length)];
    setSpinResult(picked);
    addToast({ title: `Kết quả: ${picked}`, variant: 'love' });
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
    addToast({ title: 'Đã gửi câu trả lời trong game!', variant: 'success' });
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Mini Game cặp đôi</h1>
        <p className="text-xs text-slate-500">Chơi cùng nhau và đồng bộ kết quả theo thời gian thực</p>
      </div>

      {activeGame && activeSession && (
        <Card className="space-y-4 border-fern-500/40">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base flex items-center gap-2">
              <Gamepad2 className="h-5 w-5 text-fern-600" />
              {activeGame.title}
            </h2>
            <Button size="sm" variant="ghost" onClick={() => setActiveSession(null)}>
              Đóng
            </Button>
          </div>

          {activeGame.game_type === 'spin_wheel' ? (
            <div className="text-center space-y-4 py-4">
              <div className="mx-auto h-24 w-24 rounded-full bg-[#ebf0ec] text-fern-600 flex items-center justify-center">
                <Dices className="h-10 w-10" />
              </div>
              {spinResult && (
                <p className="text-base font-bold text-rose-500">{spinResult}</p>
              )}
              <Button onClick={handleSpinWheel}>
                <RotateCw className="h-4 w-4" />
                Quay ngay
              </Button>
            </div>
          ) : (
            <form onSubmit={submitRoundAnswer} className="space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {((activeGame.config?.rounds as string[])?.[0]) ||
                  ((activeGame.config?.truths as string[])?.[0]) ||
                  activeGame.description}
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
