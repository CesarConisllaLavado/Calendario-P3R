// Creado: 2026-12-16 22:26
import { Injectable, effect, inject, signal } from '@angular/core';
import { ActivityModality, OverlayNotification } from '../models/calendar.models';
import { dateKey, getWeekdayIndex } from '../utils/date.utils';
import { CalendarStoreService } from './calendar-store.service';
import { ClockService } from './clock.service';

declare global {
  interface Window {
    triggerDemoNotification?: () => void;
  }
}

const MAX_VISIBLE_NOTIFICATIONS = 4;
const AUTO_DISMISS_MS = 18000;

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly store = inject(CalendarStoreService);
  private readonly clock = inject(ClockService);

  readonly active = signal<OverlayNotification[]>([]);
  private readonly firedKeys = new Set<string>();
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();

  constructor() {
    effect(() => {
      const snap = this.clock.snapshot();
      const today = this.store.today();
      const events = this.store.events();
      const recurring = this.store.recurring();
      this.evaluateSchedule(today, snap.hours, snap.minutes, events, recurring);
    });

    if (typeof window !== 'undefined') {
      window.triggerDemoNotification = () => this.triggerDemoAlerts();
      const params = new URLSearchParams(window.location.search);
      if (params.get('previewNotif') === '1') {
        setTimeout(() => this.triggerDemoAlerts(), 300);
      }
      this.armPermissionRequestOnFirstInteraction();
    }
  }

  private armPermissionRequestOnFirstInteraction(): void {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'default') return;

    const requestOnce = () => {
      window.removeEventListener('pointerdown', requestOnce);
      if (Notification.permission === 'default') {
        void Notification.requestPermission();
      }
    };
    window.addEventListener('pointerdown', requestOnce, { once: true, passive: true });
  }

  dismiss(id: string): void {
    const timer = this.timers.get(id);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(id);
    }
    this.active.update((list) => list.filter((n) => n.id !== id));
  }

  dismissAll(): void {
    this.timers.forEach((t) => clearTimeout(t));
    this.timers.clear();
    this.active.set([]);
  }

  triggerDemoAlerts(): void {
    this.pushNotification({
      id: `demo-virtual-now-${Date.now()}`,
      title: 'Inglés Técnico',
      sub: 'Zoom · Curso virtual',
      time: '18:00',
      leadLabel: 'Ahora',
      leadMinutes: 0,
      kindLabel: 'CURSO VIRTUAL',
      modality: 'virtual',
      accent: 'magenta',
      createdAt: Date.now(),
    });
    this.pushNotification({
      id: `demo-presencial-30-${Date.now() + 1}`,
      title: 'Álgebra Lineal',
      sub: 'Aula 204 · Presencial',
      time: '09:00',
      leadLabel: 'En 30 min',
      leadMinutes: 30,
      kindLabel: 'CLASE PRESENCIAL',
      modality: 'presencial',
      accent: 'amber',
      createdAt: Date.now(),
    });
    this.pushNotification({
      id: `demo-event-60-${Date.now() + 2}`,
      title: 'Entrega de proyecto',
      sub: 'Plataforma virtual · v1.0',
      time: '10:00',
      leadLabel: 'En 1 h',
      leadMinutes: 60,
      kindLabel: 'EVENTO',
      accent: 'cyan',
      createdAt: Date.now(),
    });
  }

  private evaluateSchedule(
    today: { year: number; month: number; day: number },
    nowHours: number,
    nowMinutes: number,
    events: ReturnType<CalendarStoreService['events']>,
    recurring: ReturnType<CalendarStoreService['recurring']>
  ): void {
    const nowTotal = nowHours * 60 + nowMinutes;
    const todayIso = dateKey(today.year, today.month, today.day);
    const weekday = getWeekdayIndex(today.year, today.month, today.day);

    // 1) Puntual events for today -> notify 1 hour (60 min) before
    const todayEvent = events[todayIso];
    if (todayEvent?.agenda?.length) {
      todayEvent.agenda.forEach((item, idx) => {
        const startMin = this.parseMinutes(item.time);
        if (startMin === null) return;
        const diff = startMin - nowTotal;
        if (diff === 60 || diff === 59) {
          const dedupKey = `${todayIso}|ev|${idx}|${item.time}|60`;
          if (this.firedKeys.has(dedupKey)) return;
          this.firedKeys.add(dedupKey);
          this.pushNotification({
            id: dedupKey,
            title: item.title || todayEvent.chip,
            sub: item.sub || 'Evento programado',
            time: item.time,
            leadLabel: 'En 1 h',
            leadMinutes: 60,
            kindLabel: 'ACTIVIDAD',
            accent: 'cyan',
            createdAt: Date.now(),
          });
        }
      });
    }

    // 2) Recurring activities for today's weekday
    //    - Presencial: 60 min and 30 min before
    //    - Virtual: 60 min, 10 min before, and 0 min (at start time)
    recurring
      .filter((r) => this.store.isRecurringActiveOnDate(r, todayIso))
      .forEach((rec) => {
        const todaySlots = this.store.getRecurringSlots(rec).filter((s) => s.weekday === weekday);
        todaySlots.forEach((slot) => {
          const startMin = this.parseMinutes(slot.time);
          if (startMin === null) return;
          const diff = startMin - nowTotal;
          const thresholds = rec.modality === 'virtual' ? [60, 10, 0] : [60, 30];

          const matchedThreshold = thresholds.find((t) => diff === t || (t > 0 && diff === t - 1));
          if (matchedThreshold === undefined) return;
          const dedupKey = `${todayIso}|rec|${rec.id}|${slot.time}|${matchedThreshold}`;
          if (this.firedKeys.has(dedupKey)) return;
          this.firedKeys.add(dedupKey);

          this.pushNotification({
            id: dedupKey,
            title: rec.title,
            sub: rec.sub,
            time: slot.endTime ? `${slot.time} – ${slot.endTime}` : slot.time,
            leadLabel: this.formatLeadLabel(matchedThreshold),
            leadMinutes: matchedThreshold,
            kindLabel: this.formatKindLabel(rec.category, rec.modality),
            modality: rec.modality,
            accent: this.accentForLead(matchedThreshold),
            createdAt: Date.now(),
          });
        });
      });
  }

  private pushNotification(notif: OverlayNotification): void {
    this.active.update((list) => {
      const filtered = list.filter((n) => n.id !== notif.id);
      return [notif, ...filtered].slice(0, MAX_VISIBLE_NOTIFICATIONS);
    });

    const timer = setTimeout(() => this.dismiss(notif.id), AUTO_DISMISS_MS);
    this.timers.set(notif.id, timer);

    this.tryNativeNotification(notif);
  }

  private tryNativeNotification(notif: OverlayNotification): void {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission === 'granted') {
      try {
        new Notification(this.formatNativeTitle(notif), {
          body: `${notif.time} · ${notif.sub}`,
          tag: notif.id,
          requireInteraction: notif.leadMinutes <= 10,
        });
      } catch {
        return;
      }
    }
  }

  private parseMinutes(timeStr: string): number | null {
    const [hStr, mStr] = String(timeStr || '').split(':');
    const h = parseInt(hStr, 10);
    const m = parseInt(mStr, 10);
    if (Number.isNaN(h) || Number.isNaN(m)) return null;
    return h * 60 + m;
  }

  private formatLeadLabel(diffMin: number): string {
    if (diffMin <= 0) return 'Ahora';
    if (diffMin === 60) return 'En 1 h';
    return `En ${diffMin} min`;
  }

  private formatNativeTitle(notif: OverlayNotification): string {
    if (notif.leadMinutes <= 0) return `${notif.title} empieza ahora`;
    if (notif.leadMinutes === 60) return `${notif.title} en 1 hora`;
    return `${notif.title} en ${notif.leadMinutes} min`;
  }

  private formatKindLabel(category: string, modality: ActivityModality): string {
    const cat = category === 'trabajo' ? 'TRABAJO' : category === 'clase' ? 'CLASE' : 'HORARIO';
    return `${cat} · ${modality === 'virtual' ? 'VIRTUAL' : 'PRESENCIAL'}`;
  }

  private accentForLead(diffMin: number): OverlayNotification['accent'] {
    if (diffMin <= 0) return 'magenta';
    if (diffMin <= 10) return 'crimson';
    if (diffMin <= 30) return 'amber';
    return 'cyan';
  }
}
