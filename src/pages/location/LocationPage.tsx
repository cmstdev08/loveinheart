import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Battery,
  BatteryCharging,
  Clock,
  Layers,
  MapPin,
  Navigation,
  PauseCircle,
  Shield,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { formatRelativeVi, getDistanceKm } from '@/utils/date';
import {
  isBackgroundWatcherActive,
  startBackgroundLocationWatcher,
  stopBackgroundLocationWatcher,
} from '@/services/backgroundLocationService';
import { Avatar } from '@/components/common/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import type { BatteryStatus, LocationEntry, LocationSharingSession } from '@/types/database';

interface BatteryManagerLike {
  level: number;
  charging: boolean;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

function buildBumpMarkerHtml(params: {
  label: string;
  initial: string;
  color: string;
  batteryText?: string | null;
}) {
  const { label, initial, color, batteryText } = params;
  return `
    <div style="position:relative;display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-80%);">
      <div style="position:relative;width:48px;height:48px;display:flex;align-items:center;justify-content:center;">
        <span class="bump-marker-pulse" style="position:absolute;inset:0;border-radius:9999px;background:${color};opacity:0.45;"></span>
        <div style="position:relative;width:44px;height:44px;border-radius:9999px;background:linear-gradient(135deg,${color},#fb718d);border:3px solid #ffffff;box-shadow:0 8px 20px rgba(0,0,0,0.28);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:16px;">
          ${initial}
        </div>
        ${
          batteryText
            ? `<span style="position:absolute;bottom:-6px;right:-8px;background:#111827;color:#fff;font-size:10px;font-weight:700;padding:1px 6px;border-radius:9999px;border:2px solid #fff;">${batteryText}</span>`
            : ''
        }
      </div>
      <div style="margin-top:6px;background:rgba(17,24,39,0.88);backdrop-filter:blur(8px);color:#fff;font-size:11px;font-weight:600;padding:2px 8px;border-radius:9999px;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.2);">
        ${label}
      </div>
    </div>
  `;
}

export const LocationPage: React.FC = () => {
  const { user, profile, partner, couple } = useAuthStore();
  const { addToast } = useUiStore();
  const queryClient = useQueryClient();

  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);

  const [batterySupported, setBatterySupported] = useState<boolean>(false);
  const [myBattery, setMyBattery] = useState<{ level: number; charging: boolean } | null>(null);
  const [updatingLoc, setUpdatingLoc] = useState(false);
  const [bgActive, setBgActive] = useState(() => isBackgroundWatcherActive());
  const [mapStyle, setMapStyle] = useState<'dark' | 'light' | 'satellite'>('dark');

  const coupleId = couple?.id;

  const { data: sharingSessions = [] } = useQuery({
    queryKey: ['loc-sessions', coupleId],
    enabled: Boolean(coupleId),
    queryFn: async () => {
      const { data } = await supabase
        .from('location_sharing_sessions')
        .select('*')
        .eq('couple_id', coupleId!);
      return (data as LocationSharingSession[]) ?? [];
    },
  });

  const { data: locations = [] } = useQuery({
    queryKey: ['locations', coupleId],
    enabled: Boolean(coupleId),
    queryFn: async () => {
      const { data } = await supabase
        .from('locations')
        .select('*')
        .eq('couple_id', coupleId!)
        .order('recorded_at', { ascending: false })
        .limit(20);
      return (data as LocationEntry[]) ?? [];
    },
  });

  const { data: batteries = [] } = useQuery({
    queryKey: ['battery', coupleId],
    enabled: Boolean(coupleId),
    queryFn: async () => {
      const { data } = await supabase
        .from('battery_status')
        .select('*')
        .eq('couple_id', coupleId!);
      return (data as BatteryStatus[]) ?? [];
    },
  });

  const mySession = sharingSessions.find((s) => s.user_id === user?.id);
  const myLoc = locations.find((l) => l.user_id === user?.id);
  const partnerLoc = locations.find((l) => l.user_id === partner?.id);
  const partnerBattery = batteries.find((b) => b.user_id === partner?.id);

