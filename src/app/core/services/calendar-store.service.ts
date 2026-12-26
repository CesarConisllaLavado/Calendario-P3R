import { Injectable, computed, inject, signal } from '@angular/core';
import {
  ACCENT_COLOR_MAP,
  DEFAULT_EVENTS,
  DEFAULT_RECURRING,
  DEFAULT_SETTINGS,
  DEFAULT_SUBJECTS,
  DEFAULT_TASKS,
  MONTH_NAMES,
  MONTH_SHORT,
  STORAGE_KEYS,
  WEEKDAYS_FULL,
} from '../constants/defaults';
import {
  AcademicTask,
  AccentType,
  ActivityModality,
  AgendaItem,
  AppSettings,
  AuthModalTab,
  CalendarEvent,
  CalendarLayer,
  CalendarMode,
  CalendarStatePayload,
  EditingEventRef,
  EventAccentType,
  EventModalPrefill,
  EventsMap,
  NavView,
  RecurringActivity,
  RecurringCategory,
  RecurringDurationMode,
  RecurringTimeSlot,
  SemesterMilestone,
  SemesterWeekTile,
  Subject,
  TaskFilter,
  TaskKind,
  UpcomingItem,
} from '../models/calendar.models';
import {
  buildIcsContent,
  dateKey,
  deepClone,
  getMonthWeeks,
  getSemesterWeekNumber,
  getWeekdayIndex,
  parseSemesterStart,
} from '../utils/date.utils';
import { AuthService } from './auth.service';
import { CloudSyncService } from './cloud-sync.service';

@Injectable({ providedIn: 'root' })
export class CalendarStoreService {
  private readonly cloudSync = inject(CloudSyncService);
  private readonly auth = inject(AuthService);

  readonly settings = signal<AppSettings>(this.loadSettings());
  readonly events = signal<EventsMap>(this.loadEvents());
  readonly recurring = signal<RecurringActivity[]>(this.loadRecurring());
  readonly subjects = signal<Subject[]>(this.loadSubjects());
  readonly tasks = signal<AcademicTask[]>(this.loadTasks());

  readonly today = computed(() => {
    if (this.settings().useRealToday) {
      const now = new Date();
      return {
        year: now.getFullYear(),
        month: now.getMonth() + 1,
        day: now.getDate(),
      };
    }
    return { year: 2026, month: 10, day: 27 };
  });

  readonly semesterStartDate = computed(() =>
    parseSemesterStart(this.settings().semesterStart)
  );

  readonly totalWeeks = computed(() =>
    Math.max(8, Math.min(26, Number(this.settings().totalWeeks) || 18))
  );

  readonly currentYear = signal<number>(this.today().year);
  readonly currentMonth = signal<number>(this.today().month);
  readonly selectedDay = signal<number>(this.today().day);
  readonly hoveredDay = signal<number | null>(null);
  readonly currentView = signal<NavView>('calendario');
  readonly calMode = signal<CalendarMode>('mes');
  readonly calLayer = signal<CalendarLayer>('events');
  readonly taskFilter = signal<TaskFilter>('all');
  readonly appScale = signal<number>(1);
  readonly initialLoading = signal<boolean>(true);

  readonly eventModalOpen = signal<boolean>(false);
  readonly eventModalPrefill = signal<EventModalPrefill | null>(null);
  readonly editingEventRef = signal<EditingEventRef | null>(null);
  readonly editingRecurringId = signal<string | null>(null);

  readonly subjectModalOpen = signal<boolean>(false);
  readonly editingSubjectIdx = signal<number | null>(null);

  readonly editingTaskId = signal<string | null>(null);

  readonly settingsModalOpen = signal<boolean>(false);
  readonly authModalOpen = signal<boolean>(false);
  readonly authModalTab = signal<AuthModalTab>('login');
  readonly onboardingModalOpen = signal<boolean>(false);
  readonly resetModalOpen = signal<boolean>(false);
  readonly eventsManagerOpen = signal<boolean>(false);
  readonly eventsManagerFocusDate = signal<string | null>(null);
  readonly pendingDeleteEvent = signal<{
    iso: string;
    idx: number;
    title: string;
    time: string;
    dateLabel: string;
  } | null>(null);

  readonly activeDay = computed(() => this.hoveredDay() ?? this.selectedDay());

  readonly currentMonthName = computed(() => MONTH_NAMES[this.currentMonth() - 1] ?? 'OCTUBRE');

  readonly isLongMonthName = computed(() => this.currentMonthName().length >= 9);

  readonly watermarkText = computed(() => {
    const view = this.currentView();
    if (view === 'horario') return 'HORARIO';
    if (view === 'materias') return 'MATERIAS';
    if (view === 'pendientes') return 'PENDIENTES';
    if (view === 'semestre') return 'SEMESTRE';
    return this.currentMonthName();
  });

