import { useEffect, useState } from 'react';
import { BookOpen, ExternalLink, Info, X } from 'lucide-react';
import type { ReferenceMaterial, SourceItem } from '../types/simulator';
import { Markdown } from './Markdown';

interface SourcesModalProps {
  sources: SourceItem[];
  referenceMaterials: ReferenceMaterial[];
  disclaimer: string;
  onClose: () => void;
}

export function SourcesModal({
  sources,
  referenceMaterials,
  disclaimer,
  onClose,
}: SourcesModalProps) {
  const [tab, setTab] = useState<'reference' | 'sources'>('reference');

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const linkClass =
    'inline-flex min-h-[44px] items-center gap-1.5 rounded-sm border border-line-strong bg-sheet px-3 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-rust underline-offset-2 transition hover:border-rust hover:bg-[#f7e9df] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-sheet';

  const tabClass = (active: boolean) =>
    `inline-flex min-h-[44px] items-center rounded-sm border px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-sheet ${
      active
        ? 'border-ink bg-ink text-sheet'
        : 'border-line-strong bg-sheet text-ink hover:border-ink hover:bg-[#f4efe4]'
    }`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/65 p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sources-modal-title"
        className="my-auto w-full max-w-3xl rounded-sm border border-ink bg-sheet p-4 shadow-[8px_8px_0_rgba(0,0,0,0.28)] sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="relative border-b border-line pb-4">
          <div className="flex items-center gap-3 pr-12">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center border border-ink bg-ink text-sheet">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="sources-modal-title"
                className="font-serif text-lg font-bold leading-tight text-ink sm:text-xl"
              >
                Довідкові матеріали
              </h2>
              <p className="mt-0.5 font-mono text-[10px] uppercase leading-snug tracking-[0.1em] text-ink-soft">
                Пам’ятки · протоколи · офіційні джерела
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити"
            className="absolute right-0 top-0 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-line-strong text-ink-soft transition hover:border-ink hover:bg-[#e9e3d7] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-sheet"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div
          className="mt-4 flex flex-wrap gap-2 border-b border-line pb-3"
          role="tablist"
          aria-label="Розділи довідки"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'reference'}
            onClick={() => setTab('reference')}
            className={tabClass(tab === 'reference')}
          >
            Довідник · {referenceMaterials.length}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'sources'}
            onClick={() => setTab('sources')}
            className={tabClass(tab === 'sources')}
          >
            Джерела · {sources.length}
          </button>
        </div>

        {tab === 'reference' && (
          <div className="mt-4 space-y-3">
            {referenceMaterials.length === 0 ? (
              <p className="border-l-2 border-line-strong bg-[#f4efe4] px-3 py-3 text-sm text-ink-soft">
                Довідкові матеріали ще не додані. Відкрийте «Редактор» →
                «Довідка», щоб створити першу пам’ятку.
              </p>
            ) : (
              <ol className="space-y-3">
                {referenceMaterials.map((material, index) => (
                  <li
                    key={material.id}
                    className="rounded-sm border border-line-strong bg-[#f7f3ea] p-4 sm:p-5"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-rust">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="inline-flex items-center border border-line-strong bg-sheet px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-soft">
                        {material.category}
                      </span>
                    </div>
                    <h3 className="mt-2 font-serif text-xl font-bold leading-snug text-ink">
                      <Markdown inline text={material.title} />
                    </h3>
                    <Markdown
                      text={material.summary}
                      className="mt-1.5 text-sm leading-relaxed text-ink-soft"
                    />
                    <Markdown
                      text={material.content}
                      className="mt-3 space-y-2.5 text-sm leading-relaxed text-ink sm:text-[15px]"
                    />
                    {material.sourceUrl && (
                      <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-soft">
                          Джерело:
                        </span>
                        <a
                          href={material.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={material.sourceUrl}
                          className={linkClass}
                        >
                          <ExternalLink
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          {material.sourceLabel
                            ? `${material.sourceLabel} — відкрити`
                            : 'Відкрити в браузері'}
                        </a>
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}

        {tab === 'sources' && (
          <div className="mt-4">
            {sources.length === 0 ? (
              <p className="border-l-2 border-line-strong bg-[#f4efe4] px-3 py-3 text-sm text-ink-soft">
                Джерела ще не додані. Відкрийте «Редактор» → «Довідка», щоб
                додати офіційні ресурси.
              </p>
            ) : (
              <ol className="space-y-3">
                {sources.map((source, index) => (
                  <li
                    key={source.id}
                    className="rounded-sm border border-line-strong bg-[#f7f3ea] p-3.5 sm:p-4"
                  >
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 font-mono text-[11px] font-bold text-rust">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-bold text-ink sm:text-[15px]">
                          <Markdown inline text={source.name} />
                        </h3>
                        <Markdown
                          text={source.description}
                          className="mt-1.5 text-xs leading-relaxed text-ink-soft sm:text-sm"
                        />
                        <div className="mt-3 flex flex-wrap gap-2">
                          <a
                            href={source.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={source.url}
                            className={linkClass}
                          >
                            <ExternalLink
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            Відкрити: {source.urlLabel ?? source.url}
                          </a>
                          {source.secondaryUrl && (
                            <a
                              href={source.secondaryUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={source.secondaryUrl}
                              className={linkClass}
                            >
                              <ExternalLink
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              Відкрити:{' '}
                              {source.secondaryUrlLabel ?? source.secondaryUrl}
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}

        <div className="mt-5 flex items-start gap-2.5 border border-line-strong bg-[#f4efe4] p-3.5 text-xs leading-relaxed text-ink-soft sm:text-sm">
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-ink-soft"
            aria-hidden="true"
          />
          <div className="italic">
            <Markdown inline text={disclaimer} />
          </div>
        </div>
      </div>
    </div>
  );
}
