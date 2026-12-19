import {
  AcademicTask,
  AppSettings,
  EventsMap,
  NavView,
  RecurringActivity,
  Subject,
} from '../models/calendar.models';

export const MONTH_NAMES: readonly string[] = [
  'ENERO',
  'FEBRERO',
  'MARZO',
  'ABRIL',
  'MAYO',
  'JUNIO',
  'JULIO',
  'AGOSTO',
  'SEPTIEMBRE',
  'OCTUBRE',
  'NOVIEMBRE',
  'DICIEMBRE',
];

export const MONTH_SHORT: readonly string[] = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

export const WEEKDAYS_FULL: readonly string[] = [
  'LUNES',
  'MARTES',
  'MIÉRCOLES',
  'JUEVES',
  'VIERNES',
  'SÁBADO',
  'DOMINGO',
];

export const WEEKDAYS_ABBR: readonly string[] = [
  'LUN',
  'MAR',
  'MIÉ',
  'JUE',
  'VIE',
  'SÁB',
  'DOM',
];

export const NAV_ITEMS: readonly { id: NavView; label: string }[] = [
  { id: 'calendario', label: 'Calendario' },
  { id: 'horario', label: 'Horario' },
  { id: 'materias', label: 'Mis materias' },
  { id: 'pendientes', label: 'Pendientes' },
  { id: 'semestre', label: 'Semestre' },
];

export const ACCENT_COLOR_MAP: Record<string, string> = {
  crimson: '#ff5c7a',
  amber: '#fef047',
  cyan: '#3af4fd',
  royal: '#4e95ff',
  magenta: '#f844d9',
};

export const DEFAULT_API_URL = 'https://p3-r-calendario-backend.vercel.app';

export const STORAGE_KEYS = {
  events: 'p3cal_events_v1',
  recurring: 'p3cal_recurring_v1',
  subjects: 'p3cal_subjects_v1',
  tasks: 'p3cal_tasks_v1',
  settings: 'p3cal_settings_v1',
  sync: 'p3cal_sync_v1',
  auth: 'p3cal_auth_v1',
  nudgeDismissed: 'p3cal_guest_nudge_v1',
} as const;

export const DEFAULT_SETTINGS: AppSettings = {
  semesterName: 'Semestre 02',
  semesterStart: '2026-09-28',
  totalWeeks: 18,
  useRealToday: false,
};

export const DEFAULT_EVENTS: EventsMap = {
  '2026-10-14': {
    chip: 'Parcial de cálculo',
    type: 'crimson',
    milestone: true,
    meta: '14 oct · Auditorio B',
    agenda: [
      { time: '08:00', title: 'Parcial de cálculo', sub: 'Auditorio B · Tema 1–4' },
      { time: '14:00', title: 'Laboratorio', sub: 'Edificio C · Sala 102' },
    ],
  },
  '2026-10-22': {
    chip: 'Entrega de proyecto',
    type: 'amber',
    meta: '22 oct · Plataforma',
    agenda: [
      { time: '10:00', title: 'Entrega de proyecto', sub: 'Plataforma virtual · v1.0' },
      { time: '16:00', title: 'Revisión grupal', sub: 'Biblioteca · Cubículo 4' },
    ],
  },
  '2026-10-27': {
    chip: 'Álgebra · 09:00',
    type: 'cyan',
    agenda: [
      { time: '09:00', title: 'Álgebra', sub: 'Aula 204' },
      { time: '11:00', title: 'Diseño', sub: 'Taller 3' },
    ],
  },
  '2026-10-30': {
    chip: 'Ensayo final',
    type: 'royal',
    meta: '30 oct · Humanidades',
    agenda: [{ time: '12:00', title: 'Ensayo final', sub: 'Humanidades · Entrega PDF' }],
  },
  '2026-11-12': {
    chip: 'Parcial 2 · Álgebra',
    type: 'crimson',
    milestone: true,
    meta: '12 nov · Aula 204',
    agenda: [
      { time: '09:00', title: 'Parcial 2 · Álgebra', sub: 'Aula 204 · Matrices y vectores' },
    ],
  },
  '2026-11-24': {
    chip: 'Entrega diseño',
    type: 'amber',
    meta: '24 nov · Taller 3',
    agenda: [{ time: '11:00', title: 'Entrega diseño', sub: 'Taller 3 · Prototipo final' }],
  },
  '2026-12-10': {
    chip: 'Examen final',
    type: 'crimson',
    milestone: true,
    meta: '10 dic · Auditorio A',
    agenda: [
      { time: '09:00', title: 'Examen final · Cálculo', sub: 'Auditorio A · Integrales' },
    ],
  },
};

