import { GripVertical, Plus, Trash2 } from 'lucide-react';
import { AutoSizeTextarea } from '../AutoSizeTextarea';
import type { ReferenceMaterial } from '../../types/simulator';
import { useSortableList } from '../../hooks/useSortableList';
import { moveItemById, moveItemByIdToId } from '../../utils/reorder';

interface ReferenceEditorProps {
  materials: ReferenceMaterial[];
  disclaimer: string;
  onChangeMaterials: (materials: ReferenceMaterial[]) => void;
  onChangeDisclaimer: (disclaimer: string) => void;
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

export function ReferenceEditor({
  materials,
  disclaimer,
  onChangeMaterials,
  onChangeDisclaimer,
}: ReferenceEditorProps) {
  const materialSort = useSortableList({
    onReorder: (fromId, toId) => {
      onChangeMaterials(moveItemByIdToId(materials, fromId, toId));
    },
    onKeyboardMove: (id, direction) => {
      onChangeMaterials(moveItemById(materials, id, direction));
    },
  });

  function updateMaterial(id: string, patch: Partial<ReferenceMaterial>) {
    onChangeMaterials(
      materials.map((material) =>
        material.id === id ? { ...material, ...patch } : material,
      ),
    );
  }

  function addMaterial() {
    const id = uniqueId('reference', new Set(materials.map((item) => item.id)));
    onChangeMaterials([
      ...materials,
      {
        id,
        title: 'Новий довідковий матеріал',
        category: 'Загальне',
        summary: 'Короткий опис матеріалу для картки в довіднику.',
        content:
          '- Перший пункт довідки — відредагуйте текст.\n- Кожен рядок, що починається з «- » або «1. », стане пунктом списку.',
        sourceLabel: '',
        sourceUrl: '',
      },
    ]);
  }

  function deleteMaterial(id: string) {
    const target = materials.find((material) => material.id === id);
    if (
      target &&
      !window.confirm(
        `Видалити довідковий матеріал «${target.title || target.id}»?`,
      )
    ) {
      return;
    }
    onChangeMaterials(materials.filter((material) => material.id !== id));
  }

  return (
    <div className="space-y-4">
      <section className="border border-line-strong bg-sheet p-4 shadow-[3px_3px_0_#d9d2c3] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
          <div>
            <h2 className="font-serif text-xl font-bold text-ink">
              Довідкові матеріали
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">
              Короткі правила, пам’ятки та протоколи, які показуються у вікні
              «Довідка» в шапці тренажера. Їх можна додавати, редагувати й
              видаляти, а порядок змінювати перетягуванням ручки.
            </p>
          </div>
          <button
            type="button"
            onClick={addMaterial}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-sm border border-line-strong bg-sheet px-3 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-ink transition hover:border-ink hover:bg-[#f4efe4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Додати матеріал
          </button>
        </div>

        <div className="mt-4">
          <label htmlFor="db-disclaimer" className="field-label">
            Дисклеймер (показується у футері, довідці та звіті)
          </label>
          <AutoSizeTextarea
            id="db-disclaimer"
            className="field"
            rows={3}
            value={disclaimer}
            onChange={(event) => onChangeDisclaimer(event.target.value)}
          />
        </div>
      </section>

      {materials.length === 0 && (
        <p className="border border-dashed border-line-strong bg-sheet p-5 text-sm text-ink-soft">
          Довідкових матеріалів ще немає. Натисніть «Додати матеріал», щоб
          створити першу картку.
        </p>
      )}

      {materials.map((material, index) => (
        <section
          key={material.id}
          {...materialSort.getItemProps(material.id)}
          style={materialSort.getItemStyle(material.id)}
          className={`rounded-sm border border-line-strong bg-sheet p-4 shadow-[3px_3px_0_#d9d2c3] sm:p-5 ${
            materialSort.isTarget(material.id)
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
                id: {material.id}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                {...materialSort.getHandleProps(material.id)}
                className="inline-flex h-8 w-8 touch-none select-none cursor-grab items-center justify-center rounded-sm text-ink-soft transition active:cursor-grabbing hover:bg-[#e9e3d7] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust"
              >
                <GripVertical className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => deleteMaterial(material.id)}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-sm border border-err-border bg-err-bg px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-err-text transition hover:border-err-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                Видалити
              </button>
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor={`${material.id}-title`} className="field-label">
                Заголовок
              </label>
              <input
                id={`${material.id}-title`}
                className="field"
                value={material.title}
                onChange={(event) =>
                  updateMaterial(material.id, { title: event.target.value })
                }
              />
            </div>

            <div>
              <label htmlFor={`${material.id}-category`} className="field-label">
                Категорія
              </label>
              <input
                id={`${material.id}-category`}
                className="field"
                list="reference-categories"
                value={material.category}
                onChange={(event) =>
                  updateMaterial(material.id, { category: event.target.value })
                }
              />
              <datalist id="reference-categories">
                <option value="Хімічна безпека" />
                <option value="Радіаційна безпека" />
                <option value="Домедична допомога" />
                <option value="Загальне" />
              </datalist>
            </div>

            <div>
              <label htmlFor={`${material.id}-summary`} className="field-label">
                Короткий опис
              </label>
              <input
                id={`${material.id}-summary`}
                className="field"
                value={material.summary}
                onChange={(event) =>
                  updateMaterial(material.id, { summary: event.target.value })
                }
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor={`${material.id}-content`} className="field-label">
                Текст довідки (Markdown: - список, **жирний**, *курсив*, `код`, [текст](https://…))
              </label>
              <AutoSizeTextarea
                id={`${material.id}-content`}
                className="field"
                rows={8}
                value={material.content}
                onChange={(event) =>
                  updateMaterial(material.id, { content: event.target.value })
                }
              />
            </div>

            <div>
              <label
                htmlFor={`${material.id}-source-label`}
                className="field-label"
              >
                Підпис джерела (необов’язково)
              </label>
              <input
                id={`${material.id}-source-label`}
                className="field"
                value={material.sourceLabel ?? ''}
                onChange={(event) =>
                  updateMaterial(material.id, {
                    sourceLabel: event.target.value || undefined,
                  })
                }
              />
            </div>

            <div>
              <label
                htmlFor={`${material.id}-source-url`}
                className="field-label"
              >
                URL джерела (необов’язково)
              </label>
              <input
                id={`${material.id}-source-url`}
                type="url"
                className="field"
                placeholder="https://"
                value={material.sourceUrl ?? ''}
                onChange={(event) =>
                  updateMaterial(material.id, {
                    sourceUrl: event.target.value || undefined,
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
