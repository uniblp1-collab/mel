export type WodFormat =
  | 'ForTime'
  | 'AMRAP'
  | 'EMOM'
  | 'RFT'
  | 'Chipper'
  | 'Strength'
  | 'Other';

export type ResultType = 'time' | 'rounds_reps' | 'weight_reps' | 'emom_minutes' | 'max_reps';

export type Scaling = 'rx' | 'scaled';

export type WodCategory = 'girls' | 'hero' | 'open' | 'custom';

export type MovementCategory = 'gymnastics' | 'weightlifting' | 'monostructural';

export type TrackTag = 'metcon' | 'strength' | 'gymnastics' | 'custom';

export interface Result {
  timeSeconds?: number;
  rounds?: number;
  reps?: number;
  weightKg?: number;
  emomMinutes?: number;
}

/** Общие поля синхронизируемых сущностей (SR-13). */
export interface Syncable {
  updatedAt: string; // ISO datetime, обновляется при каждой правке
  deleted: boolean; // мягкое удаление (SR-14)
}

/** Единица измерения объёма движения: повторения, метры, калории. */
export type MovementUnit = 'reps' | 'm' | 'cal';

/** Движение в составе комплекса — собирается из библиотеки движений (FR-6). */
export interface WorkoutMovement {
  movementId: string;
  nameRu: string;
  nameEn: string;
  amount?: number; // объём: повторения / метры / калории
  unit?: MovementUnit; // по умолчанию 'reps'
  weightKg?: number; // отягощение (напр. бег/ходьба с весом)
  reps?: number; // legacy — читается как amount, если amount не задан
}

export interface StrengthSet {
  // Draft only. Persist weight and reps only in workout records.
  done?: boolean;
  restUntil?: number;
  weightKg?: number;
  reps?: number;
}

export interface Workout extends Syncable {
  durationOnly?: boolean;
  blockOrder?: number;
  sessionName?: string;
  plannedSets?: number;
  parentWorkoutId?: string;
  sets?: StrengthSet[];
  id: string;
  date: string; // ISO date yyyy-MM-dd
  wodId: string | null;
  customName: string | null;
  format: WodFormat;
  resultType: ResultType;
  result: Result;
  scaling: Scaling;
  notes: string;
  rpe: number | null;
  isPR: boolean;
  prDeltaLabel: string | null;
  track: TrackTag;
  photoId: string | null;
  movements?: WorkoutMovement[]; // состав своего комплекса (необязательно)
  countsAsTraining?: boolean; // зачётная тренировка (списывает абонемент/уровень), по умолчанию true
  membershipId?: string | null; // абонемент, с которого списывается
  createdAt: string;
}

/** Посещение без записи WOD — «отметка факта» (2.3). */
export interface Attendance extends Syncable {
  id: string;
  date: string; // ISO date
  membershipId: string | null;
  note: string;
}

export type MembershipType = 'unlimited' | 'limited';

/** Абонемент (2.4). Остаток/дни считаются, не хранятся. */
export interface Membership extends Syncable {
  id: string;
  type: MembershipType;
  totalSessions: number; // для limited
  startDate: string; // ISO date
  expiryDate: string; // ISO date, редактируется вручную
  price: number | null;
  currency: string; // по умолчанию RUB
  linkedGymId: string | null;
}

export type ReminderType = 'payment' | 'event' | 'custom';

/** Напоминание/событие (2.6). Доставка — через .ics в календарь телефона. */
export interface Reminder extends Syncable {
  id: string;
  type: ReminderType;
  title: string;
  date: string; // ISO date
  recurrence: string | null; // RRULE, напр. FREQ=MONTHLY
  amount: number | null;
  currency: string | null;
  notifyDaysBefore: number;
  notes: string;
  linkedGymId: string | null;
}

/** Ступень лестницы уровней (2.5). */
export interface LevelStep {
  name: string;
  threshold: number;
  icon: string;
}

/** Конфиг уровней — редактируемая лестница + стартовый офсет сверки с залом. */
export interface LevelConfig {
  id: string; // всегда 'main'
  baselineCount: number;
  ladder: LevelStep[];
}