  readonly monthWeeks = computed(() => {
    const year = this.currentYear();
    const month = this.currentMonth();
    const layer = this.calLayer();
    const resolvedMap = this.buildResolvedMonthEvents(year, month, layer);
    // Keep all 6 fixed rows (42 cells) for 0px layout shift across every month
    return getMonthWeeks(
      year,
      month,
      this.today(),
      this.semesterStartDate(),
      this.totalWeeks(),
      resolvedMap
    );
  });

  readonly activeDateIso = computed(() =>
    dateKey(this.currentYear(), this.currentMonth(), this.activeDay())
  );

  readonly activeDayWeekday = computed(() => {
    const idx = getWeekdayIndex(this.currentYear(), this.currentMonth(), this.activeDay());
    return WEEKDAYS_FULL[idx] ?? 'LUNES';
  });

  readonly isActiveDayRealToday = computed(() => {
    const t = this.today();
    return (
      this.currentYear() === t.year &&
      this.currentMonth() === t.month &&
      this.activeDay() === t.day
    );
  });

  readonly activeDayEvent = computed(() =>
    this.getResolvedDayEvent(
      this.currentYear(),
      this.currentMonth(),
      this.activeDay(),
      this.calLayer()
    )
  );

  readonly upcomingForActiveDay = computed<UpcomingItem[]>(() => {
    const current = new Date(this.currentYear(), this.currentMonth() - 1, this.activeDay());
    return Object.entries(this.events())
      .map(([iso, val]) => {
        const [y, m, d] = iso.split('-').map(Number);
        const meta = val.meta || `${d} ${MONTH_SHORT[m - 1]}`;
        return {
          iso,
          date: new Date(y, m - 1, d),
          name: val.chip,
          type: val.type,
          milestone: Boolean(val.milestone),
          meta,
          shortDate: meta.split('·')[0].trim(),
          dotColor: ACCENT_COLOR_MAP[val.type] || '#3af4fd',
        };
      })
      .filter((u) => u.date > current)
      .sort((a, b) => a.date.getTime() - b.date.getTime());
  });

  readonly nextMilestoneForActiveDay = computed(() => {
    const upcoming = this.upcomingForActiveDay();
    const next = upcoming.find((u) => u.milestone) ?? upcoming[0];
    if (!next) return null;
    const current = new Date(this.currentYear(), this.currentMonth() - 1, this.activeDay());
    const diff = Math.max(0, Math.round((next.date.getTime() - current.getTime()) / 86400000));
    const parts = next.meta.split('·').map((p) => p.trim()).filter(Boolean);
    const shortMeta = parts.slice(0, 2).join(' · ') || next.shortDate;
    return {
      iso: next.iso,
      daysStr: String(diff).padStart(2, '0'),
      kicker: diff === 1 ? 'Día restante' : 'Días restantes',
      name: next.name,
      meta: shortMeta,
    };
  });

  readonly semesterMetrics = computed(() => {
    const t = this.today();
    const start = this.semesterStartDate();
    const total = this.totalWeeks();
    const todayDate = new Date(t.year, t.month - 1, t.day);
    const rawWk = getSemesterWeekNumber(todayDate, start);
    const clampedWk = Math.max(1, Math.min(total, rawWk));
    const pct = Math.max(0, Math.min(100, Math.round((clampedWk / total) * 100)));
    const endDate = new Date(start.getFullYear(), start.getMonth(), start.getDate() + total * 7 - 1);

    return {
      rawWk,
      clampedWk,
      totalWeeks: total,
      pct,
      semesterName: this.settings().semesterName,
      semesterNameUpper: this.settings().semesterName.toUpperCase(),
      startYear: start.getFullYear(),
      rangeLabel: `${start.getDate()} ${MONTH_SHORT[start.getMonth()]} – ${endDate.getDate()} ${MONTH_SHORT[endDate.getMonth()]}`,
      hudLabel: `Semana ${clampedWk} de ${total}`,
    };
  });

  readonly semesterMilestones = computed<SemesterMilestone[]>(() => {
    const t = this.today();
    const todayDate = new Date(t.year, t.month - 1, t.day);

    return Object.entries(this.events())
      .filter(([, val]) => Boolean(val.milestone || val.meta))
      .map(([iso, val]) => {
        const [y, m, d] = iso.split('-').map(Number);
        const dt = new Date(y, m - 1, d);
        const diff = Math.round((dt.getTime() - todayDate.getTime()) / 86400000);
        const isPast = diff < 0;
        const shortDate = `${d} ${MONTH_SHORT[m - 1]}`;
        const badge = isPast
          ? 'Completado'
          : diff === 0
            ? 'Hoy'
            : diff === 1
              ? 'En 1 día'
              : `En ${diff} días`;
        return {
          y,
          m,
          d,
          date: dt,
          name: val.chip,
          meta: val.meta || shortDate,
          shortDate,
          isPast,
          daysLeft: diff,
          badge,
        };
      })
      .sort((a, b) => a.date.getTime() - b.date.getTime());
  });

  readonly upcomingMilestones = computed(() =>
    this.semesterMilestones().filter((h) => !h.isPast)
  );

