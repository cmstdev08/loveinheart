import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPinned, Plus, Trash2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { formatViDate } from '@/utils/date';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import type { MemoryPlace } from '@/types/database';

export const LoveMapPage: React.FC = () => {
  const { user, couple } = useAuthStore();
  const { addToast } = useUiStore();
  const queryClient = useQueryClient();

  const mapRef = useRef<L.Map | null>(null);
  const mapElRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MemoryPlace['category']>('date');
  const [visitedAt, setVisitedAt] = useState(new Date().toISOString().slice(0, 10));
  const [lat, setLat] = useState(21.0285);
  const [lng, setLng] = useState(105.8542);
  const [note, setNote] = useState('');

  const { data: places = [] } = useQuery({
    queryKey: ['memory-places', couple?.id],
    enabled: Boolean(couple?.id),
    queryFn: async () => {
      const { data } = await supabase
        .from('memory_places')
        .select('*')
        .eq('couple_id', couple!.id)
        .order('visited_at', { ascending: false });
      return (data as MemoryPlace[]) ?? [];
    },
  });

  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;
    const map = L.map(mapElRef.current, { zoomControl: false, attributionControl: false }).setView([21.0285, 105.8542], 12);
    const mapboxToken = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN as string | undefined;
    if (mapboxToken) {
      L.tileLayer(
        `https://api.mapbox.com/styles/v1/mapbox/streets-v12/tiles/{z}/{x}/{y}?access_token=${mapboxToken}`,
        { attribution: '&copy; Mapbox &copy; OpenStreetMap', tileSize: 512, zoomOffset: -1 }
      ).addTo(map);
    } else {
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);
    }
    layerRef.current = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      setLat(Number(e.latlng.lat.toFixed(6)));
      setLng(Number(e.latlng.lng.toFixed(6)));
      setModalOpen(true);
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layerRef.current;
    const map = mapRef.current;
    if (!group || !map) return;

    group.clearLayers();
    places.forEach((p) => {
      L.circleMarker([p.latitude, p.longitude], {
        radius: 8,
        fillColor: '#e14b66',
        color: '#ffffff',
        weight: 2,
        fillOpacity: 1,
      })
        .bindPopup(`<b>${p.title}</b><br/>${formatViDate(p.visited_at)}`)
        .addTo(group);
    });
  }, [places]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !couple || !title.trim()) return;
    const { error } = await supabase.from('memory_places').insert({
      couple_id: couple.id,
      created_by: user.id,
      title: title.trim(),
      category,
      latitude: lat,
      longitude: lng,
      visited_at: visitedAt,
      note: note.trim(),
    });
    if (error) {
      addToast({ title: 'Lỗi lưu địa điểm', description: error.message, variant: 'error' });
      return;
    }
    setTitle('');
    setNote('');
    setModalOpen(false);
    queryClient.invalidateQueries({ queryKey: ['memory-places', couple.id] });
    addToast({ title: 'Đã ghim địa điểm kỷ niệm!', variant: 'love' });
  };

  const handleDelete = async (id: string) => {
    await supabase.from('memory_places').delete().eq('id', id);
    queryClient.invalidateQueries({ queryKey: ['memory-places', couple?.id] });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Bản đồ kỷ niệm</h1>
          <p className="text-xs text-slate-500">Chạm lên bản đồ hoặc nhấn Thêm để ghim nơi từng đến</p>
        </div>
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Ghim nơi mới
        </Button>
      </div>

      <Card padded={false} className="overflow-hidden">
        <div ref={mapElRef} className="h-72 w-full z-10" />
      </Card>

      <div className="space-y-2.5">
        {places.map((p) => (
          <Card key={p.id} className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center shrink-0">
                <MapPinned className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold">{p.title}</p>
                <p className="text-xs text-slate-500">{formatViDate(p.visited_at)}</p>
                {p.note && <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{p.note}</p>}
              </div>
            </div>
            <button onClick={() => handleDelete(p.id)} className="text-slate-400 hover:text-red-500">
              <Trash2 className="h-4 w-4" />
            </button>
          </Card>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Ghim địa điểm kỷ niệm">
        <form onSubmit={handleCreate} className="space-y-3">
          <Input
            label="Tên địa điểm"
            required
            placeholder="Quán cà phê lần đầu gặp..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600">Loại kỷ niệm</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as MemoryPlace['category'])}
                className="w-full rounded-xl border border-[#e8eae6] dark:border-[#2a312d] bg-[#fafaf9] dark:bg-[#151917] px-3 py-2.5 text-sm"
              >
                <option value="first_met">Lần đầu gặp</option>
                <option value="first_date">Hẹn hò đầu tiên</option>
                <option value="restaurant">Nhà hàng yêu thích</option>
                <option value="travel">Du lịch</option>
                <option value="date">Hẹn hò</option>
                <option value="special">Đặc biệt</option>
              </select>
            </div>
            <Input
              label="Ngày ghé thăm"
              type="date"
              value={visitedAt}
              onChange={(e) => setVisitedAt(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Vĩ độ" type="number" step="any" value={lat} onChange={(e) => setLat(Number(e.target.value))} />
            <Input label="Kinh độ" type="number" step="any" value={lng} onChange={(e) => setLng(Number(e.target.value))} />
          </div>
          <Textarea label="Ghi chú" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          <Button type="submit" className="w-full">
            Lưu địa điểm
          </Button>
        </form>
      </Modal>
    </div>
  );
};