export const DEFAULT_RECURRING: RecurringActivity[] = [
  {
    id: 'rec-calc',
    title: 'Cálculo II',
    category: 'clase',
    modality: 'presencial',
    weekdays: [0, 2], // Lun, Mié
    time: '08:00',
    endTime: '10:00',
    sub: 'Auditorio B · Presencial',
    type: 'crimson',
    enabled: true,
    durationMode: 'semester',
  },
  {
    id: 'rec-alg',
    title: 'Álgebra Lineal',
    category: 'clase',
    modality: 'presencial',
    weekdays: [1, 3], // Mar, Jue
    time: '09:00',
    endTime: '11:00',
    sub: 'Aula 204 · Presencial',
    type: 'cyan',
    enabled: true,
    durationMode: 'semester',
  },
  {
    id: 'rec-work',
    title: 'Turno de trabajo',
    category: 'trabajo',
    modality: 'presencial',
    weekdays: [0, 2, 4], // Lun, Mié, Vie
    time: '15:00',
    endTime: '19:00',
    sub: 'Oficina Central · Presencial',
    type: 'amber',
    enabled: true,
    durationMode: 'forever',
  },
  {
    id: 'rec-virtual',
    title: 'Inglés Técnico',
    category: 'clase',
    modality: 'virtual',
    weekdays: [1, 4], // Mar, Vie
    time: '18:00',
    endTime: '19:30',
    sub: 'Zoom · Curso virtual',
    type: 'royal',
    enabled: true,
    durationMode: 'semester',
  },
];

export const DEFAULT_SUBJECTS: Subject[] = [
  {
    code: 'MAT-201',
    name: 'Cálculo II',
    prof: 'Prof. Herrera · Auditorio B',
    type: 'crimson',
    slots: ['LUN 08:00', 'MIÉ 08:00'],
    next: 'Examen final · 10 dic',
    progress: 62,
  },
  {
    code: 'MAT-204',
    name: 'Álgebra Lineal',
    prof: 'Prof. Morales · Aula 204',
    type: 'cyan',
    slots: ['MAR 09:00', 'JUE 09:00'],
    next: 'Parcial 2 · 12 nov',
    progress: 54,
  },
  {
    code: 'DIS-112',
    name: 'Diseño Visual',
    prof: 'Prof. Tanaka · Taller 3',
    type: 'amber',
    slots: ['MAR 11:00', 'VIE 11:00'],
    next: 'Entrega final · 24 nov',
    progress: 70,
  },
  {
    code: 'HUM-105',
    name: 'Humanidades',
    prof: 'Prof. Reyes · Sala 108',
    type: 'royal',
    slots: ['MIÉ 12:00', 'VIE 12:00'],
    next: 'Ensayo final · 30 oct',
    progress: 78,
  },
  {
    code: 'FIS-202',
    name: 'Física Aplicada',
    prof: 'Prof. Castro · Edificio C',
    type: 'magenta',
    slots: ['LUN 14:00', 'MIÉ 14:00'],
    next: 'Lab. Óptica · 05 nov',
    progress: 45,
  },
];

export const DEFAULT_TASKS: AcademicTask[] = [
  {
    id: 't1',
    title: 'Terminar redacción de Ensayo final',
    subject: 'Humanidades',
    sub: 'Entrega PDF · Plataforma',
    type: 'royal',
    kind: 'delivery',
    due: 'En 3 días',
    urgent: true,
    done: false,
  },
  {
    id: 't2',
    title: 'Repasar guía de matrices y vectores',
    subject: 'Álgebra Lineal',
    sub: 'Parcial 2 · Aula 204',
    type: 'crimson',
    kind: 'exam',
    due: '12 nov',
    urgent: false,
    done: false,
  },
  {
    id: 't3',
    title: 'Ajustar prototipo final interactivo',
    subject: 'Diseño Visual',
    sub: 'Taller 3 · Revisión',
    type: 'amber',
    kind: 'delivery',
    due: '24 nov',
    urgent: false,
    done: false,
  },
  {
    id: 't4',
    title: 'Resolver serie de ejercicios de integrales',
    subject: 'Cálculo II',
    sub: 'Tema 5–6 · Auditorio B',
    type: 'crimson',
    kind: 'exam',
    due: '10 dic',
    urgent: false,
    done: false,
  },
  {
    id: 't5',
    title: 'Subir entrega v1.0 de proyecto',
    subject: 'Diseño Visual',
    sub: 'Plataforma virtual',
    type: 'amber',
    kind: 'delivery',
    due: '22 oct',
    urgent: false,
    done: true,
  },
  {
    id: 't6',
    title: 'Estudiar temas 1–4 de Cálculo',
    subject: 'Cálculo II',
    sub: 'Parcial 1 · Auditorio B',
    type: 'crimson',
    kind: 'exam',
    due: '14 oct',
    urgent: false,
    done: true,
  },
];