export interface Wod extends Syncable {
  id: string;
  name: string;
  category: WodCategory;
  description: string;
  format: WodFormat;
  resultType: ResultType;
  rxWeightMaleKg: number | null;
  rxWeightFemaleKg: number | null;
  isFavorite?: boolean;
}

export interface Movement {
  id: string;
  nameEn: string;
  nameRu: string;
  category: MovementCategory;
}

export interface OneRepMax extends Syncable {
  id: string;
  movementId: string;
  weightKg: number;
  date: string;
  estimated: boolean;
}

export interface BodyWeight extends Syncable {
  id: string;
  weightKg: number;
  date: string;
}

/** Токен доступа Яндекс.Диска — хранится только в IndexedDB (SR-21). */
export interface AuthToken {
  restorePending?: boolean;
  backupDigest?: string;
  backupVersion?: number;
  id: string; // всегда 'token'
  accessToken: string;
  expiresAt: string; // ISO datetime
}

/** Служебные метаданные синхронизации. */
export interface SyncMeta {
  welcome?: boolean;
  id: string; // всегда 'main'
  lastSyncedAt: string | null;
  deviceId: string;
}

export interface Photo {
  id: string;
  blob: Blob;
  createdAt: string;
}

export interface TimerRecord {id:string;date:string;mode:'fortime'|'amrap'|'emom'|'tabata';seconds:number;plannedSeconds:number|null;intervalSeconds?:number;rounds?:number;workSeconds?:number;restSeconds?:number;}
export interface TemplateBlock extends Pick<Workout,'wodId'|'format'|'resultType'|'scaling'|'track'|'movements'> {
  name:string;
  setCount:number;
}
export interface SessionTemplate {
  id:string;
  name:string;
  blocks:TemplateBlock[];
  count:boolean;
}
export interface StrengthGoal {
 key:string;
 label:string;
 reps:number;
 kg:number;
}

export interface Skill {
 id:string;
 name:string;
 status:'learning'|'mastered';
 date:string;
}
export interface CheckIn {
 date:string;
 sleep?:number;
 fatigue?:number;
 recovery?:number;
 note:string;
}
export interface Settings {
 athleteSkills?:Skill[];
 checkIns?:CheckIn[];
  sequences?:import('../lib/sequence').Plan[];
  plateRack?: {bar:number; pairs:number[]};
  strengthGoals?: StrengthGoal[];
  sessionTemplates?:SessionTemplate[];
  id: string;
  units: 'kg' | 'lb';
  sex: 'male' | 'female';
  theme: 'dark' | 'light' | 'system';
  weeklyGoal?: number;
  timerHistory?: TimerRecord[];
  targetWeightKg: number | null;
}

export const WOD_FORMATS: { value: WodFormat; label: string }[] = [
  { value: 'ForTime', label: 'For Time' },
  { value: 'AMRAP', label: 'AMRAP' },
  { value: 'EMOM', label: 'EMOM' },
  { value: 'RFT', label: 'RFT' },
  { value: 'Chipper', label: 'Chipper' },
  { value: 'Strength', label: 'Strength' },
  { value: 'Other', label: 'Другое' },
];

export function resultTypeForFormat(format: WodFormat): ResultType {
  switch (format) {
    case 'ForTime':
    case 'RFT':
    case 'Chipper':
      return 'time';
    case 'AMRAP':
      return 'rounds_reps';
    case 'Strength':
      return 'weight_reps';
    case 'EMOM':
      return 'emom_minutes';
    default:
      return 'time';
  }
}

export const ONE_RM_MOVEMENTS = [
  'Back Squat',
  'Front Squat',
  'Deadlift',
  'Clean',
  'Snatch',
  'Clean & Jerk',
  'Overhead Press',
  'Bench Press',
] as const;

export type OneRmMovement = (typeof ONE_RM_MOVEMENTS)[number];

export interface LogDraft {
  parentWorkoutId?: string;
  sets?: StrengthSet[];
  id: string;
  selectedWod: Wod | null;
  customName: string | null;
  movements: WorkoutMovement[];
  format: WodFormat;
  date: string;
  result: Result;
  scaling: Scaling;
  rpe: number | null;
  notes: string;
  track: TrackTag;
  photoFile: File | null;
  existingPhotoId: string | null;
  existingMembershipId: string | null;
  countsAsTraining: boolean;
}
