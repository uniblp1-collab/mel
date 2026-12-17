import type { Generated } from '../lib/catalog';
import { announce, improvements } from '../lib/recordNotices';
import { priorStrength, values } from '../lib/strength';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { db } from '../db/db';
import { useWods, useMemberships, useWorkoutsForWod } from '../lib/hooks';
import { activeMemberships } from '../lib/membership';
import { chronological, scoreText, variant } from '../lib/benchmarks';
import { formatDate, todayISO } from '../lib/format';
import { resultTypeForFormat, WOD_FORMATS } from '../types';
import type { LogDraft, Result, Scaling, TrackTag, Wod, WodFormat, WorkoutMovement } from '../types';
import { WodPicker } from './WodPicker';
import { ResultInput } from '../components/ResultInput';
import { MovementPicker } from '../components/MovementPicker';
import { FirstSet, StrengthSets } from '../components/StrengthSets';
import { saveWorkout, deleteWorkout, SessionChanged } from '../lib/saveWorkout';
import { notifyDataChanged } from '../store/syncStore';
import { describeMovements } from '../lib/movements';
import { IconCamera, IconClose, IconPlus, IconStar, IconTrash } from '../components/Icons';
import { compressImage } from '../lib/photo';

const TRACK_OPTIONS: { value: TrackTag; label: string }[] = [
  { value: 'metcon', label: 'Метконы' },
  { value: 'strength', label: 'Силовая' },
  { value: 'gymnastics', label: 'Гимнастика' },
  { value: 'custom', label: 'Своя программа' },
];

export function LogScreen() {
  const { id } = useParams();
  const location = useLocation();
  return <DraftGate key={location.key} draftId={id ?? 'new'} />;
}

// The page can reload before IndexedDB commits the last keystroke.
// Only the uncommitted text lives in this tab. Files stay in IndexedDB.
function pendingKey(id: string) {
  return '45rep-draft-pending:' + id;
}
function pendingText(id: string) {
  try {
    return sessionStorage.getItem(pendingKey(id));
  } catch {
    return null;
  }
}
function forgetPending(id: string) {
  try {
    sessionStorage.removeItem(pendingKey(id));
  } catch {
    /* storage disabled */
  }
}

function DraftGate({ draftId }: { draftId: string }) {
  const [draft, setDraft] = useState<LogDraft | null>();
  const [resume, setResume] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  useEffect(() => {
    let cancelled = false;
    void db.drafts
      .get(draftId)
      .then((value) => {
        if (cancelled) return;
        const pending = pendingText(draftId);
        if (pending) {
          try {
            const latest = JSON.parse(pending);
            if (latest.id === draftId) {
              setDraft({ ...latest, photoFile: latest.hasPhoto ? (value?.photoFile ?? null) : null });
              return;
            }
          } catch {
            /* fall back to the last committed version */
          }
        }
        setDraft(value ?? null);
      })
      .catch(() => setError('Не удалось открыть черновик. Перезагрузите страницу.'));
    return () => {
      cancelled = true;
    };
  }, [draftId]);
  if (error)
    return (
      <p role="alert" className="p-6">
        {error}
      </p>
    );
  if (draft === undefined) return <p className="p-6">Загрузка…</p>;
  if (draft && !resume)
    return (
      <section className="flex flex-col gap-4 px-5 pt-[calc(env(safe-area-inset-top)+32px)]">
        <h1 className="text-2xl font-bold">Незавершённая запись</h1>
        <p className="break-words text-muted">
          {draft.date} · {draft.selectedWod?.name || draft.customName || draft.format}
        </p>
        <button className="rounded-xl bg-accent p-4 font-bold text-board" onClick={() => setResume(true)}>
          Продолжить запись
        </button>
        <button className="rounded-xl bg-surface p-4" onClick={() => navigate('/')}>
          Оставить на потом
        </button>
        <button
          className="p-3 text-danger"
          onClick={() => {
            if (confirm('Удалить черновик вместе с несохранённым фото?')) {
              void db.drafts
                .delete(draftId)
                .then(() => {
                  forgetPending(draftId);
                  setDraft(null);
                })
                .catch(() => setError('Не удалось удалить черновик'));
            }
          }}
        >
          Удалить черновик
        </button>
      </section>
    );
  return <LogForm draft={draft} draftId={draftId} />;
}

