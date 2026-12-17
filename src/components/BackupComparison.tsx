import { scoreText } from '../lib/benchmarks';
import { useState } from 'react';
import { describe } from '../lib/backupSummary';
import { digest, buildExportPayload, type ExportPayload } from '../lib/exportImport';
import { useSyncStore } from '../store/syncStore';
import { readBackup } from '../lib/sync/cloudBackup';

function differences(local: ExportPayload, cloud: ExportPayload) {
  const index = (p: ExportPayload) => new Map(p.workouts.filter((w) => !w.deleted).map((w) => [w.id, w]));
  const a = index(local),
    b = index(cloud);
  const only = (x: typeof a, y: typeof b) => [...x.keys()].filter((k) => !y.has(k)).length;
  const changed = [...a].filter(
    ([id, w]) => b.has(id) && JSON.stringify(w) !== JSON.stringify(b.get(id)),
  ).length;
  const changes: string[] = [];
  for (const [first, second, source, tag] of [
    [a, b, local, 'Телефон'],
    [b, a, cloud, 'Облако'],
  ] as const) {
    const names = new Map(source.wods.map((w) => [w.id, w.name]));
    for (const [id, w] of first) {
      const other = second.get(id);
      if (other && JSON.stringify(w) === JSON.stringify(other)) continue;
      changes.push(
        tag +
          ' · ' +
          w.date +
          ' · ' +
          (w.customName || names.get(w.wodId ?? '') || w.format) +
          ' · ' +
          scoreText(w),
      );
    }
    const skills = source.settings?.athleteSkills ?? [];
    const peer = source === local ? cloud : local;
    for (const s of skills)
      if (!peer.settings?.athleteSkills?.some((x) => JSON.stringify(x) === JSON.stringify(s)))
        changes.push(tag + ' · ' + s.name + ' · ' + s.date);
  }
  return {
    changes,
    here: only(a, b),
    there: only(b, a),
    changed,
    settings: JSON.stringify(local.settings) !== JSON.stringify(cloud.settings),
  };
}
async function inspect(version: number) {
  const key = useSyncStore.getState().key;
  if (!key) throw new Error('Подключите хранилище');
  const record = await readBackup(key, version);
  if (record.version !== version || useSyncStore.getState().key !== key)
    throw new Error('Подключение изменилось');
  const cloud = record.payload as ExportPayload;
  const there = describe(cloud);
  const local = await buildExportPayload();
  return { here: describe(local), there, diff: differences(local, cloud), signature: await digest(local) };
}
export function BackupComparison({
  version,
  latest,
  disabled,
  done,
}: {
  version: number;
  latest: boolean;
  disabled: boolean;
  done: () => void;
}) {
  const [report, setReport] = useState<Awaited<ReturnType<typeof inspect>>>();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const { conflict, pendingRestore, restore, syncNow } = useSyncStore();
  const busy = disabled || working;
  async function run(action: () => Promise<void>) {
    setWorking(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setReport(undefined);
      setError(e instanceof Error ? e.message : 'Повторите сравнение');
    } finally {
      setWorking(false);
    }
  }
  async function replace() {
    const checked = report ?? (await inspect(version));
    const d = checked.diff;
    if (
      !confirm(
        'Восстановить версию № ' +
          version +
          '? Только на телефоне блоков — ' +
          d.here +
          ', только в облаке — ' +
          d.there +
          ', отличаются — ' +
          d.changed +
          '. Журнал и настройки будут заменены. Перед заменой скачается локальный JSON. Фото остаются на устройстве.',
      )
    )
      return;
    await restore(version, checked.signature);
    setReport(undefined);
    done();
  }
  return (
    <div className="space-y-2 text-sm">
      <div className="flex flex-wrap justify-between gap-1">
        <button
          className="min-h-11 font-bold text-accent"
          disabled={busy}
          onClick={() => void run(async () => setReport(await inspect(version)))}
        >
          {report ? 'Сравнить заново' : 'Сравнить с телефоном'}
        </button>
        {!pendingRestore && !conflict && !report && (
          <button
            disabled={busy}
            className="min-h-11 rounded-xl bg-board px-3 font-bold"
            onClick={() => void run(replace)}
          >
            Восстановить
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      {report && (
        <div className="space-y-3 rounded-xl bg-board p-3">
          <p className="font-bold">Сравнение с копией № {version}</p>
          {report.diff.changes.length > 0 && (
            <details>
              <summary className="min-h-11 font-bold text-accent">Различия в блоках и навыках</summary>
              <ul className="max-h-56 space-y-2 overflow-auto text-xs">
                {report.diff.changes.map((s, i) => (
                  <li className="break-words" key={i}>
                    {s}
                  </li>
                ))}
              </ul>
            </details>
          )}
          <table className="w-full text-right text-xs tabular">
            <thead>
              <tr>
                <th></th>
                <th>Здесь</th>
                <th>Облако</th>
              </tr>
            </thead>
            <tbody>
              {report.here.counts.map(([label, count], i) => (
                <tr key={label} className={count !== report.there.counts[i][1] ? 'text-accent' : ''}>
                  <td className="py-1 text-left">{label}</td>
                  <td>{count}</td>
                  <td>{report.there.counts[i][1]}</td>
                </tr>
              ))}
              <tr>
                <td className="text-left">Байт</td>
                <td>{report.here.bytes}</td>
                <td>{report.there.bytes}</td>
              </tr>
            </tbody>
          </table>
          <p>
            Блоки только здесь · {report.diff.here}
            <br />
            Только в облаке · {report.diff.there}
            <br />
            Различаются · {report.diff.changed}
          </p>
          <p>{report.diff.settings ? 'Настройки различаются' : 'Настройки совпадают'}</p>
          <p className="text-xs text-muted">
            Восстановление заменяет журнал целиком. Записи не объединяются. Фото и черновики остаются на
            телефоне.
          </p>
          <button
            disabled={busy}
            className="min-h-11 w-full rounded-xl bg-accent font-bold text-board"
            onClick={() => void run(replace)}
          >
            Восстановить
          </button>
          {latest && conflict && !pendingRestore && (
            <button
              disabled={busy}
              className="min-h-11 w-full rounded-xl bg-surface font-bold"
              onClick={() =>
                void run(async () => {
                  if (
                    !confirm(
                      'Сохранить данные этого телефона новой версией вместо объединения? Предыдущая копия останется в истории до вытеснения.',
                    )
                  )
                    return;
                  await syncNow({ reviewed: { version, signature: report.signature } });
                  setReport(undefined);
                })
              }
            >
              Сохранить этот телефон новой версией
            </button>
          )}
          <button className="min-h-11 w-full text-muted" onClick={() => setReport(undefined)}>
            Закрыть сравнение
          </button>
        </div>
      )}
    </div>
  );
}
