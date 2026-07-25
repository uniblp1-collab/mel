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

export interface Workout extends Syncable {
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
  createdAt: string;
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
  id: string; // всегда 'token'
  accessToken: string;
  expiresAt: string; // ISO datetime
}

/** Служебные метаданные синхронизации. */
export interface SyncMeta {
  id: string; // всегда 'main'
  lastSyncedAt: string | null;
  deviceId: string;
}

export interface Photo {
  id: string;
  blob: Blob;
  createdAt: string;
}

export interface Settings {
  id: string;
  units: 'kg' | 'lb';
  sex: 'male' | 'female';
  theme: 'dark' | 'light';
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