function LogForm({ draft, draftId }: { draft: LogDraft | null; draftId: string }) {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = Boolean(id);
  const [params] = useSearchParams();
  const [parentWorkoutId, setParentWorkoutId] = useState<string | undefined>(
    draft ? draft.parentWorkoutId : isEdit ? undefined : params.get('block') || undefined,
  );
  const [sets, setSets] = useState<NonNullable<LogDraft['sets']>>(draft?.sets ?? []);
  const repeat = params.get('repeat');
  const pickedDate = params.get('date');
  const initialWod = params.get('wod');
  const state = useLocation().state as { generated?: Generated } | null;
  const plan = !draft && !isEdit && !initialWod && !repeat ? state?.generated : undefined;
  const timerFormat = params.get('timerFormat');
  const timerSeconds = Number(params.get('timerSeconds'));
  const fromTimer =
    ['ForTime', 'AMRAP', 'EMOM', 'Other'].includes(timerFormat ?? '') &&
    Number.isFinite(timerSeconds) &&
    timerSeconds >= 0;
  const wods = useWods();
  const memberships = useMemberships();
  const active = activeMemberships(memberships ?? [])[0] ?? null;

  const [pickerOpen, setPickerOpen] = useState(
    !draft && !isEdit && !repeat && !fromTimer && !initialWod && !plan,
  );
  const [movementPickerOpen, setMovementPickerOpen] = useState(false);
  const [selectedWod, setSelectedWod] = useState<Wod | null>(draft ? draft.selectedWod : null);
  const [customName, setCustomName] = useState<string | null>(
    draft
      ? draft.customName
      : plan
        ? plan.name
        : fromTimer && !initialWod
          ? params.get('timerMode') === 'fortime'
            ? 'For Time'
            : params.get('timerMode') === 'tabata'
              ? 'Tabata'
              : (timerFormat ?? 'Таймер')
          : null,
  );
  const [movements, setMovements] = useState<WorkoutMovement[]>(
    draft ? draft.movements : (plan?.movements ?? []),
  );
  const [format, setFormat] = useState<WodFormat>(
    draft ? draft.format : plan ? plan.format : fromTimer ? (timerFormat as WodFormat) : 'ForTime',
  );
  const [date, setDate] = useState(
    draft ? draft.date : pickedDate && /^\d{4}-\d{2}-\d{2}$/.test(pickedDate) ? pickedDate : todayISO(),
  );
  const [result, setResult] = useState<Result>(
    draft
      ? draft.result
      : fromTimer
        ? timerFormat === 'EMOM'
          ? { emomMinutes: timerSeconds / 60 }
          : timerFormat === 'AMRAP'
            ? {}
            : { timeSeconds: timerSeconds }
        : {},
  );
  const [scaling, setScaling] = useState<Scaling>(
    draft
      ? draft.scaling
      : plan
        ? 'scaled'
        : fromTimer && params.get('scaling') === 'scaled'
          ? 'scaled'
          : 'rx',
  );
  const [rpe, setRpe] = useState<number | null>(draft ? draft.rpe : null);
  const [notes, setNotes] = useState(
    draft
      ? draft.notes
      : plan
        ? plan.notes
        : fromTimer
          ? 'Время таймера: ' +
            Math.floor(timerSeconds / 60) +
            ':' +
            String(timerSeconds % 60).padStart(2, '0') +
            (params.get('plan') ? ' · План ' + params.get('plan') : '')
          : '',
  );
  const [track, setTrack] = useState<TrackTag>(draft ? draft.track : 'metcon');
  const [photoFile, setPhotoFile] = useState<File | null>(draft ? draft.photoFile : null);
  const [existingPhotoId, setExistingPhotoId] = useState<string | null>(draft ? draft.existingPhotoId : null);
  const [existingPhotoUrl, setExistingPhotoUrl] = useState<string | null>(null);
  const [countsAsTraining, setCountsAsTraining] = useState(draft ? draft.countsAsTraining : true);
  const [existingMembershipId, setExistingMembershipId] = useState<string | null>(
    draft ? draft.existingMembershipId : null,
  );
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState((!isEdit && !initialWod) || !!draft);
  const [draftStatus, setDraftStatus] = useState('');
  const [storageError, setStorageError] = useState('');
  const changed = useRef(false);
  const finished = useRef(false);

  const resultType = useMemo(() => resultTypeForFormat(format), [format]);
  const history = useWorkoutsForWod(selectedWod?.id ?? '');
  const priorSets = useMemo(() => {
    if (isEdit || format !== 'Strength') return;
    return priorStrength(history, date, { wodId: selectedWod?.id ?? null, name: customName ?? '', scaling });
  }, [history, selectedWod, customName, scaling, date, format, isEdit]);
  const series = variant({ format, resultType, scaling, result });
  const previous = useMemo(() => {
    if (!selectedWod || isEdit) return;
    return history
      .filter(
        (w) => w.wodId === selectedWod.id && w.date <= date && variant(w) === series && scoreText(w) !== '—',
      )
      .sort(chronological)
      .at(-1);
  }, [selectedWod, isEdit, history, series, date]);

  useEffect(() => {
    if (draft) {
      if (draft.existingPhotoId)
        void db.photos.get(draft.existingPhotoId).then((photo) => {
          if (photo) setExistingPhotoUrl(URL.createObjectURL(photo.blob));
        });
      return;
    }
    if (!isEdit || !id) return;
    (async () => {
      const w = await db.workouts.get(id);
      if (!w) return;
      setDate(w.date);
      setCustomName(w.customName);
      setMovements(w.movements ?? []);
      setFormat(w.format);
      setResult(w.result);
      setParentWorkoutId(w.parentWorkoutId);
      setSets(w.sets ?? Array.from({ length: w.plannedSets ?? 0 }, () => ({})));
      setScaling(w.scaling);
      setRpe(w.rpe);
      setNotes(w.notes);
      setTrack(w.track);
      setCountsAsTraining(w.countsAsTraining !== false);
      setExistingMembershipId(w.membershipId ?? null);
      setExistingPhotoId(w.photoId);
      if (w.wodId) {
        const wod = await db.wods.get(w.wodId);
        setSelectedWod(wod ?? null);
      }
      if (w.photoId) {
        const photo = await db.photos.get(w.photoId);
        if (photo) setExistingPhotoUrl(URL.createObjectURL(photo.blob));
      }
      setLoaded(true);
    })();
  }, [draft, id, isEdit]);

  useEffect(() => {
    if (draft || isEdit || !repeat) return;
    let cancelled = false;
    void (async () => {
      const w = await db.workouts.get(repeat);
      if (cancelled) return;
      if (!w || w.deleted) {
        setPickerOpen(true);
        setLoaded(true);
        return;
      }
      const wod = w.wodId ? await db.wods.get(w.wodId) : null;
      if (cancelled) return;
      setSelectedWod(wod ?? null);
      setCustomName(w.customName ?? (wod ? null : 'Комплекс'));
      setMovements(w.movements ?? []);
      setFormat(w.format);
      setScaling(w.scaling);
      setTrack(w.track);
      setSets(Array.from({ length: w.sets?.length ?? w.plannedSets ?? 0 }, () => ({})));
      setResult({});
      setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [draft, isEdit, repeat]);
  useEffect(() => {
    if (draft || !initialWod || isEdit) return;
    // Do not mount or persist a generic timer entry while resolving its WOD.
    let cancelled = false;
    void db.wods
      .get(initialWod)
      .then((w) => {
        if (cancelled) return;
        if (w && !w.deleted) {
          setSelectedWod(w);
          setFormat(w.format);
          setPickerOpen(false);
        } else setPickerOpen(true);
        setLoaded(true);
      })
      .catch(() => {
        if (cancelled) return;
        setPickerOpen(true);
        setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [draft, initialWod, isEdit]);
  useEffect(() => {
    if (!loaded || finished.current) return;
    // Editing an existing record must not create a draft on an untouched form.
    if (isEdit && !draft && !changed.current) return;
    if (!isEdit && customName === null && !selectedWod) return;
    const value = {
      id: draftId,
      sets,
      parentWorkoutId,
      selectedWod,
      customName,
      movements,
      format,
      date,
      result,
      scaling,
      rpe,
      notes,
      track,
      photoFile,
      existingPhotoId,
      countsAsTraining,
      existingMembershipId,
    };
    const pending = JSON.stringify({
      ...value,
      photoFile: null,
      hasPhoto: !!photoFile,
      revision: crypto.randomUUID(),
    });
    try {
      sessionStorage.setItem(pendingKey(draftId), pending);
    } catch {
      /* IndexedDB is primary */
    }
    setDraftStatus('Сохраняем черновик…');
    let current = true;
    void db.drafts
      .put(value)
      .then(() => {
        if (pendingText(draftId) === pending) forgetPending(draftId);
        if (!current) return;
        setStorageError('');
        setDraftStatus('Черновик сохранён');
      })
      .catch(() => {
        if (!current) return;
        setDraftStatus('');
        setStorageError('Черновик не сохранён. Проверьте свободное место перед выходом.');
      });
    return () => {
      current = false;
    };
  }, [
    loaded,
    draft,
    draftId,
    sets,
    parentWorkoutId,
    isEdit,
    selectedWod,
    customName,
    movements,
    format,
    date,
    result,
    scaling,
    rpe,
    notes,
    track,
    photoFile,
    existingPhotoId,
    countsAsTraining,
    existingMembershipId,
  ]);

  useEffect(
    () => () => {
      if (existingPhotoUrl) URL.revokeObjectURL(existingPhotoUrl);
    },
    [existingPhotoUrl],
  );
  const preview = useMemo(() => (photoFile ? URL.createObjectURL(photoFile) : null), [photoFile]);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  function closeForm() {
    if (storageError && !confirm('Черновик не сохранён. Выйти?')) return;
    if (window.history.state?.idx > 0) navigate(-1);
    else navigate('/');
  }
  function handlePick(wod: Wod) {
    setSelectedWod(wod);
    setCustomName(null);
    setMovements([]);
    setFormat(wod.format);
    setTrack(wod.category === 'hero' || wod.category === 'girls' ? 'metcon' : 'custom');
    setPickerOpen(false);
  }

  function addMovements(added: WorkoutMovement[]) {
    setMovements((prev) => {
      const existing = new Set(prev.map((m) => m.movementId));
      return [...prev, ...added.filter((m) => !existing.has(m.movementId))];
    });
    setMovementPickerOpen(false);
  }

  function updateMovement(i: number, patch: Partial<WorkoutMovement>) {
    setMovements((prev) => prev.map((m, idx) => (idx === i ? { ...m, ...patch } : m)));
  }

  function removeMovement(i: number) {
    setMovements((prev) => prev.filter((_, idx) => idx !== i));
  }

  function handleCustom(name: string, fmt: WodFormat) {
    setSelectedWod(null);
    setCustomName(name);
    setFormat(fmt);
    setPickerOpen(false);
  }

  async function toggleFavorite() {
    if (!selectedWod) return;
    const next = { ...selectedWod, isFavorite: !selectedWod.isFavorite, updatedAt: new Date().toISOString() };
    await db.wods.put(next);
    setSelectedWod(next);
    notifyDataChanged();
  }

  async function handleSave() {
    // Название своего комплекса можно не вводить — соберём из состава.
    const effectiveCustomName = selectedWod
      ? null
      : customName?.trim() || (movements.length ? describeMovements(movements) : null);

    if (!selectedWod && !effectiveCustomName) {
      setFormError('Укажите название комплекса или добавьте движение.');
      document.querySelector<HTMLInputElement>('[data-workout-name]')?.focus();
      return;
    }
    setFormError('');
    if (Object.values(result).some((v) => v != null && (!Number.isFinite(v) || v < 0))) {
      setFormError('Проверьте числовые значения результата.');
      return;
    }
    if (sets.length && format !== 'Strength') {
      setFormError('Верните формат Strength или удалите дополнительные подходы перед сменой формата.');
      return;
    }
    const blankSets = sets.length > 0 && sets.every((s) => s.weightKg == null && s.reps == null);
    if (
      !blankSets &&
      sets.some(
        (s) =>
          s.weightKg == null ||
          !Number.isFinite(s.weightKg) ||
          s.weightKg < 0 ||
          !Number.isInteger(s.reps) ||
          !s.reps ||
          s.reps < 1,
      )
    ) {
      setFormError('Укажите вес и целое число повторений в каждом подходе.');
      return;
    }
    const bestSet =
      sets.length && !blankSets
        ? sets.reduce((a, b) =>
            b.weightKg! > a.weightKg! || (a.weightKg === b.weightKg && b.reps! > a.reps!) ? b : a,
          )
        : undefined;
    setSaving(true);
    try {
      const blob = photoFile ? await compressImage(photoFile) : null;
      const { saved, lines } = await db.transaction('rw', [db.workouts, db.photos, db.drafts], async () => {
        let photoId = existingPhotoId;
        if (blob) {
          photoId = existingPhotoId ?? crypto.randomUUID();
          await db.photos.put({ id: photoId, blob, createdAt: new Date().toISOString() });
        }
        const saved = await saveWorkout({
          id,
          date,
          wodId: selectedWod?.id ?? null,
          customName: effectiveCustomName,
          format,
          resultType,
          result: blankSets ? {} : bestSet ? values(bestSet) : result,
          sets: bestSet ? sets.map(values) : undefined,
          plannedSets: blankSets ? sets.length : undefined,
          parentWorkoutId,
          scaling,
          notes,
          rpe,
          track,
          photoId,
          movements: selectedWod ? undefined : movements.length ? movements : undefined,
          countsAsTraining,
          membershipId: countsAsTraining ? (isEdit ? existingMembershipId : (active?.id ?? null)) : null,
        });
        await db.drafts.delete(draftId);
        const lines =
          !isEdit && saved.format === 'Strength'
            ? improvements(
                await db.workouts.toArray(),
                [saved],
                new Map([[saved.id, selectedWod?.name ?? saved.customName ?? 'Силовой блок']]),
              )
            : [];
        return { saved, lines };
      });
      announce(lines);
      forgetPending(draftId);
      finished.current = true;
      notifyDataChanged();
      navigate(!isEdit && saved.isPR ? `/pr-celebration/${saved.id}` : '/', { replace: true });
    } catch (error) {
      if (error instanceof SessionChanged) {
        setFormError('Тренировка изменилась. Проверьте дату и состав блоков в журнале. Черновик сохранён.');
        return;
      }
      setFormError('Не удалось сохранить тренировку. Проверьте фото и свободное место.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!id) return;
    if (!confirm('Удалить эту запись? Это действие нельзя отменить.')) return;
    await deleteWorkout(id);
    forgetPending(draftId);
    navigate('/history', { replace: true });
  }

  if (pickerOpen) {
    return (
      <WodPicker
        wods={wods ?? []}
        favorites={(wods ?? []).filter((w) => w.isFavorite).map((w) => w.id)}
        onPick={handlePick}
        onCustom={handleCustom}
        onClose={() => {
          if (!selectedWod && !customName) closeForm();
          else setPickerOpen(false);
        }}
      />
    );
  }

  if (movementPickerOpen) {
    return (
      <MovementPicker
        already={movements}
        onConfirm={addMovements}
        onClose={() => setMovementPickerOpen(false)}
      />
    );
  }

  if (!loaded) {
    return <div className="px-4 py-10 text-center text-muted">Загрузка…</div>;
  }

  const title = selectedWod?.name ?? customName ?? 'Комплекс';

  return (
    <div
      onChangeCapture={() => {
        changed.current = true;
      }}
      onClickCapture={() => {
        changed.current = true;
      }}
      className="px-4 pb-28 pt-[calc(env(safe-area-inset-top)+14px)]"
    >
      {draftStatus && <p className="mb-2 text-xs text-muted">{draftStatus}</p>}
      {storageError && (
        <p role="alert" className="text-danger">
          {storageError}
        </p>
      )}
      <div className="mb-5 flex items-start justify-between gap-3">
        <button onClick={() => setPickerOpen(true)} className="min-w-0 text-left">
          <div className="flex items-center gap-1.5">
            <h2 className="truncate text-[22px] font-extrabold text-chalk">{title}</h2>
            {selectedWod && (
              <span
                role="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFavorite();
                }}
              >
                <IconStar size={16} className={selectedWod.isFavorite ? 'text-accent' : 'text-white/20'} />
              </span>
            )}
          </div>
          {selectedWod && (
            <p className="mt-0.5 line-clamp-2 text-[12px] text-muted">{selectedWod.description}</p>
          )}
          <span className="mt-1 inline-block text-[12px] font-semibold text-muted underline underline-offset-2">
            Изменить
          </span>
        </button>
        <button onClick={closeForm} className="shrink-0 p-1 text-muted" aria-label="Закрыть">
          <IconClose size={22} />
        </button>
      </div>

      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-1 gap-4">
          <label className="flex min-w-0 flex-col gap-1.5">
            <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">Дата</span>
            <input
              type="date"
              disabled={!!parentWorkoutId}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-w-0 appearance-none rounded-xl bg-surface px-3.5 py-3 text-[15px] text-chalk outline-none"
            />
          </label>
          <label className="flex min-w-0 flex-col gap-1.5">
            <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">Формат</span>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as WodFormat)}
              className="w-full min-w-0 rounded-xl bg-surface px-3.5 py-3 text-[15px] text-chalk outline-none"
            >
              {WOD_FORMATS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {!selectedWod && (
          <div className="flex flex-col gap-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">
                Название комплекса
              </span>
              <input
                data-workout-name
                value={customName ?? ''}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder={movements.length ? 'необязательно — соберём из движений' : 'напр. Свой меткон'}
                className="w-full min-w-0 rounded-xl bg-surface px-3.5 py-3 text-[15px] font-semibold text-chalk outline-none placeholder:text-muted"
              />
            </label>

            <span className="mt-1 text-[12px] font-semibold uppercase tracking-wide text-muted">
              Состав комплекса
            </span>
            {movements.map((m, i) => (
              <div
                key={m.movementId + '-' + i}
                className="flex items-center gap-2 rounded-xl bg-surface px-3 py-2.5"
              >
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[14px] font-semibold text-chalk">{m.nameRu}</span>
                  <div className="mt-1.5 flex items-center gap-2">
                    <input
                      inputMode="numeric"
                      value={m.amount ?? m.reps ?? ''}
                      onChange={(e) =>
                        updateMovement(i, {
                          amount: e.target.value === '' ? undefined : Number(e.target.value),
                          reps: undefined,
                        })
                      }
                      placeholder="кол-во"
                      className="tabular w-16 rounded-lg bg-board px-2 py-1.5 text-[13px] font-bold text-chalk outline-none placeholder:text-muted"
                    />
                    <select
                      value={m.unit ?? 'reps'}
                      onChange={(e) => updateMovement(i, { unit: e.target.value as WorkoutMovement['unit'] })}
                      className="rounded-lg bg-board px-2 py-1.5 text-[13px] font-bold text-chalk outline-none"
                    >
                      <option value="reps">повт.</option>
                      <option value="m">метры</option>
                      <option value="cal">кал</option>
                    </select>
                    <input
                      inputMode="decimal"
                      value={m.weightKg ?? ''}
                      onChange={(e) =>
                        updateMovement(i, {
                          weightKg:
                            e.target.value === '' ? undefined : Number(e.target.value.replace(',', '.')),
                        })
                      }
                      placeholder="кг"
                      className="tabular w-14 rounded-lg bg-board px-2 py-1.5 text-[13px] font-bold text-chalk outline-none placeholder:text-muted"
                    />
                  </div>
                </div>
                <button
                  onClick={() => removeMovement(i)}
                  className="shrink-0 p-1.5 text-muted"
                  aria-label="Убрать движение"
                >
                  <IconClose size={18} />
                </button>
              </div>
            ))}
            <button
              onClick={() => setMovementPickerOpen(true)}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/15 py-3 text-[14px] font-semibold text-chalk"
            >
              <IconPlus size={16} />
              Добавить движение из библиотеки
            </button>
          </div>
        )}

        {!previous && !sets.length && priorSets?.[0] && (
          <p className="text-sm text-muted">
            В прошлый раз · {priorSets[0].weightKg} кг × {priorSets[0].reps}
          </p>
        )}
        {previous && !sets.length && (
          <p className="rounded-xl bg-surface px-3 py-2 text-sm text-muted">
            В прошлый раз · {formatDate(previous.date)} {previous.date.slice(0, 4)} ·{' '}
            {scaling === 'rx' ? 'Rx' : 'Scaled'}
            <strong className="ml-2 text-chalk">{scoreText(previous)}</strong>
          </p>
        )}
        {format === 'Strength' && sets.length ? (
          <StrengthSets
            sets={sets}
            previous={priorSets}
            onChange={(next) => {
              if (!next.length) setResult({});
              setSets(next);
            }}
          />
        ) : (
          <>
            <ResultInput resultType={resultType} result={result} onChange={setResult} />
            {format === 'Strength' && <FirstSet result={result} start={setSets} />}
            {format === 'Strength' && (
              <button
                className="min-h-11 rounded-xl bg-surface text-sm font-bold"
                onClick={() => setSets([{ weightKg: result.weightKg, reps: result.reps }, {}])}
              >
                Добавить подход
              </button>
            )}
          </>
        )}
        {!sets.length && (
          <p className="text-xs text-muted">Можно сохранить запись без результата. Она не станет рекордом.</p>
        )}
        {formError && (
          <p role="alert" className="text-sm text-danger">
            {formError}
          </p>
        )}

        {parentWorkoutId ? (
          <div className="rounded-xl bg-accent/10 p-3 text-sm">
            <strong>Блок тренировки · {formatDate(date)}</strong>
            <p>Без дополнительного списания</p>
            {!isEdit && (
              <button
                className="mt-2 text-xs underline"
                onClick={() => {
                  setParentWorkoutId(undefined);
                  setCountsAsTraining(false);
                  setFormError('');
                }}
              >
                Сделать отдельной записью без зачёта
              </button>
            )}
          </div>
        ) : (
          <button
            onClick={() => setCountsAsTraining((v) => !v)}
            className="flex items-center justify-between rounded-xl bg-surface px-4 py-3 text-left"
          >
            <div className="min-w-0">
              <span className="block text-[14px] font-semibold text-chalk">
                {active ? 'Засчитать посещение и списать занятие' : 'Засчитать как посещение'}
              </span>
              <span className="text-[12px] text-muted">
                {active
                  ? 'Учитывается в цели и уровне; 1 занятие для лимитного абонемента'
                  : 'Учитывается в недельной цели и уровне'}
              </span>
            </div>
            <span
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full px-1 transition-colors ${
                countsAsTraining ? 'bg-accent' : 'bg-white/15'
              }`}
            >
              <span
                className={`h-5 w-5 rounded-full bg-board transition-transform ${
                  countsAsTraining ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </span>
          </button>
        )}

        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">
            Масштабирование
          </span>
          <div className="grid grid-cols-2 gap-2">
            {(['rx', 'scaled'] as Scaling[]).map((s) => (
              <button
                key={s}
                onClick={() => setScaling(s)}
                className={`rounded-xl py-3 text-[14px] font-bold uppercase ${
                  scaling === s ? 'bg-accent text-board' : 'bg-surface text-chalk'
                }`}
              >
                {s === 'rx' ? 'Rx' : 'Scaled'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">Трек</span>
          <div className="flex flex-wrap gap-2">
            {TRACK_OPTIONS.map((t) => (
              <button
                key={t.value}
                onClick={() => setTrack(t.value)}
                className={`rounded-full px-3.5 py-2 text-[13px] font-medium ${
                  track === t.value ? 'bg-white/10 text-chalk ring-1 ring-white/25' : 'bg-surface text-muted'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">
            RPE {rpe != null ? `· ${rpe}` : '(необязательно)'}
          </span>
          <input
            type="range"
            min={1}
            max={10}
            value={rpe ?? 5}
            onChange={(e) => setRpe(Number(e.target.value))}
            className="accent-[color:var(--color-accent)]"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">Заметка</span>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Как прошло, что заметил..."
            className="resize-none rounded-xl bg-surface px-3.5 py-3 text-[14px] text-chalk outline-none placeholder:text-muted"
          />
        </label>

        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">Фото доски</span>
          {photoFile || existingPhotoUrl ? (
            <div className="relative w-32">
              <img
                src={preview ?? existingPhotoUrl!}
                alt="Фото результата"
                className="h-32 w-32 rounded-xl object-cover"
              />
              <button
                onClick={() => {
                  setPhotoFile(null);
                  setExistingPhotoUrl(null);
                  setExistingPhotoId(null);
                }}
                className="absolute -right-2 -top-2 rounded-full bg-board p-1 ring-1 ring-white/20"
              >
                <IconClose size={14} />
              </button>
            </div>
          ) : (
            <label className="flex w-32 flex-col items-center justify-center gap-1.5 rounded-xl bg-surface py-6 text-muted">
              <IconCamera size={22} />
              <span className="text-[11px]">Добавить</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
              />
            </label>
          )}
        </div>

        {isEdit && (
          <button
            onClick={handleDelete}
            className="flex items-center justify-center gap-2 rounded-xl border border-danger/30 py-3 text-[14px] font-semibold text-danger"
          >
            <IconTrash size={16} />
            Удалить запись
          </button>
        )}
      </div>

      <div className="fixed bottom-0 left-0 right-0 z-30 bg-board/95 px-4 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-3 backdrop-blur">
        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full rounded-2xl bg-accent py-4 text-[16px] font-extrabold text-board disabled:opacity-60"
        >
          {saving ? 'Сохранение…' : 'Сохранить'}
        </button>
      </div>
    </div>
  );
}
