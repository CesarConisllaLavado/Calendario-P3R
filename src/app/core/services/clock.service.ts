import { Injectable, OnDestroy, signal } from '@angular/core';
import { ClockSnapshot } from '../models/calendar.models';

declare global {
  interface Window {
    setDemoHour?: (hour: number | null | undefined) => void;
  }
}

@Injectable({ providedIn: 'root' })
export class ClockService implements OnDestroy {
  private demoHourOverride: number | null = null;
  private demoSecOverride: number | null = null;
  private timerId: ReturnType<typeof setInterval> | null = null;

  readonly snapshot = signal<ClockSnapshot>(this.computeSnapshot());

  constructor() {
    const params = new URLSearchParams(window.location.search);
    const urlHour = params.get('hour');
    const urlSec = params.get('sec');

    if (urlHour !== null && !Number.isNaN(Number(urlHour))) {
      this.demoHourOverride = Math.max(0, Math.min(23, Number(urlHour)));
    }
    if (urlSec !== null && !Number.isNaN(Number(urlSec))) {
      this.demoSecOverride = Math.max(0, Math.min(59.9, Number(urlSec)));
    }

    this.snapshot.set(this.computeSnapshot());

    window.setDemoHour = (hour: number | null | undefined) => {
      this.demoHourOverride = hour === null || hour === undefined ? null : Number(hour);
      this.snapshot.set(this.computeSnapshot());
    };

    this.timerId = setInterval(() => {
      this.snapshot.set(this.computeSnapshot());
    }, 120);
  }

  private computeSnapshot(): ClockSnapshot {
    const now = new Date();
    const hours = this.demoHourOverride !== null ? this.demoHourOverride : now.getHours();
    const minutes = now.getMinutes();
    const secondsFloat =
      this.demoSecOverride !== null
        ? this.demoSecOverride
        : now.getSeconds() + now.getMilliseconds() / 1000;
    const pct = Math.min(100, Math.max(0, (secondsFloat / 60) * 100));

    return {
      hours,
      minutes,
      hoursStr: String(hours).padStart(2, '0'),
      minutesStr: String(minutes).padStart(2, '0'),
      borderOffset: Number((100 - pct).toFixed(2)),
    };
  }

  ngOnDestroy(): void {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
    }
  }
}
