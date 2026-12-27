import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { HelpCircle, Lock, Send } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Textarea } from '@/components/ui/Input';
import type { QuestionAnswer, QuestionItem, QuestionSession } from '@/types/database';

export const QuestionsPage: React.FC = () => {
  const { user, partner, couple } = useAuthStore();
  const { addToast } = useUiStore();
  const queryClient = useQueryClient();

  const [category, setCategory] = useState<string>('all');
  const [answerText, setAnswerText] = useState<Record<string, string>>({});

  const coupleId = couple?.id;

  const { data: questions = [] } = useQuery({
    queryKey: ['questions'],
    queryFn: async () => {
      const { data } = await supabase.from('questions').select('*').eq('is_active', true);
      return (data as QuestionItem[]) ?? [];
    },
  });

  const { data: sessions = [] } = useQuery({
    queryKey: ['question-sessions', coupleId],
    enabled: Boolean(coupleId),
    queryFn: async () => {
      const { data } = await supabase
        .from('question_sessions')
        .select('*, question:questions(*), answers:question_answers(*)')
        .eq('couple_id', coupleId!)
        .order('session_date', { ascending: false });
      return (data as QuestionSession[]) ?? [];
    },
  });

  const startQuestion = async (q: QuestionItem) => {
    if (!coupleId) return;
    const today = new Date().toISOString().slice(0, 10);
    await supabase.from('question_sessions').upsert(
      { couple_id: coupleId, question_id: q.id, session_date: today },
      { onConflict: 'couple_id,question_id,session_date' }
    );
    queryClient.invalidateQueries({ queryKey: ['question-sessions', coupleId] });
  };

  const submitAnswer = async (session: QuestionSession) => {
    const val = (answerText[session.id] || '').trim();
    if (!val || !user || !coupleId) return;

    await supabase.from('question_answers').upsert(
      {
        session_id: session.id,
        couple_id: coupleId,
        user_id: user.id,
        answer: val,
      },
      { onConflict: 'session_id,user_id' }
    );

    if ((session.answers?.length ?? 0) >= 1) {
      await supabase
        .from('question_sessions')
        .update({ status: 'completed' })
        .eq('id', session.id);
    }

    setAnswerText((prev) => ({ ...prev, [session.id]: '' }));
    queryClient.invalidateQueries({ queryKey: ['question-sessions', coupleId] });
    addToast({ title: 'Đã lưu câu trả lời của bạn!', variant: 'love' });
  };

  const filteredQuestions =
    category === 'all' ? questions : questions.filter((q) => q.category === category);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Câu hỏi cho cặp đôi</h1>
        <p className="text-xs text-slate-500">
          Cả hai cùng trả lời để mở khóa góc nhìn của đối phương
        </p>
      </div>

      {/* Active Sessions */}
      {sessions.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold">Đang trả lời gần đây</h2>
          {sessions.slice(0, 5).map((s) => {
            const myAns = s.answers?.find((a: QuestionAnswer) => a.user_id === user?.id);
            const partnerAns = s.answers?.find((a: QuestionAnswer) => a.user_id === partner?.id);
            const bothAnswered = Boolean(myAns && partnerAns);

            return (
              <Card key={s.id} className="space-y-3">
                <div className="flex items-start gap-2.5">
                  <HelpCircle className="h-5 w-5 text-fern-600 shrink-0 mt-0.5" />
                  <p className="text-sm font-semibold">{s.question?.prompt}</p>
                </div>

                {myAns ? (
                  <div className="rounded-xl bg-[#f3f7f4] dark:bg-fern-600/15 p-3 text-xs">
                    <p className="font-semibold text-fern-700 dark:text-fern-200">Bạn:</p>
                    <p className="mt-0.5">{myAns.answer}</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Textarea
                      rows={2}
                      placeholder="Nhập câu trả lời của bạn..."
                      value={answerText[s.id] || ''}
                      onChange={(e) =>
                        setAnswerText((prev) => ({ ...prev, [s.id]: e.target.value }))
                      }
                    />
                    <Button size="sm" onClick={() => submitAnswer(s)}>
                      <Send className="h-3.5 w-3.5" />
                      Gửi câu trả lời
                    </Button>
                  </div>
                )}

                {bothAnswered ? (
                  <div className="rounded-xl bg-rose-50 dark:bg-rose-500/15 p-3 text-xs">
                    <p className="font-semibold text-rose-600">{partner?.display_name}:</p>
                    <p className="mt-0.5">{partnerAns?.answer}</p>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Lock className="h-3 w-3" />
                    Câu trả lời của {partner?.display_name || 'người ấy'} sẽ hiện khi cả hai cùng
                    trả lời
                  </p>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Question Catalog */}
      <div className="space-y-3">
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: 'Tất cả' },
            { id: 'getting_to_know', label: 'Tìm hiểu' },
            { id: 'memories', label: 'Kỷ niệm' },
            { id: 'love', label: 'Tình yêu' },
            { id: 'future', label: 'Tương lai' },
            { id: 'deep', label: 'Sâu sắc' },
            { id: 'challenge', label: 'Thử thách' },
          ].map((c) => (
            <button
              key={c.id}
              onClick={() => setCategory(c.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium shrink-0 border ${
                category === c.id
                  ? 'bg-fern-600 text-white border-fern-600'
                  : 'bg-white dark:bg-[#151917] border-[#e8eae6] dark:border-[#232926]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          {filteredQuestions.map((q) => (
            <Card key={q.id} className="flex items-center justify-between gap-3">
              <p className="text-xs sm:text-sm font-medium">{q.prompt}</p>
              <Button size="sm" variant="secondary" onClick={() => startQuestion(q)}>
                Trả lời
              </Button>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
};