  readonly semesterWeekTiles = computed<SemesterWeekTile[]>(() => {
    const start = this.semesterStartDate();
    const total = this.totalWeeks();
    const currentSemWeek = this.semesterMetrics().rawWk;

    const hitoWeeks = new Set<number>();
    this.semesterMilestones().forEach((m) => {
      const wk = getSemesterWeekNumber(m.date, start);
      if (wk >= 1 && wk <= total) hitoWeeks.add(wk);
    });

    return Array.from({ length: total }, (_, i) => {
      const wk = i + 1;
      const mon = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i * 7);
      return {
        wk,
        year: mon.getFullYear(),
        month: mon.getMonth() + 1,
        day: mon.getDate(),
        labelDate: `${mon.getDate()} ${MONTH_SHORT[mon.getMonth()]}`,
        isDone: wk < currentSemWeek,
        isCurrent: wk === currentSemWeek,
        hasHito: hitoWeeks.has(wk),
      };
    });
  });

  readonly activeTasksCount = computed(() => this.tasks().filter((t) => !t.done).length);

  readonly filteredTasks = computed(() => {
    const filter = this.taskFilter();
    return this.tasks().filter((t) => {
      if (filter === 'done') return t.done;
      if (filter === 'exam') return !t.done && t.kind === 'exam';
      if (filter === 'delivery') return !t.done && t.kind === 'delivery';
      return true;
    });
  });

  constructor() {
    const forceSkeleton =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('skeleton') === '1';

    if (this.auth.isAuthenticated()) {
      void this.initCloudSync().finally(() => {
        if (!forceSkeleton) this.initialLoading.set(false);
      });
    } else if (!forceSkeleton) {
      setTimeout(() => this.initialLoading.set(false), 380);
    }
  }

  private loadSettings(): AppSettings {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.settings);
      if (raw) return Object.assign({}, DEFAULT_SETTINGS, JSON.parse(raw) as Partial<AppSettings>);
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
    return { ...DEFAULT_SETTINGS };
  }

  private loadEvents(): EventsMap {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.events);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (parsed && typeof parsed === 'object') return parsed as EventsMap;
      }
    } catch {
      return deepClone(DEFAULT_EVENTS);
    }
    return deepClone(DEFAULT_EVENTS);
  }

  private loadRecurring(): RecurringActivity[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.recurring);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) return parsed as RecurringActivity[];
      }
    } catch {
      return deepClone(DEFAULT_RECURRING);
    }
    return deepClone(DEFAULT_RECURRING);
  }

  private loadSubjects(): Subject[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.subjects);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) return parsed as Subject[];
      }
    } catch {
      return deepClone(DEFAULT_SUBJECTS);
    }
    return deepClone(DEFAULT_SUBJECTS);
  }

  private loadTasks(): AcademicTask[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.tasks);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) return parsed as AcademicTask[];
      }
    } catch {
      return deepClone(DEFAULT_TASKS);
    }
    return deepClone(DEFAULT_TASKS);
  }

  private getStatePayload(): CalendarStatePayload {
    return {
      events: this.events(),
      recurring: this.recurring(),
      subjects: this.subjects(),
      tasks: this.tasks(),
      settings: this.settings(),
    };
  }

  private persistLocalOnly(): void {
    try {
      localStorage.setItem(STORAGE_KEYS.events, JSON.stringify(this.events()));
      localStorage.setItem(STORAGE_KEYS.recurring, JSON.stringify(this.recurring()));
      localStorage.setItem(STORAGE_KEYS.subjects, JSON.stringify(this.subjects()));
      localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(this.tasks()));
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(this.settings()));
    } catch {
      return;
    }
  }

  private persistAll(): void {
    this.persistLocalOnly();
    this.cloudSync.schedulePush(() => this.getStatePayload());
  }

  async initCloudSync(): Promise<void> {
    const data = await this.cloudSync.pullState();
    if (!data) return;

    if (data.initialized) {
      if (data.events && typeof data.events === 'object') {
        this.events.set(data.events);
      }
      if (Array.isArray(data.recurring)) {
        this.recurring.set(data.recurring);
      }
      if (Array.isArray(data.subjects)) {
        this.subjects.set(data.subjects);
      }
      if (Array.isArray(data.tasks)) {
        this.tasks.set(data.tasks);
      }
      if (data.settings && typeof data.settings === 'object') {
        this.settings.set(Object.assign({}, DEFAULT_SETTINGS, data.settings));
      }
      this.persistLocalOnly();
    } else {
      this.onboardingModalOpen.set(true);
    }
  }

  chooseOnboardingClean(): void {
    this.events.set({});
    this.subjects.set([]);
    this.tasks.set([]);
    this.settings.update((s) => ({ ...s, useRealToday: true }));
    this.onboardingModalOpen.set(false);
    this.persistAll();
    this.goToday();
  }

  chooseOnboardingDemo(): void {
    this.onboardingModalOpen.set(false);
    this.persistAll();
  }

  chooseOnboardingGuestClean(): void {
    this.auth.clearSession();
    this.cloudSync.setStatus('offline', 'Modo invitado · Solo guardado local');
    this.events.set({});
    this.subjects.set([]);
    this.tasks.set([]);
    this.settings.update((s) => ({ ...s, useRealToday: true }));
    this.onboardingModalOpen.set(false);
    this.persistLocalOnly();
    this.goToday();
  }

  async syncNowManual(): Promise<void> {
    if (!this.auth.isAuthenticated()) {
      this.cloudSync.setStatus('offline', 'Modo invitado · Inicia sesión para sincronizar');
      return;
    }
    this.cloudSync.setStatus('offline', 'Sincronizando...');
    await this.initCloudSync();
  }

  openAuthModal(tab: AuthModalTab = 'login'): void {
    this.closeModals();
    this.authModalTab.set(tab);
    this.authModalOpen.set(true);
  }

  async completeAuthSync(): Promise<void> {
    this.closeModals();
    this.cloudSync.setStatus('offline', 'Sincronizando tu calendario...');
    await this.initCloudSync();
    this.goToday();
  }

  async handleAuthCallbackFromUrl(): Promise<void> {
    const url = new URL(window.location.href);
    const magicToken = url.searchParams.get('magic_token')?.trim() || '';
    const hashParams = new URLSearchParams(url.hash.replace(/^#/, ''));
    const authToken = hashParams.get('auth_token')?.trim() || '';
    const authError = hashParams.get('auth_error')?.trim() || '';

    if (!magicToken && !authToken && !authError) {
      return;
    }

    url.searchParams.delete('magic_token');
    hashParams.delete('auth_token');
    hashParams.delete('auth_error');
    const cleanSearch = url.searchParams.toString();
    const cleanHash = hashParams.toString();
    const cleanUrl = `${url.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${cleanHash ? `#${cleanHash}` : ''}`;
    window.history.replaceState({}, document.title, cleanUrl);

    if (authError) {
      this.auth.pendingAuthError.set(authError);
      this.openAuthModal('login');
      return;
    }

    const apiBase = this.cloudSync.getApiBase();
    this.cloudSync.setStatus('offline', 'Verificando acceso...');

    const res = magicToken
      ? await this.auth.verifyMagicLink(magicToken, apiBase)
      : await this.auth.completeTokenSession(authToken, apiBase);

    if (!res.ok) {
      this.auth.pendingAuthError.set(res.error || 'No se pudo completar el acceso');
      this.cloudSync.setStatus('offline', 'Modo invitado · Solo guardado local');
      this.openAuthModal('login');
      return;
    }

    await this.completeAuthSync();
  }

  async completeDesktopOAuthHash(
    rawHash: string
  ): Promise<{ ok: boolean; error?: string }> {
    const hashParams = new URLSearchParams(rawHash.replace(/^#/, ''));
    const authToken = hashParams.get('auth_token')?.trim() || '';
    const authError = hashParams.get('auth_error')?.trim() || '';

    if (authError) {
      return { ok: false, error: authError };
    }
    if (!authToken) {
      return { ok: false, error: 'No se recibió el token de autenticación de Google.' };
    }

    const apiBase = this.cloudSync.getApiBase();
    this.cloudSync.setStatus('offline', 'Verificando acceso...');
    const res = await this.auth.completeTokenSession(authToken, apiBase);
    if (!res.ok) {
      this.cloudSync.setStatus('offline', 'Modo invitado · Solo guardado local');
      return { ok: false, error: res.error || 'No se pudo completar el acceso' };
    }

    await this.completeAuthSync();
    return { ok: true };
  }

  logoutAccount(): void {
    this.auth.clearSession();
    this.events.set(deepClone(DEFAULT_EVENTS));
    this.subjects.set(deepClone(DEFAULT_SUBJECTS));
    this.tasks.set(deepClone(DEFAULT_TASKS));
    this.settings.set({ ...DEFAULT_SETTINGS });
    this.persistLocalOnly();
    this.cloudSync.setStatus('offline', 'Modo invitado · Solo guardado local');
    this.closeModals();
    this.goToday();
  }

  switchView(view: NavView): void {
    this.currentView.set(view);
    if (view === 'calendario') {
      this.calLayer.set('events');
    }
  }

  setCalMode(mode: CalendarMode): void {
    this.calMode.set(mode);
  }

  setCalLayer(layer: CalendarLayer): void {
    this.calLayer.set(layer);
  }

  readonly semesterDateBounds = computed(() => {
    const start = this.semesterStartDate();
    const total = this.totalWeeks();
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + total * 7 - 1);
    return {
      startIso: dateKey(start.getFullYear(), start.getMonth() + 1, start.getDate()),
      endIso: dateKey(end.getFullYear(), end.getMonth() + 1, end.getDate()),
    };
  });

  isRecurringActiveOnDate(rec: RecurringActivity, iso: string): boolean {
    if (!rec.enabled) return false;
    const mode = rec.durationMode ?? 'forever';
    if (mode === 'forever') return true;
    if (mode === 'semester') {
      const { startIso, endIso } = this.semesterDateBounds();
      return iso >= startIso && iso <= endIso;
    }
    if (rec.startDate && iso < rec.startDate) return false;
    if (rec.endDate && iso > rec.endDate) return false;
    return true;
  }

  getRecurringSlots(rec: RecurringActivity): RecurringTimeSlot[] {
    if (Array.isArray(rec.slots) && rec.slots.length > 0) {
      return rec.slots;
    }
    return (rec.weekdays || []).map((w) => ({
      weekday: w,
      time: rec.time || '09:00',
      endTime: rec.endTime,
    }));
  }

  getResolvedDayEvent(
    year: number,
    month: number,
    day: number,
    layer: CalendarLayer = this.calLayer()
  ): CalendarEvent | null {
    const iso = dateKey(year, month, day);
    const weekday = getWeekdayIndex(year, month, day);
    const punctual = layer === 'recurring' ? null : (this.events()[iso] ?? null);
    const recurringEntries: { rec: RecurringActivity; slot: RecurringTimeSlot }[] = [];

    if (layer !== 'events') {
      this.recurring().forEach((r) => {
        if (!this.isRecurringActiveOnDate(r, iso)) return;
        this.getRecurringSlots(r).forEach((slot) => {
          if (slot.weekday === weekday) {
            recurringEntries.push({ rec: r, slot });
          }
        });
      });
    }

    if (!punctual && recurringEntries.length === 0) return null;

    const mergedAgenda: AgendaItem[] = [];
    if (punctual?.agenda) {
      punctual.agenda.forEach((item, idx) => {
        mergedAgenda.push({
          ...item,
          eventType: punctual.type,
          eventIdx: idx,
        });
      });
    }

    recurringEntries.forEach(({ rec, slot }) => {
      mergedAgenda.push({
        time: slot.time,
        endTime: slot.endTime,
        title: rec.title,
        sub: rec.sub,
        recurringId: rec.id,
        category: rec.category,
        modality: rec.modality,
        eventType: rec.type,
      });
    });

    mergedAgenda.sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));
    const first = mergedAgenda[0];

    return {
      chip: punctual && layer === 'events' ? punctual.chip : (first?.title ?? punctual?.chip ?? ''),
      type: punctual && layer === 'events' ? punctual.type : (first?.eventType ?? punctual?.type ?? 'cyan'),
      milestone: punctual?.milestone,
      meta: punctual?.meta,
      agenda: mergedAgenda,
    };
  }

  private buildResolvedMonthEvents(
    year: number,
    month: number,
    layer: CalendarLayer
  ): EventsMap {
    if (layer === 'events') return this.events();
    const daysInMonth = new Date(year, month, 0).getDate();
    const out: EventsMap = {};
    for (let d = 1; d <= daysInMonth; d++) {
      const resolved = this.getResolvedDayEvent(year, month, d, layer);
      if (resolved) {
        out[dateKey(year, month, d)] = resolved;
      }
    }
    return out;
  }

  setTaskFilter(filter: TaskFilter): void {
    this.taskFilter.set(filter);
  }

  setHoveredDay(day: number | null): void {
    this.hoveredDay.set(day);
  }

  selectDay(day: number): void {
    this.selectedDay.set(day);
  }

  navigateCalendar(delta: number): void {
    if (this.calMode() === 'semana') {
      const dt = new Date(this.currentYear(), this.currentMonth() - 1, this.selectedDay() + delta * 7);
      this.currentYear.set(dt.getFullYear());
      this.currentMonth.set(dt.getMonth() + 1);
      this.selectedDay.set(dt.getDate());
      this.hoveredDay.set(null);
      return;
    }

    let nextMonth = this.currentMonth() + delta;
    let nextYear = this.currentYear();
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear--;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear++;
    }
    const maxDay = new Date(nextYear, nextMonth, 0).getDate();
    this.currentYear.set(nextYear);
    this.currentMonth.set(nextMonth);
    this.selectedDay.set(Math.min(this.selectedDay(), maxDay));
    this.hoveredDay.set(null);
  }

  goToday(): void {
    const t = this.today();
    this.currentYear.set(t.year);
    this.currentMonth.set(t.month);
    this.selectedDay.set(t.day);
    this.hoveredDay.set(null);
  }

  jumpToDate(year: number, month: number, day: number, stayInWeek = false): void {
    this.currentYear.set(year);
    this.currentMonth.set(month);
    this.selectedDay.set(day);
    this.hoveredDay.set(null);
    if (this.currentView() !== 'calendario') {
      this.currentView.set('calendario');
    }
    if (!(stayInWeek && this.calMode() === 'semana')) {
      this.calMode.set('mes');
    }
  }

  openEventsManager(): void {
    this.closeModals();
    this.eventsManagerFocusDate.set(null);
    this.eventsManagerOpen.set(true);
  }

  openEventsManagerForDay(iso: string): void {
    this.closeModals();
    this.eventsManagerFocusDate.set(iso);
    this.eventsManagerOpen.set(true);
  }

  openEventModal(prefill: EventModalPrefill = {}): void {
    this.eventsManagerOpen.set(false);
    this.editingEventRef.set(null);
    this.editingRecurringId.set(null);
    const defaultRecurring =
      prefill.isRecurring !== undefined ? prefill.isRecurring : this.calLayer() === 'recurring';
    const targetDate =
      prefill.date || dateKey(this.currentYear(), this.currentMonth(), this.selectedDay());
    const [y, m, d] = targetDate.split('-').map(Number);
    const defaultWeekday = getWeekdayIndex(y || this.currentYear(), m || this.currentMonth(), d || this.selectedDay());

    const initialWeekdays = prefill.weekdays?.length ? [...prefill.weekdays] : [defaultWeekday];
    const initialSlots: RecurringTimeSlot[] = prefill.slots?.length
      ? prefill.slots.map((s) => ({ ...s }))
      : initialWeekdays.map((w) => ({
          weekday: w,
          time: prefill.time || '09:00',
          endTime: prefill.endTime || '10:30',
        }));

    this.eventModalPrefill.set({
      title: prefill.title || '',
      date: targetDate,
      time: prefill.time || '09:00',
      endTime: prefill.endTime || '10:30',
      sub: prefill.sub || '',
      type: prefill.type || 'cyan',
      milestone: Boolean(prefill.milestone),
      isRecurring: defaultRecurring,
      category: prefill.category || 'clase',
      modality: prefill.modality || 'presencial',
      weekdays: initialWeekdays,
      slots: initialSlots,
      durationMode: prefill.durationMode || 'forever',
      startDate: prefill.startDate || targetDate,
      endDate: prefill.endDate || this.semesterDateBounds().endIso,
    });
    this.eventModalOpen.set(true);
  }

  editRecurringActivity(id: string): void {
    const rec = this.recurring().find((r) => r.id === id);
    if (!rec) return;

    this.eventsManagerOpen.set(false);
    this.editingEventRef.set(null);
    this.editingRecurringId.set(rec.id);
    const resolvedSlots = this.getRecurringSlots(rec).map((s) => ({ ...s }));
    this.eventModalPrefill.set({
      title: rec.title,
      date: dateKey(this.currentYear(), this.currentMonth(), this.selectedDay()),
      time: resolvedSlots[0]?.time || rec.time,
      endTime: resolvedSlots[0]?.endTime || rec.endTime || '',
      sub: rec.sub,
      type: rec.type,
      milestone: false,
      isRecurring: true,
      recurringId: rec.id,
      category: rec.category,
      modality: rec.modality,
      weekdays: Array.from(new Set(resolvedSlots.map((s) => s.weekday))),
      slots: resolvedSlots,
      durationMode: rec.durationMode ?? 'forever',
      startDate: rec.startDate || this.semesterDateBounds().startIso,
      endDate: rec.endDate || '',
    });
    this.eventModalOpen.set(true);
  }

  saveRecurringActivity(form: {
    title: string;
    category: RecurringCategory;
    modality: ActivityModality;
    weekdays?: number[];
    time?: string;
    endTime?: string;
    slots?: RecurringTimeSlot[];
    sub: string;
    type: EventAccentType;
    durationMode?: RecurringDurationMode;
    startDate?: string;
    endDate?: string;
  }): void {
    const title = form.title.trim();
    const cleanSlots: RecurringTimeSlot[] = (
      form.slots?.length
        ? form.slots
        : (form.weekdays || []).map((w) => ({
            weekday: w,
            time: form.time || '09:00',
            endTime: form.endTime?.trim() || undefined,
          }))
    )
      .filter((s) => s.weekday >= 0 && s.weekday <= 6 && Boolean(s.time))
      .map((s) => ({
        weekday: s.weekday,
        time: s.time,
        endTime: s.endTime?.trim() || undefined,
      }))
      .sort((a, b) => a.weekday - b.weekday || a.time.localeCompare(b.time));

    if (!title || cleanSlots.length === 0) return;

    const weekdays = Array.from(new Set(cleanSlots.map((s) => s.weekday))).sort((a, b) => a - b);
    const editId = this.editingRecurringId();
    const cleanSub =
      form.sub.trim() ||
      (form.modality === 'virtual' ? 'Curso virtual' : form.category === 'trabajo' ? 'Jornada laboral' : 'Presencial');
    const durationMode: RecurringDurationMode = form.durationMode || 'forever';
    const startDate = durationMode === 'range' ? (form.startDate?.trim() || undefined) : undefined;
    const endDate = durationMode === 'range' ? (form.endDate?.trim() || undefined) : undefined;

    const payload: RecurringActivity = {
      id: editId || `rec-${Date.now()}`,
      title,
      category: form.category || 'clase',
      modality: form.modality || 'presencial',
      weekdays,
      time: cleanSlots[0].time,
      endTime: cleanSlots[0].endTime,
      slots: cleanSlots,
      sub: cleanSub,
      type: form.type || 'cyan',
      enabled: true,
      durationMode,
      startDate,
      endDate,
    };

    if (editId) {
      this.recurring.update((list) => list.map((r) => (r.id === editId ? { ...r, ...payload } : r)));
    } else {
      this.recurring.update((list) => [...list, payload]);
    }

    if (this.currentView() === 'calendario' && this.calLayer() === 'events') {
      this.calLayer.set('recurring');
    }

    this.persistAll();
    this.closeModals();
  }

  deleteRecurringActivity(id: string): void {
    this.recurring.update((list) => list.filter((r) => r.id !== id));
    this.persistAll();
  }

  toggleRecurringActivity(id: string): void {
    this.recurring.update((list) =>
      list.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r))
    );
    this.persistAll();
  }

  editEventItem(iso: string, idx: number): void {
    const ev = this.events()[iso];
    const item = ev?.agenda?.[idx];
    if (!ev || !item) return;

    this.eventsManagerOpen.set(false);
    this.editingEventRef.set({ iso, idx });
    this.eventModalPrefill.set({
      title: item.title || '',
      date: iso,
      time: item.time || '09:00',
      sub: item.sub || '',
      type: ev.type || 'cyan',
      milestone: Boolean(ev.milestone),
    });
    this.eventModalOpen.set(true);
  }

  requestDeleteEventItem(iso: string, idx: number): void {
    const ev = this.events()[iso];
    const item = ev?.agenda?.[idx];
    if (!ev || !item) return;

    const [y, m, d] = iso.split('-').map(Number);
    const monthLabel = MONTH_SHORT[(m || 1) - 1] || '';
    this.pendingDeleteEvent.set({
      iso,
      idx,
      title: item.title || ev.chip || 'Evento',
      time: item.time || '09:00',
      dateLabel: `${d} ${monthLabel} ${y}`,
    });
  }

  cancelDeleteEventItem(): void {
    this.pendingDeleteEvent.set(null);
  }

  confirmDeleteEventItem(): void {
    const pending = this.pendingDeleteEvent();
    if (!pending) return;
    this.deleteEventItem(pending.iso, pending.idx);
    this.pendingDeleteEvent.set(null);
  }

  saveEvent(form: {
    title: string;
    date: string;
    time: string;
    sub: string;
    type: EventAccentType;
    milestone: boolean;
  }): void {
    const title = form.title.trim();
    const iso = form.date;
    if (!title || !iso) return;

    const time = form.time || '09:00';
    const sub = form.sub.trim();
    const type = form.type || 'cyan';
    const isMilestone = Boolean(form.milestone);

    const nextEvents = deepClone(this.events());
    const editRef = this.editingEventRef();

    if (editRef) {
      const oldEv = nextEvents[editRef.iso];
      if (oldEv?.agenda) {
        oldEv.agenda.splice(editRef.idx, 1);
        if (oldEv.agenda.length === 0) {
          delete nextEvents[editRef.iso];
        } else {
          oldEv.chip = oldEv.agenda[0].title;
        }
      }
    }

    const [y, m, d] = iso.split('-').map(Number);
    const existing = nextEvents[iso];
    if (existing) {
      existing.agenda = existing.agenda || [];
      existing.agenda.push({ time, title, sub });
      existing.agenda.sort((a, b) => String(a.time).localeCompare(String(b.time)));
      existing.chip = existing.agenda[0].title;
      existing.type = type;
      existing.milestone = isMilestone;
    } else {
      nextEvents[iso] = {
        chip: title,
        type,
        milestone: isMilestone,
        meta: sub ? `${d} ${MONTH_SHORT[m - 1]} · ${sub}` : `${d} ${MONTH_SHORT[m - 1]}`,
        agenda: [{ time, title, sub }],
      };
    }

    this.events.set(nextEvents);
    this.persistAll();
    this.closeModals();
    this.currentYear.set(y);
    this.currentMonth.set(m);
    this.selectedDay.set(d);
    this.hoveredDay.set(null);
  }

  deleteEventItem(iso: string, idx: number): void {
    const nextEvents = deepClone(this.events());
    const ev = nextEvents[iso];
    if (!ev?.agenda) return;

    ev.agenda.splice(idx, 1);
    if (ev.agenda.length === 0) {
      delete nextEvents[iso];
    } else {
      ev.chip = ev.agenda[0].title;
    }

    this.events.set(nextEvents);
    this.persistAll();
  }

  openSubjectModal(editIndex: number | null = null): void {
    this.editingSubjectIdx.set(editIndex);
    this.subjectModalOpen.set(true);
  }

  saveSubject(form: {
    code: string;
    name: string;
    prof: string;
    type: AccentType;
    schedule: string;
    progress?: number;
  }): void {
    const code = form.code.trim().toUpperCase();
    const name = form.name.trim();
    if (!code || !name) return;

    const prof = form.prof.trim() || 'Por asignar';
    const type = form.type || 'cyan';
    const rawSlots = form.schedule.trim();
    const slots = rawSlots
      ? rawSlots
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : ['Por definir'];

    const nextSubjects = deepClone(this.subjects());
    const idx = this.editingSubjectIdx();
    const cleanProgress =
      form.progress !== undefined
        ? Math.max(0, Math.min(100, Number(form.progress) || 0))
        : undefined;

    if (idx !== null && nextSubjects[idx]) {
      nextSubjects[idx] = Object.assign({}, nextSubjects[idx], {
        code,
        name,
        prof,
        type,
        slots,
        ...(cleanProgress !== undefined ? { progress: cleanProgress } : {}),
      });
    } else {
      nextSubjects.push({
        code,
        name,
        prof,
        type,
        slots,
        next: 'Sin evaluaciones',
        progress: cleanProgress ?? 0,
      });
    }

    this.subjects.set(nextSubjects);
    this.persistAll();
    this.closeModals();
  }

  deleteSubject(idx: number): void {
    this.subjects.update((list) => list.filter((_, i) => i !== idx));
    this.persistAll();
  }

  openTaskModal(taskId: string): void {
    this.editingTaskId.set(taskId);
  }

  updateTask(
    id: string,
    patch: { title: string; subject: string; due: string; urgent: boolean }
  ): void {
    const cleanTitle = patch.title.trim();
    if (!cleanTitle) return;
    this.tasks.update((list) =>
      list.map((t) =>
        t.id === id
          ? {
              ...t,
              title: cleanTitle,
              subject: patch.subject || t.subject,
              due: patch.due.trim() || 'Sin fecha',
              urgent: Boolean(patch.urgent),
            }
          : t
      )
    );
    this.persistAll();
    this.editingTaskId.set(null);
  }

  addTask(title: string, subjectValue: string, due: string): void {
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    const [subject, type, kind] = subjectValue.split('|');

    const nextTask: AcademicTask = {
      id: `t${Date.now()}`,
      title: cleanTitle,
      subject: subject || 'General',
      sub: 'Tarea académica',
      type: (type as AccentType) || 'cyan',
      kind: (kind as TaskKind) || 'delivery',
      due: due.trim() || 'Próximo',
      urgent: false,
      done: false,
    };

    this.tasks.update((list) => [nextTask, ...list]);
    this.persistAll();
  }

  toggleTaskDone(id: string): void {
    this.tasks.update((list) =>
      list.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
    );
    this.persistAll();
  }

  deleteTask(id: string): void {
    this.tasks.update((list) => list.filter((t) => t.id !== id));
    this.persistAll();
  }

  openSettingsModal(): void {
    this.settingsModalOpen.set(true);
  }

  saveSettings(form: {
    semesterName: string;
    semesterStart: string;
    totalWeeks: number;
    useRealToday: boolean;
  }): void {
    this.settings.set({
      semesterName: form.semesterName.trim() || 'Semestre 02',
      semesterStart: form.semesterStart || '2026-09-28',
      totalWeeks: Math.max(8, Math.min(26, Number(form.totalWeeks) || 18)),
      useRealToday: Boolean(form.useRealToday),
    });
    this.persistAll();
    this.closeModals();
    this.goToday();
  }

  openResetModal(): void {
    this.resetModalOpen.set(true);
  }

  closeResetModal(): void {
    this.resetModalOpen.set(false);
  }

  confirmResetCalendar(): void {
    this.events.set({});
    this.recurring.set([]);
    this.subjects.set([]);
    this.tasks.set([]);
    this.settings.update((s) => ({ ...s, useRealToday: true }));
    this.persistAll();
    this.closeModals();
    this.goToday();
  }

  restoreDemoData(): void {
    this.events.set(deepClone(DEFAULT_EVENTS));
    this.recurring.set(deepClone(DEFAULT_RECURRING));
    this.subjects.set(deepClone(DEFAULT_SUBJECTS));
    this.tasks.set(deepClone(DEFAULT_TASKS));
    this.settings.set({ ...DEFAULT_SETTINGS });
    this.persistAll();
    this.closeModals();
    this.goToday();
  }

  exportCalendarICS(): void {
    const content = buildIcsContent(this.events());
    const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'p3-calendar.ics';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  closeModals(): void {
    this.eventModalOpen.set(false);
    this.subjectModalOpen.set(false);
    this.settingsModalOpen.set(false);
    this.authModalOpen.set(false);
    this.onboardingModalOpen.set(false);
    this.resetModalOpen.set(false);
    this.eventsManagerOpen.set(false);
    this.eventsManagerFocusDate.set(null);
    this.pendingDeleteEvent.set(null);
    this.editingEventRef.set(null);
    this.editingRecurringId.set(null);
    this.editingSubjectIdx.set(null);
    this.editingTaskId.set(null);
  }
}
