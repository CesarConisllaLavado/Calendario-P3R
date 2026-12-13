export type AccentType = 'cyan' | 'crimson' | 'amber' | 'royal' | 'magenta';
export type EventAccentType = 'cyan' | 'crimson' | 'amber' | 'royal';
export type NavView = 'calendario' | 'materias' | 'pendientes' | 'semestre';
export type CalendarMode = 'mes' | 'semana';
export type TaskFilter = 'all' | 'exam' | 'delivery' | 'done';
export type TaskKind = 'exam' | 'delivery';
export type SyncMode = 'ok' | 'offline' | 'error';
export type AuthModalTab = 'login' | 'register';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

export interface AuthSession {
  token: string;
  user: AuthUser;
}

export interface AuthResponse {
  ok?: boolean;
  token?: string;
  user?: AuthUser;
  error?: string;
}

export interface AgendaItem {
  time: string;
  title: string;
  sub: string;
}

export interface CalendarEvent {
  chip: string;
  type: EventAccentType;
  milestone?: boolean;
  meta?: string;
  agenda: AgendaItem[];
}

export type EventsMap = Record<string, CalendarEvent>;

export interface Subject {
  id?: string;
  code: string;
  name: string;
  prof: string;
  type: AccentType;
  slots: string[];
  next: string;
  progress: number;
}

export interface AcademicTask {
  id: string;
  title: string;
  subject: string;
  sub: string;
  type: AccentType;
  kind: TaskKind;
  due: string;
  urgent: boolean;
  done: boolean;
}

export interface AppSettings {
  semesterName: string;
  semesterStart: string;
  totalWeeks: number;
  useRealToday: boolean;
}

export interface SyncConfig {
  apiUrl: string;
}

export interface SyncStatus {
  mode: SyncMode;
  text: string;
}

export interface CalendarStatePayload {
  events: EventsMap;
  subjects: Subject[];
  tasks: AcademicTask[];
  settings: AppSettings;
}

export interface RemoteStateResponse extends Partial<CalendarStatePayload> {
  ok?: boolean;
  initialized?: boolean;
  storage?: string;
}

export interface EventModalPrefill {
  title?: string;
  date?: string;
  time?: string;
  sub?: string;
  type?: EventAccentType;
  milestone?: boolean;
}

export interface EditingEventRef {
  iso: string;
  idx: number;
}

export interface MonthDayCell {
  d: number;
  out: boolean;
  colIdx: number;
  iso: string | null;
  isSat: boolean;
  isSun: boolean;
  isToday: boolean;
  event: CalendarEvent | null;
}

export interface MonthWeekRow {
  label: string;
  semWeek: number;
  active: boolean;
  allOutside: boolean;
  days: MonthDayCell[];
}

export interface UpcomingItem {
  iso: string;
  date: Date;
  name: string;
  type: EventAccentType;
  meta: string;
  shortDate: string;
  dotColor: string;
}

export interface SemesterMilestone {
  y: number;
  m: number;
  d: number;
  date: Date;
  name: string;
  meta: string;
  isPast: boolean;
  badge: string;
}

export interface SemesterWeekTile {
  wk: number;
  year: number;
  month: number;
  day: number;
  labelDate: string;
  isDone: boolean;
  isCurrent: boolean;
  hasHito: boolean;
}

export interface ClockSnapshot {
  hours: number;
  minutes: number;
  hoursStr: string;
  minutesStr: string;
  borderOffset: number;
}
