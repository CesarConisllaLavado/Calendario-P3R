import { Injectable, computed, inject, signal } from '@angular/core';
import {
  ACCENT_COLOR_MAP,
  DEFAULT_EVENTS,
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
  AppSettings,
  AuthModalTab,
  CalendarMode,
  CalendarStatePayload,
  EditingEventRef,
  EventAccentType,
  EventModalPrefill,
  EventsMap,
  NavView,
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
  readonly taskFilter = signal<TaskFilter>('all');
  readonly appScale = signal<number>(1);

  readonly eventModalOpen = signal<boolean>(false);
  readonly eventModalPrefill = signal<EventModalPrefill | null>(null);
  readonly editingEventRef = signal<EditingEventRef | null>(null);

  readonly subjectModalOpen = signal<boolean>(false);
  readonly editingSubjectIdx = signal<number | null>(null);

  readonly settingsModalOpen = signal<boolean>(false);
  readonly authModalOpen = signal<boolean>(false);
  readonly authModalTab = signal<AuthModalTab>('login');
  readonly onboardingModalOpen = signal<boolean>(false);
  readonly resetModalOpen = signal<boolean>(false);
  readonly eventsManagerOpen = signal<boolean>(false);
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
    if (view === 'materias') return 'MATERIAS';
    if (view === 'pendientes') return 'PENDIENTES';
    if (view === 'semestre') return 'SEMESTRE';
    return this.currentMonthName();
  });

  readonly monthWeeks = computed(() =>
    getMonthWeeks(
      this.currentYear(),
      this.currentMonth(),
      this.today(),
      this.semesterStartDate(),
      this.totalWeeks(),
      this.events()
    ).filter((w) => !w.allOutside)
  );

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

  readonly activeDayEvent = computed(() => this.events()[this.activeDateIso()] ?? null);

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
          meta,
          shortDate: meta.split('·')[0].trim(),
          dotColor: ACCENT_COLOR_MAP[val.type] || '#3af4fd',
        };
      })
      .filter((u) => u.date > current)
      .sort((a, b) => a.date.getTime() - b.date.getTime());
  });

  readonly nextMilestoneForActiveDay = computed(() => {
    const current = new Date(this.currentYear(), this.currentMonth() - 1, this.activeDay());
    const next = this.upcomingForActiveDay()[0] ?? {
      date: current,
      name: 'Examen final',
      meta: '10 dic · Auditorio A',
    };
    const diff = Math.max(0, Math.round((next.date.getTime() - current.getTime()) / 86400000));
    return {
      daysStr: String(diff).padStart(2, '0'),
      kicker: diff === 1 ? 'DÍA RESTANTE' : 'DÍAS RESTANTES',
      name: next.name,
      meta: next.meta,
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
      rangeLabel: `${start.getDate()} ${MONTH_SHORT[start.getMonth()]} ${start.getFullYear()} — ${endDate.getDate()} ${MONTH_SHORT[endDate.getMonth()]} ${endDate.getFullYear()}`,
      hudLabel: `${this.settings().semesterName} · Sem. ${clampedWk}/${total}`,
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
        const badge = isPast
          ? 'COMPLETADO'
          : diff === 0
            ? 'HOY'
            : `EN ${String(diff).padStart(2, '0')} DÍAS`;
        return {
          y,
          m,
          d,
          date: dt,
          name: val.chip,
          meta: val.meta || `${d} ${MONTH_SHORT[m - 1]}`,
          isPast,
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
    if (this.auth.isAuthenticated()) {
      void this.initCloudSync();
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
      subjects: this.subjects(),
      tasks: this.tasks(),
      settings: this.settings(),
    };
  }

  private persistLocalOnly(): void {
    try {
      localStorage.setItem(STORAGE_KEYS.events, JSON.stringify(this.events()));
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
  }

  setCalMode(mode: CalendarMode): void {
    this.calMode.set(mode);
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
    this.eventsManagerOpen.set(true);
  }

  openEventModal(prefill: EventModalPrefill = {}): void {
    this.eventsManagerOpen.set(false);
    this.editingEventRef.set(null);
    this.eventModalPrefill.set({
      title: prefill.title || '',
      date: prefill.date || dateKey(this.currentYear(), this.currentMonth(), this.selectedDay()),
      time: prefill.time || '09:00',
      sub: prefill.sub || '',
      type: prefill.type || 'cyan',
      milestone: Boolean(prefill.milestone),
    });
    this.eventModalOpen.set(true);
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
    const sub = form.sub.trim() || 'Evento académico';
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
        meta: `${d} ${MONTH_SHORT[m - 1]} · ${sub}`,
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
      : ['POR DEFINIR'];

    const nextSubjects = deepClone(this.subjects());
    const idx = this.editingSubjectIdx();

    if (idx !== null && nextSubjects[idx]) {
      nextSubjects[idx] = Object.assign({}, nextSubjects[idx], { code, name, prof, type, slots });
    } else {
      nextSubjects.push({ code, name, prof, type, slots, next: 'Sin evaluaciones', progress: 28 });
    }

    this.subjects.set(nextSubjects);
    this.persistAll();
    this.closeModals();
  }

  deleteSubject(idx: number): void {
    this.subjects.update((list) => list.filter((_, i) => i !== idx));
    this.persistAll();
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
    this.subjects.set([]);
    this.tasks.set([]);
    this.settings.update((s) => ({ ...s, useRealToday: true }));
    this.persistAll();
    this.closeModals();
    this.goToday();
  }

  restoreDemoData(): void {
    this.events.set(deepClone(DEFAULT_EVENTS));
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
    this.pendingDeleteEvent.set(null);
    this.editingEventRef.set(null);
    this.editingSubjectIdx.set(null);
  }
}
