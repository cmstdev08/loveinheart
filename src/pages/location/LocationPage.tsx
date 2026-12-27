import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Battery,
  BatteryCharging,
  Clock,
  Crosshair,
  Gauge,
  Layers,
  MapPin,
  MessageCircle,
  Navigation,
  PauseCircle,
  Route,
  Shield,
  AlertTriangle,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { Device } from '@capacitor/device';
import { Geolocation } from '@capacitor/geolocation';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { formatRelativeVi, getDistanceKm } from '@/utils/date';
import { createSignedUrl } from '@/utils/media';
import {
  isBackgroundWatcherActive,
  startBackgroundLocationWatcher,
  stopBackgroundLocationWatcher,
} from '@/services/backgroundLocationService';
import { Avatar } from '@/components/common/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import type {
  BatteryStatus,
  LocationEntry,
  LocationSharingSession,
  SpeedLimit,
} from '@/types/database';

interface BatteryManagerLike {
  level: number;
  charging: boolean;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

function getBumpActivityLabel(speedKmh: number, isOverLimit: boolean): string {
  if (isOverLimit) return '⚠️ Vượt ngưỡng';
  if (speedKmh >= 12) return `🚗 ${Math.round(speedKmh)} km/h`;
  if (speedKmh >= 2) return `🚶 ${Math.round(speedKmh)} km/h`;
  return '🏠 Đứng yên';
}

function buildPartnerBumpHtml(params: {
  label: string;
  initial: string;
  avatarUrl: string | null;
  batteryText?: string | null;
  activityText?: string | null;
}) {
  const { label, initial, avatarUrl, batteryText, activityText } = params;
  const inner = avatarUrl
    ? `<img src="${avatarUrl}" style="width:100%;height:100%;object-fit:cover;border-radius:9999px;" />`
    : `<span>${initial}</span>`;

  return `
    <div style="position:relative;display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-80%);">
      ${
        activityText
          ? `<div style="margin-bottom:4px;background:rgba(225,29,79,0.92);color:#fff;font-size:10px;font-weight:700;padding:2px 7px;border-radius:9999px;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.25);">${activityText}</div>`
          : ''
      }
      <div style="position:relative;width:54px;height:54px;display:flex;align-items:center;justify-content:center;">
        <span class="bump-marker-pulse" style="position:absolute;inset:0;border-radius:9999px;background:#f43f67;opacity:0.45;"></span>
        <div style="position:relative;width:48px;height:48px;border-radius:9999px;background:linear-gradient(135deg,#e11d4f,#fb718d);border:3px solid #ffffff;box-shadow:0 8px 22px rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:17px;overflow:hidden;">
          ${inner}
        </div>
        ${
          batteryText
            ? `<span style="position:absolute;bottom:-5px;right:-6px;background:#111827;color:#fff;font-size:10px;font-weight:700;padding:1px 6px;border-radius:9999px;border:2px solid #fff;">${batteryText}</span>`
            : ''
        }
      </div>
      <div style="margin-top:5px;background:rgba(15,23,42,0.82);backdrop-filter:blur(8px);color:#fff;font-size:11px;font-weight:600;padding:2px 9px;border-radius:9999px;white-space:nowrap;box-shadow:0 2px 10px rgba(0,0,0,0.3);">
        ${label}
      </div>
    </div>
  `;
}

function buildSelfBlueDotHtml() {
  return `
    <div style="position:relative;width:36px;height:36px;display:flex;align-items:center;justify-content:center;transform:translate(-50%,-50%);">
      <span class="bump-marker-pulse" style="position:absolute;inset:0;border-radius:9999px;background:#3b82f6;opacity:0.45;"></span>
      <div style="position:relative;width:18px;height:18px;border-radius:9999px;background:#2563eb;border:3px solid #ffffff;box-shadow:0 0 14px rgba(37,99,235,0.75);"></div>
    </div>
  `;
}

export const LocationPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, profile, partner, couple } = useAuthStore();
  const { addToast } = useUiStore();
  const queryClient = useQueryClient();

  const mapRef = useRef<L.Map | null>(null);
  const tileGroupRef = useRef<L.LayerGroup | null>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);

  const [batterySupported, setBatterySupported] = useState<boolean>(false);
  const [myBattery, setMyBattery] = useState<{ level: number; charging: boolean } | null>(null);
  const [updatingLoc, setUpdatingLoc] = useState(false);
  const [bgActive, setBgActive] = useState(() => isBackgroundWatcherActive());
  const [mapStyle, setMapStyle] = useState<'hybrid' | 'dark' | 'light'>('hybrid');
  const [partnerAvatarSigned, setPartnerAvatarSigned] = useState<string | null>(null);
  const [partnerLimitInput, setPartnerLimitInput] = useState<number>(60);
  const [partnerLimitEnabled, setPartnerLimitEnabled] = useState<boolean>(true);
  const [savingLimit, setSavingLimit] = useState(false);
  const [showTrail, setShowTrail] = useState(true);

  const coupleId = couple?.id;

  useEffect(() => {
    let active = true;
    if (!partner?.avatar_url) {
      setPartnerAvatarSigned(null);
      return;
    }
    createSignedUrl('avatars', partner.avatar_url).then((url) => {
      if (active) setPartnerAvatarSigned(url);
    });
    return () => {
      active = false;
    };
  }, [partner?.avatar_url]);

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

  const { data: speedLimits = [] } = useQuery({
    queryKey: ['speed-limits', coupleId],
    enabled: Boolean(coupleId),
    queryFn: async () => {
      const { data } = await supabase
        .from('speed_limits')
        .select('*')
        .eq('couple_id', coupleId!);
      return (data as SpeedLimit[]) ?? [];
    },
  });

  const mySession = sharingSessions.find((s) => s.user_id === user?.id);
  const myLoc = locations.find((l) => l.user_id === user?.id);
  const partnerLoc = locations.find((l) => l.user_id === partner?.id);
  const partnerBattery = batteries.find((b) => b.user_id === partner?.id);
  const limitForMe = speedLimits.find((l) => l.target_user_id === user?.id);
  const limitForPartner = speedLimits.find((l) => l.target_user_id === partner?.id);

  useEffect(() => {
    if (limitForPartner) {
      setPartnerLimitInput(limitForPartner.max_speed_kmh);
      setPartnerLimitEnabled(limitForPartner.is_enabled);
    }
  }, [limitForPartner]);

  // Real Battery Status: Native Capacitor Device.getBatteryInfo() on iOS/Android, or Web Battery API
  useEffect(() => {
    if (!user || !coupleId) return;

    if (Capacitor.isNativePlatform()) {
      let active = true;
      const syncNativeBattery = async () => {
        try {
          const info = await Device.getBatteryInfo();
          if (!active || typeof info.batteryLevel !== 'number') return;
          const lvl = Math.round(info.batteryLevel * 100);
          const charging = Boolean(info.isCharging);
          setBatterySupported(true);
          setMyBattery({ level: lvl, charging });
          await supabase.from('battery_status').upsert(
            {
              couple_id: coupleId,
              user_id: user.id,
              level: lvl,
              is_charging: charging,
              is_supported: true,
              platform: Capacitor.getPlatform(),
            },
            { onConflict: 'couple_id,user_id' }
          );
          queryClient.invalidateQueries({ queryKey: ['battery', coupleId] });
        } catch {
          // Ignore if unavailable
        }
      };

      syncNativeBattery();
      const intervalId = setInterval(syncNativeBattery, 30_000);
      return () => {
        active = false;
        clearInterval(intervalId);
      };
    }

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
    const map = L.map(mapContainerRef.current, { zoomControl: false, attributionControl: false }).setView([15.8801, 108.338], 13);
    tileGroupRef.current = L.layerGroup().addTo(map);
    markersRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      tileGroupRef.current = null;
      markersRef.current = null;
    };
  }, []);

  // Switch Map Tile Layer (Bump Hybrid Satellite+Labels / Dark / Light)
  useEffect(() => {
    const tileGroup = tileGroupRef.current;
    if (!tileGroup) return;

    tileGroup.clearLayers();

    if (mapStyle === 'hybrid') {
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        { attribution: '&copy; Esri World Imagery', maxZoom: 19 }
      ).addTo(tileGroup);
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19, opacity: 0.85 }
      ).addTo(tileGroup);
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19 }
      ).addTo(tileGroup);
    } else {
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(tileGroup);
    }
  }, [mapStyle]);

  // Update Bump-style Markers (Blue GPS Dot for Self, Real Avatar for Partner)
  useEffect(() => {
    const map = mapRef.current;
    const group = markersRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const bounds: L.LatLngExpression[] = [];

    if (showTrail) {
      const myPoints = locations
        .filter((l) => l.user_id === user?.id)
        .map((l) => [l.latitude, l.longitude] as [number, number]);
      const partnerPoints = locations
        .filter((l) => l.user_id === partner?.id)
        .map((l) => [l.latitude, l.longitude] as [number, number]);

      if (myPoints.length > 1) {
        L.polyline(myPoints, { color: '#3b82f6', weight: 3, opacity: 0.65 }).addTo(group);
      }
      if (partnerPoints.length > 1) {
        L.polyline(partnerPoints, { color: '#fb718d', weight: 3, opacity: 0.75 }).addTo(group);
      }
    }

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
          opacity: 0.9,
        }
      ).addTo(group);
    }

    if (myLoc) {
      const icon = L.divIcon({
        className: '',
        html: buildSelfBlueDotHtml(),
        iconSize: [0, 0],
      });
      L.marker([myLoc.latitude, myLoc.longitude], { icon }).addTo(group);
      bounds.push([myLoc.latitude, myLoc.longitude]);
    }

    if (partnerLoc) {
      const pInitial = (partner?.display_name || 'N')[0].toUpperCase();
      const pSpeed = partnerLoc.speed_kmh ?? 0;
      const pOver = Boolean(limitForPartner?.is_enabled && pSpeed > limitForPartner.max_speed_kmh);
      const icon = L.divIcon({
        className: '',
        html: buildPartnerBumpHtml({
          label: partner?.display_name || 'Người thương',
          initial: pInitial,
          avatarUrl: partnerAvatarSigned,
          batteryText:
            partnerBattery?.is_supported && partnerBattery.level !== null
              ? `${partnerBattery.level}%`
              : null,
          activityText: getBumpActivityLabel(pSpeed, pOver),
        }),
        iconSize: [0, 0],
      });
      L.marker([partnerLoc.latitude, partnerLoc.longitude], { icon }).addTo(group);
      bounds.push([partnerLoc.latitude, partnerLoc.longitude]);
    }

    if (bounds.length === 1) {
      map.setView(bounds[0], 15);
    } else if (bounds.length === 2) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [70, 70] });
    }
  }, [
    myLoc,
    partnerLoc,
    locations,
    showTrail,
    user?.id,
    partner?.id,
    limitForPartner,
    partner?.display_name,
    partnerAvatarSigned,
    partnerBattery,
  ]);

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
      let rawSpeedMs: number | null = null;

      if (Capacitor.isNativePlatform()) {
        const perm = await Geolocation.requestPermissions();
        if (perm.location !== 'granted') {
          throw new Error('Bạn chưa cấp quyền truy cập vị trí.');
        }
        const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true });
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
        accuracy = pos.coords.accuracy;
        rawSpeedMs = pos.coords.speed;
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
        rawSpeedMs = pos.coords.speed;
      }

      let speedKmh = 0;
      if (typeof rawSpeedMs === 'number' && rawSpeedMs >= 0) {
        speedKmh = Math.round(rawSpeedMs * 3.6 * 10) / 10;
      } else if (myLoc) {
        const dtHours = (Date.now() - new Date(myLoc.recorded_at).getTime()) / 3_600_000;
        if (dtHours > 0.0005 && dtHours < 0.1) {
          const distKm = getDistanceKm(myLoc.latitude, myLoc.longitude, lat, lng);
          speedKmh = Math.min(250, Math.round((distKm / dtHours) * 10) / 10);
        }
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
        speed_kmh: speedKmh,
        is_temporary: mode === 'temporary',
      });

      if (limitForMe?.is_enabled && speedKmh > limitForMe.max_speed_kmh && partner) {
        addToast({
          title: `⚠️ Vượt ngưỡng tốc độ (${Math.round(speedKmh)} km/h)`,
          description: `${partner.display_name} đã đặt giới hạn ${limitForMe.max_speed_kmh} km/h cho bạn!`,
          variant: 'error',
        });
        await supabase.from('notifications').insert({
          user_id: partner.id,
          couple_id: coupleId,
          actor_id: user.id,
          type: 'speed_alert',
          title: '⚠️ Cảnh báo vượt tốc độ!',
          body: `${profile?.display_name || 'Người thương'} đang đi ${Math.round(speedKmh)} km/h (ngưỡng ${limitForMe.max_speed_kmh} km/h).`,
          action_url: '/location',
        });
      }

      if (Capacitor.isNativePlatform()) {
        const started = await startBackgroundLocationWatcher({
          coupleId,
          userId: user.id,
          partnerId: partner?.id,
          displayName: profile?.display_name,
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

  const savePartnerSpeedLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !partner || !coupleId) return;
    setSavingLimit(true);
    try {
      const clamped = Math.max(10, Math.min(250, Math.round(partnerLimitInput)));
      const { error } = await supabase.from('speed_limits').upsert(
        {
          couple_id: coupleId,
          target_user_id: partner.id,
          set_by_user_id: user.id,
          max_speed_kmh: clamped,
          is_enabled: partnerLimitEnabled,
        },
        { onConflict: 'couple_id,target_user_id' }
      );
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ['speed-limits', coupleId] });
      addToast({
        title: `Đã đặt ngưỡng ${clamped} km/h cho ${partner.display_name}`,
        variant: 'success',
      });
    } catch (err) {
      addToast({ title: 'Không thể lưu ngưỡng', description: (err as Error).message, variant: 'error' });
    } finally {
      setSavingLimit(false);
    }
  };

  const mySpeed = Math.round(myLoc?.speed_kmh ?? 0);
  const partnerSpeed = Math.round(partnerLoc?.speed_kmh ?? 0);
  const myOverLimit = Boolean(limitForMe?.is_enabled && mySpeed > limitForMe.max_speed_kmh);
  const partnerOverLimit = Boolean(
    limitForPartner?.is_enabled && partnerSpeed > limitForPartner.max_speed_kmh
  );

  const distanceKm =
    myLoc && partnerLoc
      ? getDistanceKm(myLoc.latitude, myLoc.longitude, partnerLoc.latitude, partnerLoc.longitude)
      : null;

  const cycleMapStyle = () => {
    setMapStyle((prev) => (prev === 'hybrid' ? 'dark' : prev === 'dark' ? 'light' : 'hybrid'));
  };

  return (
    <div className="space-y-4">
      {/* Bump Hybrid Satellite + Labels Map */}
      <div
        className={`relative rounded-3xl overflow-hidden border border-rose-100 dark:border-[#232926] shadow-card ${
          mapStyle === 'dark' ? 'bump-dark-tiles' : ''
        }`}
      >
        <div ref={mapContainerRef} className="h-[500px] sm:h-[540px] w-full z-10" />

        {/* Top Bump Floating Bar */}
        <div className="absolute top-3.5 left-3.5 right-3.5 z-20 flex items-center justify-between gap-2 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              onClick={cycleMapStyle}
              className="h-10 px-3.5 rounded-full bg-slate-900/75 backdrop-blur-md text-white text-xs font-medium shadow-lg flex items-center gap-1.5 border border-white/10"
            >
              <Layers className="h-3.5 w-3.5 text-rose-400" />
              {mapStyle === 'hybrid' ? 'Vệ tinh Bump' : mapStyle === 'dark' ? 'Bản đồ tối' : 'Bản đồ sáng'}
            </button>
            <button
              onClick={() => setShowTrail((s) => !s)}
              title="Bật/tắt vệt di chuyển"
              className={`h-10 w-10 rounded-full backdrop-blur-md text-white shadow-lg flex items-center justify-center border border-white/10 ${
                showTrail ? 'bg-rose-500/85' : 'bg-slate-900/75'
              }`}
            >
              <Route className="h-4 w-4" />
            </button>
          </div>

          <div className="pointer-events-auto h-10 px-4 rounded-full bg-slate-900/75 backdrop-blur-md text-white text-xs font-semibold shadow-lg flex items-center gap-2 border border-white/10">
            <span
              className={`h-2 w-2 rounded-full ${
                mySession?.mode === 'off' ? 'bg-slate-400' : 'bg-emerald-400 animate-pulse'
              }`}
            />
            {distanceKm !== null
              ? distanceKm < 0.1
                ? '💞 Đang ở ngay cạnh nhau!'
                : `Live • Cách nhau ${distanceKm.toFixed(1)} km`
              : mySession?.mode === 'off'
              ? 'Đang tạm dừng'
              : 'Tự động cập nhật Live'}
          </div>

          <button
            onClick={() => flyTo(partnerLoc || myLoc)}
            className="pointer-events-auto rounded-full shadow-lg border-2 border-white/80 overflow-hidden"
            title="Xem vị trí người thương"
          >
            <Avatar src={partner?.avatar_url} name={partner?.display_name || 'N'} size="sm" />
          </button>
        </div>

        {/* Bottom Bump Circular Controls */}
        <div className="absolute bottom-4 left-4 right-4 z-20 flex items-center justify-between pointer-events-none">
          <button
            onClick={() => updateCurrentLocation('temporary')}
            disabled={updatingLoc}
            title="Chia sẻ 1 giờ"
            className="pointer-events-auto h-11 w-11 rounded-full bg-slate-900/80 backdrop-blur-md text-white border border-white/15 shadow-lg flex items-center justify-center hover:scale-105 active:scale-95 transition-transform"
          >
            <Clock className="h-5 w-5" />
          </button>

          <div className="pointer-events-auto flex items-center gap-3">
            <button
              onClick={() => updateCurrentLocation('continuous')}
              disabled={updatingLoc}
              title="Cập nhật vị trí ngay"
              className="h-12 w-12 rounded-full bg-rose-500 text-white border-2 border-white/80 shadow-xl flex items-center justify-center hover:scale-105 active:scale-95 transition-transform"
            >
              <Navigation className={`h-5 w-5 ${updatingLoc ? 'animate-spin' : ''}`} />
            </button>

            <button
              onClick={() => navigate('/chat')}
              title="Nhắn tin ngay"
              className="h-14 w-14 rounded-full bg-slate-900/85 backdrop-blur-md text-white border-2 border-white/20 shadow-xl flex items-center justify-center hover:scale-105 active:scale-95 transition-transform"
            >
              <MessageCircle className="h-6 w-6" />
            </button>

            {mySession?.is_sharing && (
              <button
                onClick={stopSharing}
                title="Tạm dừng chia sẻ"
                className="h-12 w-12 rounded-full bg-slate-900/85 backdrop-blur-md text-rose-400 border border-white/15 shadow-xl flex items-center justify-center hover:scale-105 active:scale-95 transition-transform"
              >
                <PauseCircle className="h-5 w-5" />
              </button>
            )}
          </div>

          <button
            onClick={() => flyTo(myLoc)}
            disabled={!myLoc}
            title="Về vị trí của bạn"
            className="pointer-events-auto h-11 w-11 rounded-full bg-slate-900/80 backdrop-blur-md text-white border border-white/15 shadow-lg flex items-center justify-center hover:scale-105 active:scale-95 transition-transform disabled:opacity-50"
          >
            <Crosshair className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Status + Love Battery Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Card className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-blue-500 flex items-center gap-1.5">
              <MapPin className="h-4 w-4" />
              Bạn ({profile?.display_name})
            </span>
            <span className="text-[11px] text-slate-400 flex items-center gap-1">
              <Shield className="h-3 w-3" />
              {bgActive ? 'Chạy nền đang bật' : 'Opt-in GPS'}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            {myLoc ? `Cập nhật ${formatRelativeVi(myLoc.recorded_at)}` : 'Bấm nút hồng trên bản đồ để cập nhật vị trí'}
          </p>
          <div className="pt-2 border-t border-rose-100 dark:border-[#232926] flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <Gauge className="h-4 w-4 text-blue-500" />
              Tốc độ hiện tại
            </span>
            <span className={`font-bold ${myOverLimit ? 'text-red-500' : ''}`}>
              {mySpeed} km/h {myOverLimit ? `⚠️ Vượt ${limitForMe?.max_speed_kmh}` : ''}
            </span>
          </div>
          {limitForMe?.is_enabled && (
            <p className="text-[11px] text-slate-400">
              {partner?.display_name || 'Người thương'} đặt giới hạn cho bạn: {limitForMe.max_speed_kmh} km/h
            </p>
          )}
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
            {partnerLoc ? `Cập nhật ${formatRelativeVi(partnerLoc.recorded_at)}` : 'Chưa có dữ liệu vị trí'}
          </p>
          <div className="pt-2 border-t border-rose-100 dark:border-[#232926] flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <Gauge className="h-4 w-4 text-rose-500" />
              Tốc độ hiện tại
            </span>
            <span className={`font-bold ${partnerOverLimit ? 'text-red-500' : ''}`}>
              {partnerSpeed} km/h{' '}
              {partnerOverLimit ? `⚠️ Vượt ${limitForPartner?.max_speed_kmh}` : ''}
            </span>
          </div>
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

      {/* Partner Speed Limit Configuration */}
      {partner && (
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-500" />
              <h3 className="text-sm font-semibold">
                Đặt ngưỡng cảnh báo tốc độ cho {partner.display_name}
              </h3>
            </div>
            <label className="flex items-center gap-1.5 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={partnerLimitEnabled}
                onChange={(e) => setPartnerLimitEnabled(e.target.checked)}
              />
              <span>Bật cảnh báo</span>
            </label>
          </div>
          <form onSubmit={savePartnerSpeedLimit} className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex-1 flex items-center gap-3">
              <input
                type="range"
                min={10}
                max={150}
                step={5}
                value={partnerLimitInput}
                onChange={(e) => setPartnerLimitInput(Number(e.target.value))}
                className="flex-1 accent-rose-500"
              />
              <span className="w-20 text-right text-sm font-bold text-rose-600 tabular-nums">
                {partnerLimitInput} km/h
              </span>
            </div>
            <Button type="submit" size="sm" loading={savingLimit}>
              Lưu ngưỡng
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
};
