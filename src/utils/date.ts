import { differenceInDays, format, formatDistanceToNow, parseISO } from 'date-fns';
import { vi } from 'date-fns/locale';

export function getDaysTogether(startDate: string | null | undefined): number {
  if (!startDate) return 0;
  try {
    const start = parseISO(startDate);
    const diff = differenceInDays(new Date(), start);
    return Math.max(1, diff + 1);
  } catch {
    return 1;
  }
}

export function getNextAnniversaryCountdown(startDate: string | null | undefined) {
  if (!startDate) return { days: 0, targetDate: new Date() };
  const start = parseISO(startDate);
  const now = new Date();
  let next = new Date(now.getFullYear(), start.getMonth(), start.getDate());
  if (next < new Date(now.getFullYear(), now.getMonth(), now.getDate())) {
    next = new Date(now.getFullYear() + 1, start.getMonth(), start.getDate());
  }
  return {
    days: Math.max(0, differenceInDays(next, now)),
    targetDate: next,
  };
}

export function formatViDate(dateStr: string | Date, pattern = 'dd/MM/yyyy'): string {
  const d = typeof dateStr === 'string' ? parseISO(dateStr) : dateStr;
  return format(d, pattern, { locale: vi });
}

export function formatRelativeVi(dateStr: string): string {
  try {
    return formatDistanceToNow(parseISO(dateStr), { addSuffix: true, locale: vi });
  } catch {
    return '';
  }
}

export function getDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
