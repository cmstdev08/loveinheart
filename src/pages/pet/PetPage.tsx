import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bath, CheckCircle2, Coins, Gamepad2, HeartPulse, Moon, ShoppingBag, Sparkles, Utensils } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { triggerHaptic } from '@/utils/haptics';
import { playCuteSound } from '@/utils/sound';
import { PetScene } from '@/components/common/PetScene';
import { RomanticLoader } from '@/components/common/RomanticLoader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import type { Pet, PetItem, PetSpecies } from '@/types/database';

const SPECIES_META: { id: PetSpecies; emoji: string; label: string }[] = [
  { id: 'cat', emoji: '🐱', label: 'Mèo con' },
  { id: 'dog', emoji: '🐶', label: 'Cún con' },
  { id: 'bunny', emoji: '🐰', label: 'Thỏ trắng' },
  { id: 'bear', emoji: '🐻', label: 'Gấu bông' },
  { id: 'fox', emoji: '🦊', label: 'Cáo nhỏ' },
];

export const PetPage: React.FC = () => {
  const { user, couple } = useAuthStore();
  const { addToast } = useUiStore();
  const queryClient = useQueryClient();

  const [petName, setPetName] = useState('Mochi');
  const [species, setSpecies] = useState<PetSpecies>('cat');
  const [tab, setTab] = useState<'care' | 'shop'>('care');
  const [busy, setBusy] = useState(false);
  const [activeAction, setActiveAction] = useState<'idle' | 'feed' | 'bath' | 'play' | 'sleep' | 'heal'>('idle');

  const coupleId = couple?.id;

  const { data: pet, isLoading } = useQuery({
    queryKey: ['pet', coupleId],
    enabled: Boolean(coupleId),
    queryFn: async () => {
      const { data } = await supabase
        .from('pets')
        .select('*')
        .eq('couple_id', coupleId!)
        .maybeSingle();
      return (data as Pet | null) ?? null;
    },
  });

  const { data: shopItems = [] } = useQuery({
    queryKey: ['pet-items'],
    queryFn: async () => {
      const { data } = await supabase.from('pet_items').select('*').eq('is_active', true);
      return (data as PetItem[]) ?? [];
    },
  });

  const { data: inventory = [] } = useQuery({
    queryKey: ['pet-inventory', pet?.id],
    enabled: Boolean(pet?.id),
    queryFn: async () => {
      const { data } = await supabase
        .from('pet_inventory')
        .select('*, item:pet_items(*)')
        .eq('pet_id', pet!.id);
      return (data as { item?: PetItem }[]) ?? [];
    },
  });

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const { data: todayActivities = [] } = useQuery({
    queryKey: ['pet-today-activities', pet?.id],
    enabled: Boolean(pet?.id),
    queryFn: async () => {
      const { data } = await supabase
        .from('pet_activities')
        .select('action_type')
        .eq('pet_id', pet!.id)
        .gte('created_at', todayStart.toISOString());
      return (data as { action_type: string }[]) ?? [];
    },
  });

  const adoptPet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coupleId || !petName.trim()) return;
    setBusy(true);
    try {
      const { error } = await supabase.from('pets').insert({
        couple_id: coupleId,
        name: petName.trim(),
        species,
      });
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ['pet', coupleId] });
      queryClient.invalidateQueries({ queryKey: ['pet-today-activities', pet?.id] });
      addToast({ title: `Chào mừng ${petName.trim()} về nhà!`, variant: 'love' });
    } catch (err) {
      addToast({ title: 'Lỗi', description: (err as Error).message, variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const performAction = async (
    actionType: 'feed' | 'bath' | 'play' | 'sleep' | 'heal',
    deltas: Partial<Pick<Pet, 'hunger' | 'happiness' | 'energy' | 'cleanliness' | 'health'>>
  ) => {
    if (!pet || !user || !coupleId || busy) return;
    setBusy(true);
    setActiveAction(actionType);
    triggerHaptic('medium');
    playCuteSound(actionType === 'bath' ? 'bath' : actionType === 'play' ? 'sparkle' : 'heart');
    setTimeout(() => setActiveAction('idle'), 2400);
    try {
      const clamp = (v: number) => Math.max(0, Math.min(100, v));
      const newXp = pet.experience + 15;
      const newLevel = Math.floor(newXp / 100) + 1;

      await supabase
        .from('pets')
        .update({
          hunger: clamp(pet.hunger + (deltas.hunger ?? 0)),
          happiness: clamp(pet.happiness + (deltas.happiness ?? 0)),
          energy: clamp(pet.energy + (deltas.energy ?? 0)),
          cleanliness: clamp(pet.cleanliness + (deltas.cleanliness ?? 0)),
          health: clamp(pet.health + (deltas.health ?? 0)),
          experience: newXp,
          level: newLevel,
          coins: pet.coins + 10,
          last_cared_at: new Date().toISOString(),
        })
        .eq('id', pet.id);

      await supabase.from('pet_activities').insert({
        couple_id: coupleId,
        pet_id: pet.id,
        user_id: user.id,
        action_type: actionType,
        xp_gained: 15,
      });

      queryClient.invalidateQueries({ queryKey: ['pet', coupleId] });
      queryClient.invalidateQueries({ queryKey: ['pet-today-activities', pet?.id] });
    } finally {
      setBusy(false);
    }
  };

  const buyAndUseItem = async (item: PetItem) => {
    if (!pet || !coupleId || !user) return;
    if (pet.coins < item.price) {
      addToast({ title: 'Không đủ xu!', description: 'Hãy chăm sóc thú cưng để kiếm thêm xu.', variant: 'error' });
      return;
    }
    const clamp = (v: number) => Math.max(0, Math.min(100, v));
    await supabase
      .from('pets')
      .update({
        coins: pet.coins - item.price,
        hunger: clamp(pet.hunger + item.hunger_boost),
        happiness: clamp(pet.happiness + item.happiness_boost),
        energy: clamp(pet.energy + item.energy_boost),
        cleanliness: clamp(pet.cleanliness + item.cleanliness_boost),
        health: clamp(pet.health + item.health_boost),
      })
      .eq('id', pet.id);

    await supabase.from('pet_inventory').upsert(
      { couple_id: coupleId, pet_id: pet.id, item_id: item.id, quantity: 1 },
      { onConflict: 'pet_id,item_id' }
    );

    queryClient.invalidateQueries({ queryKey: ['pet', coupleId] });
    addToast({ title: `Đã dùng ${item.name} cho ${pet.name}!`, variant: 'love' });
  };

  if (isLoading) return <RomanticLoader label="Đang gọi bé thú cưng ra..." />;

  if (!pet) {
    return (
      <Card className="max-w-md mx-auto space-y-5">
        <div className="text-center space-y-1">
          <h1 className="text-xl font-bold">Nhận nuôi thú cưng chung</h1>
          <p className="text-xs text-slate-500">Hai bạn sẽ cùng chăm sóc bé thú cưng này mỗi ngày</p>
        </div>
        <form onSubmit={adoptPet} className="space-y-4">
          <div className="grid grid-cols-5 gap-2">
            {SPECIES_META.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSpecies(s.id)}
                className={`p-2.5 rounded-xl border flex flex-col items-center gap-1 ${
                  species === s.id
                    ? 'border-fern-600 bg-[#ebf0ec] dark:bg-fern-600/20'
                    : 'border-[#e8eae6] dark:border-[#232926]'
                }`}
              >
                <span className="text-2xl">{s.emoji}</span>
                <span className="text-[10px] font-medium">{s.label}</span>
              </button>
            ))}
          </div>
          <Input
            label="Đặt tên cho bé"
            required
            value={petName}
            onChange={(e) => setPetName(e.target.value)}
          />
          <Button type="submit" loading={busy} className="w-full">
            Nhận nuôi ngay
          </Button>
        </form>
      </Card>
    );
  }

  const ownedNames = inventory.map((i) => i.item?.name || '');
  const hasCrown = ownedNames.some((n) => n.includes('Vương miện'));
  const hasRibbon = ownedNames.some((n) => n.includes('Nơ'));
  const hasCloudLamp = ownedNames.some((n) => n.includes('Đèn ngủ'));

  const stats = [
    { label: 'No bụng', value: pet.hunger, color: 'bg-amber-500' },
    { label: 'Vui vẻ', value: pet.happiness, color: 'bg-rose-500' },
    { label: 'Năng lượng', value: pet.energy, color: 'bg-sky-500' },
    { label: 'Sạch sẽ', value: pet.cleanliness, color: 'bg-teal-500' },
    { label: 'Sức khỏe', value: pet.health, color: 'bg-fern-600' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">{pet.name}</h1>
          <p className="text-xs text-slate-500">
            Cấp {pet.level} • {pet.experience} XP
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-bold">
          <Coins className="h-4 w-4" />
          {pet.coins} xu
        </div>
      </div>

      <Card className="space-y-4 p-4">
        <PetScene
          species={pet.species}
          name={pet.name}
          activeAction={activeAction}
          hasCrown={hasCrown}
          hasRibbon={hasRibbon}
          hasCloudLamp={hasCloudLamp}
          onPetTap={() => {
            triggerHaptic('light');
            playCuteSound('heart');
            addToast({ title: `${pet.name} rất thích được bạn vuốt ve! 💕`, variant: 'love' });
          }}
        />

        <div className="grid grid-cols-5 gap-2 text-left">
          {stats.map((st) => (
            <div key={st.label} className="space-y-1">
              <div className="flex justify-between text-[10px] text-slate-500">
                <span className="truncate">{st.label}</span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div className={`h-full ${st.color}`} style={{ width: `${st.value}%` }} />
              </div>
              <p className="text-[10px] font-semibold text-center">{st.value}%</p>
            </div>
          ))}
        </div>
      </Card>

      <div className="flex gap-2">
        <Button
          size="sm"
          variant={tab === 'care' ? 'primary' : 'secondary'}
          onClick={() => setTab('care')}
        >
          Chăm sóc
        </Button>
        <Button
          size="sm"
          variant={tab === 'shop' ? 'primary' : 'secondary'}
          onClick={() => setTab('shop')}
        >
          <ShoppingBag className="h-4 w-4" />
          Cửa hàng ({shopItems.length})
        </Button>
      </div>

      {tab === 'care' ? (
        <div className="grid grid-cols-5 gap-2">
          <Button
            variant="secondary"
            className="flex-col h-auto py-3"
            onClick={() => performAction('feed', { hunger: 20, happiness: 5 })}
          >
            <Utensils className="h-5 w-5 text-amber-600" />
            <span className="text-[11px]">Cho ăn</span>
          </Button>
          <Button
            variant="secondary"
            className="flex-col h-auto py-3"
            onClick={() => performAction('bath', { cleanliness: 25, happiness: 5 })}
          >
            <Bath className="h-5 w-5 text-sky-600" />
            <span className="text-[11px]">Tắm</span>
          </Button>
          <Button
            variant="secondary"
            className="flex-col h-auto py-3"
            onClick={() => performAction('play', { happiness: 22, energy: -10 })}
          >
            <Gamepad2 className="h-5 w-5 text-rose-500" />
            <span className="text-[11px]">Chơi</span>
          </Button>
          <Button
            variant="secondary"
            className="flex-col h-auto py-3"
            onClick={() => performAction('sleep', { energy: 30 })}
          >
            <Moon className="h-5 w-5 text-indigo-500" />
            <span className="text-[11px]">Ngủ</span>
          </Button>
          <Button
            variant="secondary"
            className="flex-col h-auto py-3"
            onClick={() => performAction('heal', { health: 25 })}
          >
            <HeartPulse className="h-5 w-5 text-fern-600" />
            <span className="text-[11px]">Khám</span>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {shopItems.map((item) => (
            <Card key={item.id} className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">{item.name}</p>
                <p className="text-[11px] text-slate-500">
                  {item.category} • Giá {item.price} xu
                </p>
              </div>
              <Button size="sm" onClick={() => buyAndUseItem(item)}>
                Mua
              </Button>
            </Card>
          ))}
        </div>
      )}

      {/* Daily Pet Quests */}
      <Card className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold flex items-center gap-1.5 text-rose-500">
            <Sparkles className="h-4 w-4" />
            Nhiệm vụ chăm sóc hôm nay
          </h3>
          <span className="text-[11px] text-slate-400">
            {[
              todayActivities.some((a) => a.action_type === 'feed'),
              todayActivities.some((a) => a.action_type === 'bath'),
              todayActivities.some((a) => a.action_type === 'play'),
            ].filter(Boolean).length}
            /3 hoàn thành
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2 text-xs">
          {[
            { key: 'feed', label: 'Cho bé ăn' },
            { key: 'bath', label: 'Tắm cho bé' },
            { key: 'play', label: 'Chơi cùng bé' },
          ].map((q) => {
            const done = todayActivities.some((a) => a.action_type === q.key);
            return (
              <div
                key={q.key}
                className={`p-2 rounded-xl border flex items-center gap-1.5 ${
                  done
                    ? 'bg-rose-50 border-rose-200 text-rose-600 dark:bg-rose-500/15 dark:border-rose-500/30'
                    : 'bg-[#fafaf9] border-rose-100 text-slate-500 dark:bg-[#151917] dark:border-[#232926]'
                }`}
              >
                <CheckCircle2 className={`h-3.5 w-3.5 shrink-0 ${done ? 'text-rose-500' : 'text-slate-300'}`} />
                <span className="truncate text-[11px] font-medium">{q.label}</span>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
};
