import { GripVertical, Plus, Trash2 } from 'lucide-react';
import { AutoSizeTextarea } from '../AutoSizeTextarea';
import type { SourceItem } from '../../types/simulator';
import { useSortableList } from '../../hooks/useSortableList';
import { moveItemById, moveItemByIdToId } from '../../utils/reorder';

interface SourcesEditorProps {
  sources: SourceItem[];
  onChange: (sources: SourceItem[]) => void;
}

function uniqueId(base: string, existing: Set<string>): string {
  if (!existing.has(base)) {
    return base;
  }
  let counter = 2;
  while (existing.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`;
}

export function SourcesEditor({ sources, onChange }: SourcesEditorProps) {
  const sourceSort = useSortableList({
    onReorder: (fromId, toId) => {
      onChange(moveItemByIdToId(sources, fromId, toId));
    },
    onKeyboardMove: (id, direction) => {
      onChange(moveItemById(sources, id, direction));
    },
  });

  function updateSource(id: string, patch: Partial<SourceItem>) {
    onChange(
      sources.map((source) =>
        source.id === id ? { ...source, ...patch } : source,
      ),
    );
  }

  function addSource() {
    const id = uniqueId('source', new Set(sources.map((source) => source.id)));
    onChange([
      ...sources,
      {
        id,
        name: 'Нове джерело',
        url: 'https://',
        urlLabel: '',
        description: 'Опишіть, які матеріали містяться на цьому ресурсі.',
      },
    ]);
  }

  function deleteSource(id: string) {
    const target = sources.find((source) => source.id === id);
    if (
      target &&
      !window.confirm(`Видалити джерело «${target.name || target.id}»?`)
    ) {
      return;
    }
    onChange(sources.filter((source) => source.id !== id));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border border-line-strong bg-sheet p-4 shadow-[3px_3px_0_#d9d2c3]">
        <div>
          <h2 className="font-serif text-xl font-bold text-ink">
            Офіційні джерела та протоколи
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-ink-soft">
            Ці посилання показуються у вікні «Джерела» й відкриваються в
            браузері в новій вкладці. Перетягніть ручку, щоб змінити порядок.
          </p>
        </div>
        <button
          type="button"
          onClick={addSource}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-sm border border-line-strong bg-sheet px-3 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-ink transition hover:border-ink hover:bg-[#f4efe4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Додати джерело
        </button>
      </div>

      {sources.length === 0 && (
        <p className="border border-dashed border-line-strong bg-sheet p-5 text-sm text-ink-soft">
          Список джерел порожній. Натисніть «Додати джерело», щоб створити
          перший запис.
        </p>
      )}

      {sources.map((source, index) => (
        <section
          key={source.id}
          {...sourceSort.getItemProps(source.id)}
          style={sourceSort.getItemStyle(source.id)}
          className={`rounded-sm border border-line-strong bg-sheet p-4 shadow-[3px_3px_0_#d9d2c3] sm:p-5 ${
            sourceSort.isTarget(source.id)
              ? 'outline outline-2 outline-dashed outline-rust outline-offset-2'
              : ''
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs font-bold text-rust">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-soft">
                id: {source.id}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                {...sourceSort.getHandleProps(source.id)}
                className="inline-flex h-8 w-8 touch-none select-none cursor-grab items-center justify-center rounded-sm text-ink-soft transition active:cursor-grabbing hover:bg-[#e9e3d7] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust"
              >
                <GripVertical className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => deleteSource(source.id)}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-sm border border-err-border bg-err-bg px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-err-text transition hover:border-err-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                Видалити
              </button>
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor={`${source.id}-name`} className="field-label">
                Назва джерела
              </label>
              <input
                id={`${source.id}-name`}
                className="field"
                value={source.name}
                onChange={(event) =>
                  updateSource(source.id, { name: event.target.value })
                }
              />
            </div>

            <div>
              <label htmlFor={`${source.id}-url`} className="field-label">
                Основний URL
              </label>
              <input
                id={`${source.id}-url`}
                type="url"
                className="field"
                value={source.url}
                onChange={(event) =>
                  updateSource(source.id, { url: event.target.value })
                }
              />
            </div>

            <div>
              <label htmlFor={`${source.id}-url-label`} className="field-label">
                Підпис посилання (необов'язково)
              </label>
              <input
                id={`${source.id}-url-label`}
                className="field"
                placeholder="Наприклад: dsns.gov.ua"
                value={source.urlLabel ?? ''}
                onChange={(event) =>
                  updateSource(source.id, {
                    urlLabel: event.target.value || undefined,
                  })
                }
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor={`${source.id}-desc`} className="field-label">
                Опис матеріалів
              </label>
              <AutoSizeTextarea
                id={`${source.id}-desc`}
                className="field"
                rows={3}
                value={source.description}
                onChange={(event) =>
                  updateSource(source.id, { description: event.target.value })
                }
              />
            </div>

            <div>
              <label
                htmlFor={`${source.id}-secondary-url`}
                className="field-label"
              >
                Додатковий URL (необов'язково)
              </label>
              <input
                id={`${source.id}-secondary-url`}
                type="url"
                className="field"
                value={source.secondaryUrl ?? ''}
                onChange={(event) =>
                  updateSource(source.id, {
                    secondaryUrl: event.target.value || undefined,
                  })
                }
              />
            </div>

            <div>
              <label
                htmlFor={`${source.id}-secondary-label`}
                className="field-label"
              >
                Підпис додаткового посилання
              </label>
              <input
                id={`${source.id}-secondary-label`}
                className="field"
                value={source.secondaryUrlLabel ?? ''}
                onChange={(event) =>
                  updateSource(source.id, {
                    secondaryUrlLabel: event.target.value || undefined,
                  })
                }
              />
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}