  // Real Battery Status API (only when supported)
  useEffect(() => {
    if (!user || !coupleId) return;
    const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryManagerLike> };

    if (typeof nav.getBattery !== 'function') {
      setBatterySupported(false);
      supabase
        .from('battery_status')
        .upsert(
          {
            couple_id: coupleId,
            user_id: user.id,
            level: null,
            is_charging: null,
            is_supported: false,
            platform: Capacitor.getPlatform(),
          },
          { onConflict: 'couple_id,user_id' }
        )
        .then(() => {});
      return;
    }

    let manager: BatteryManagerLike | null = null;
    const syncBattery = async () => {
      if (!manager) return;
      const lvl = Math.round(manager.level * 100);
      setBatterySupported(true);
      setMyBattery({ level: lvl, charging: manager.charging });
      await supabase.from('battery_status').upsert(
        {
          couple_id: coupleId,
          user_id: user.id,
          level: lvl,
          is_charging: manager.charging,
          is_supported: true,
          platform: Capacitor.getPlatform(),
        },
        { onConflict: 'couple_id,user_id' }
      );
      queryClient.invalidateQueries({ queryKey: ['battery', coupleId] });
    };

    nav.getBattery().then((b) => {
      manager = b;
      syncBattery();
      b.addEventListener('levelchange', syncBattery);
      b.addEventListener('chargingchange', syncBattery);
    });

    return () => {
      if (manager) {
        manager.removeEventListener('levelchange', syncBattery);
        manager.removeEventListener('chargingchange', syncBattery);
      }
    };
  }, [user, coupleId, queryClient]);

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, { zoomControl: false }).setView([10.7769, 106.7009], 13);
    markersRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
    };
  }, []);

  // Switch Map Tile Layer (Bump-style Dark / Light / Satellite)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const url =
      mapStyle === 'satellite'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

    const layer = L.tileLayer(url, {
      attribution:
        mapStyle === 'satellite'
          ? '&copy; Esri World Imagery'
          : '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    tileLayerRef.current = layer;
  }, [mapStyle]);

  // Update Bump-style Avatar Markers + Connecting Heart Line
  useEffect(() => {
    const map = mapRef.current;
    const group = markersRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const bounds: L.LatLngExpression[] = [];

    if (myLoc && partnerLoc) {
      L.polyline(
        [
          [myLoc.latitude, myLoc.longitude],
          [partnerLoc.latitude, partnerLoc.longitude],
        ],
        {
          color: '#f43f67',
          weight: 3,
          dashArray: '8 8',
          opacity: 0.85,
        }
      ).addTo(group);
    }

    if (myLoc) {
      const myInitial = (profile?.display_name || 'B')[0].toUpperCase();
      const icon = L.divIcon({
        className: '',
        html: buildBumpMarkerHtml({
          label: 'Bạn',
          initial: myInitial,
          color: '#3b82f6',
          batteryText: batterySupported && myBattery ? `${myBattery.level}%` : null,
        }),
        iconSize: [0, 0],
      });
      L.marker([myLoc.latitude, myLoc.longitude], { icon }).addTo(group);
      bounds.push([myLoc.latitude, myLoc.longitude]);
    }

    if (partnerLoc) {
      const pInitial = (partner?.display_name || 'N')[0].toUpperCase();
      const icon = L.divIcon({
        className: '',
        html: buildBumpMarkerHtml({
          label: partner?.display_name || 'Người thương',
          initial: pInitial,
          color: '#e11d4f',
          batteryText:
            partnerBattery?.is_supported && partnerBattery.level !== null
              ? `${partnerBattery.level}%`
              : null,
        }),
        iconSize: [0, 0],
      });
      L.marker([partnerLoc.latitude, partnerLoc.longitude], { icon }).addTo(group);
      bounds.push([partnerLoc.latitude, partnerLoc.longitude]);
    }

    if (bounds.length === 1) {
      map.setView(bounds[0], 15);
    } else if (bounds.length === 2) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [65, 65] });
    }
  }, [myLoc, partnerLoc, profile?.display_name, partner?.display_name, batterySupported, myBattery, partnerBattery]);

  const flyTo = (loc?: LocationEntry) => {
    if (!loc || !mapRef.current) return;
    mapRef.current.flyTo([loc.latitude, loc.longitude], 16, { duration: 0.9 });
  };

  const updateCurrentLocation = async (mode: 'continuous' | 'temporary') => {
    if (!user || !coupleId) return;
    setUpdatingLoc(true);
    try {
      let lat: number;
      let lng: number;
      let accuracy: number | null = null;

      if (Capacitor.isNativePlatform()) {
        const perm = await Geolocation.requestPermissions();
        if (perm.location !== 'granted') {
          throw new Error('Bạn chưa cấp quyền truy cập vị trí.');
        }
        const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true });
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
        accuracy = pos.coords.accuracy;
      } else {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 12000,
          });
        });
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
        accuracy = pos.coords.accuracy;
      }

      const expiresAt = mode === 'temporary' ? new Date(Date.now() + 3600 * 1000).toISOString() : null;

      await supabase.from('location_sharing_sessions').upsert(
        {
          couple_id: coupleId,
          user_id: user.id,
          is_sharing: true,
          mode,
          expires_at: expiresAt,
        },
        { onConflict: 'couple_id,user_id' }
      );

      await supabase.from('locations').insert({
        couple_id: coupleId,
        user_id: user.id,
        latitude: lat,
        longitude: lng,
        accuracy,
        is_temporary: mode === 'temporary',
      });

      if (Capacitor.isNativePlatform()) {
        const started = await startBackgroundLocationWatcher({
          coupleId,
          userId: user.id,
          isTemporary: mode === 'temporary',
          expiresAt,
        });
        setBgActive(started);
      }

      queryClient.invalidateQueries({ queryKey: ['locations', coupleId] });
      queryClient.invalidateQueries({ queryKey: ['loc-sessions', coupleId] });
      addToast({ title: 'Đã cập nhật vị trí thực tế của bạn', variant: 'success' });
    } catch (err) {
      addToast({
        title: 'Không thể lấy vị trí',
        description: (err as Error).message,
        variant: 'error',
      });
    } finally {
      setUpdatingLoc(false);
    }
  };

  const stopSharing = async () => {
    if (!user || !coupleId) return;
    await stopBackgroundLocationWatcher();
    setBgActive(false);
    await supabase.from('location_sharing_sessions').upsert(
      {
        couple_id: coupleId,
        user_id: user.id,
        is_sharing: false,
        mode: 'off',
        expires_at: null,
      },
      { onConflict: 'couple_id,user_id' }
    );
    if (partner) {
      await supabase.from('notifications').insert({
        user_id: partner.id,
        couple_id: coupleId,
        actor_id: user.id,
        type: 'location_stopped',
        title: 'Chia sẻ vị trí đã tạm dừng',
        body: 'Người ấy vừa tắt chia sẻ vị trí.',
        action_url: '/location',
      });
    }
    queryClient.invalidateQueries({ queryKey: ['loc-sessions', coupleId] });
    addToast({ title: 'Đã tạm dừng chia sẻ vị trí', variant: 'default' });
  };

  const distanceKm =
    myLoc && partnerLoc
      ? getDistanceKm(myLoc.latitude, myLoc.longitude, partnerLoc.latitude, partnerLoc.longitude)
      : null;

  const cycleMapStyle = () => {
    setMapStyle((prev) => (prev === 'dark' ? 'light' : prev === 'light' ? 'satellite' : 'dark'));
  };

  return (
    <div className="space-y-4">
      {/* Bump-style Immersive Map Container */}
      <div
        className={`relative rounded-3xl overflow-hidden border border-rose-100 dark:border-[#232926] shadow-card ${
          mapStyle === 'dark' ? 'bump-dark-tiles' : ''
        }`}
      >
        <div ref={mapContainerRef} className="h-[430px] sm:h-[480px] w-full z-10" />

        {/* Top Floating HUD */}
        <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
          <div className="pointer-events-auto inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/80 backdrop-blur-md text-white text-xs font-medium shadow-lg">
            <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
            {distanceKm !== null ? (
              <span>Cách nhau {distanceKm.toFixed(1)} km</span>
            ) : (
              <span>Bump Live Map</span>
            )}
          </div>

          <button
            onClick={cycleMapStyle}
            className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900/80 backdrop-blur-md text-white text-xs font-medium shadow-lg hover:bg-slate-900"
          >
            <Layers className="h-3.5 w-3.5 text-rose-400" />
            {mapStyle === 'dark' ? 'Bản đồ tối' : mapStyle === 'light' ? 'Bản đồ sáng' : 'Vệ tinh'}
          </button>
        </div>

        {/* Bottom Floating Bump Dock */}
        <div className="absolute bottom-3 left-3 right-3 z-20 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pointer-events-none">
          {/* Quick Avatar Focus Pills */}
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              onClick={() => flyTo(myLoc)}
              disabled={!myLoc}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-2xl bg-slate-900/85 backdrop-blur-md text-white text-xs shadow-lg disabled:opacity-60"
            >
              <Avatar src={profile?.avatar_url} name={profile?.display_name} size="sm" />
              <span className="font-medium">Bạn</span>
            </button>
            <button
              onClick={() => flyTo(partnerLoc)}
              disabled={!partnerLoc}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-2xl bg-slate-900/85 backdrop-blur-md text-white text-xs shadow-lg disabled:opacity-60"
            >
              <Avatar src={partner?.avatar_url} name={partner?.display_name} size="sm" />
              <span className="font-medium">{partner?.display_name || 'Người thương'}</span>
            </button>
          </div>

          {/* Action Buttons */}
          <div className="pointer-events-auto flex flex-wrap gap-1.5">
            <Button size="sm" loading={updatingLoc} onClick={() => updateCurrentLocation('continuous')}>
              <Navigation className="h-3.5 w-3.5" />
              Cập nhật vị trí
            </Button>
            <Button
              size="sm"
              variant="secondary"
              loading={updatingLoc}
              onClick={() => updateCurrentLocation('temporary')}
            >
              <Clock className="h-3.5 w-3.5" />
              1 giờ
            </Button>
            {mySession?.is_sharing && (
              <Button size="sm" variant="soft" onClick={stopSharing}>
                <PauseCircle className="h-3.5 w-3.5" />
                Tạm dừng
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Partner & Self Status + Love Battery Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Card className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-500 flex items-center gap-1.5">
              <MapPin className="h-4 w-4" />
              Bạn
            </span>
            <span className="text-[11px] text-slate-400 flex items-center gap-1">
              <Shield className="h-3 w-3" />
              {bgActive ? 'Chạy nền đang bật' : 'Opt-in GPS'}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            {myLoc ? `Cập nhật ${formatRelativeVi(myLoc.recorded_at)}` : 'Chưa chia sẻ vị trí hiện tại'}
          </p>
          <div className="pt-2 border-t border-rose-100 dark:border-[#232926] flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              {myBattery?.charging ? (
                <BatteryCharging className="h-4 w-4 text-emerald-500" />
              ) : (
                <Battery className="h-4 w-4 text-slate-500" />
              )}
              Pin thiết bị
            </span>
            <span className="font-semibold">
              {batterySupported && myBattery
                ? `${myBattery.level}% ${myBattery.charging ? '(Đang sạc)' : ''}`
                : 'Trình duyệt/iOS không hỗ trợ'}
            </span>
          </div>
        </Card>

        <Card className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-500 flex items-center gap-1.5">
              <MapPin className="h-4 w-4" />
              {partner?.display_name || 'Người thương'}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            {partnerLoc
              ? `Cập nhật ${formatRelativeVi(partnerLoc.recorded_at)}`
              : 'Chưa có dữ liệu vị trí'}
          </p>
          <div className="pt-2 border-t border-rose-100 dark:border-[#232926] flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              {partnerBattery?.is_charging ? (
                <BatteryCharging className="h-4 w-4 text-emerald-500" />
              ) : (
                <Battery className="h-4 w-4 text-slate-500" />
              )}
              Love Battery
            </span>
            <span className="font-semibold">
              {partnerBattery?.is_supported && partnerBattery.level !== null
                ? `${partnerBattery.level}% ${partnerBattery.level <= 15 ? '⚠️ Pin yếu' : ''}`
                : 'Không hỗ trợ trên thiết bị này'}
            </span>
          </div>
        </Card>
      </div>
    </div>
  );
};
