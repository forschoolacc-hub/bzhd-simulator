import { ExternalLink, Info, PhoneCall } from 'lucide-react';
import type { SourceItem } from '../types/simulator';
import { Markdown } from './Markdown';

interface FooterProps {
  disclaimer: string;
  sources: SourceItem[];
  onOpenSources: () => void;
  onHome: () => void;
}

const EMERGENCY_NUMBERS = [
  { number: '112', label: 'Єдиний номер екстреної допомоги' },
  { number: '101', label: 'Пожежно-рятувальна служба' },
  { number: '103', label: 'Екстрена медична допомога' },
];

export function Footer({
  disclaimer,
  sources,
  onOpenSources,
  onHome,
}: FooterProps) {
  return (
    <footer className="mt-12 bg-ink text-sheet">
      <div className="h-1 w-full bg-rust" aria-hidden="true" />
      <div className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
        <div className="grid gap-8 md:grid-cols-[1.4fr_1fr_1fr] md:gap-10">
          {/* Brand + disclaimer */}
          <div>
            <button
              type="button"
              onClick={onHome}
              className="group inline-flex items-center gap-3 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f0b89f] focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
              aria-label="БЖД-Симулятор — на головну"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center border border-sheet/30 bg-sheet font-mono text-xs font-bold tracking-tight text-ink">
                БЖД
              </span>
              <span>
                <span className="block font-serif text-xl font-bold leading-tight text-sheet decoration-rust decoration-2 underline-offset-4 group-hover:underline">
                  БЖД-Симулятор
                </span>
                <span className="mt-0.5 block font-mono text-[10px] uppercase tracking-[0.14em] text-sheet/55">
                  Безпека життєдіяльності та цивільний захист
                </span>
              </span>
            </button>

            <div className="mt-4 flex items-start gap-2.5 border-l-2 border-rust pl-3">
              <Info
                className="mt-0.5 h-4 w-4 shrink-0 text-[#f0b89f]"
                aria-hidden="true"
              />
              <Markdown
                text={disclaimer}
                className="space-y-2 text-xs italic leading-relaxed text-sheet/75 sm:text-sm [&_a]:text-[#f0b89f] [&_a]:decoration-[#f0b89f] [&_blockquote]:border-sheet/25 [&_blockquote]:text-sheet/70 [&_code]:border-sheet/20 [&_code]:bg-white/10 [&_code]:text-sheet [&_h3]:text-sheet [&_h4]:text-sheet [&_h5]:text-sheet [&_strong]:text-sheet"
              />
            </div>
          </div>

          {/* Official resources */}
          <div>
            <h2 className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#f0b89f]">
              Офіційні ресурси
            </h2>
            {sources.length > 0 ? (
              <ul className="mt-2 space-y-0.5">
                {sources.map((source) => (
                  <li key={source.id}>
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={source.url}
                      className="group inline-flex min-h-[44px] items-center gap-2 py-1.5 text-sm font-medium text-sheet/80 underline-offset-4 transition hover:text-sheet hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f0b89f] focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                    >
                      <ExternalLink
                        className="h-3.5 w-3.5 shrink-0 text-[#f0b89f]"
                        aria-hidden="true"
                      />
                      <span>{source.urlLabel ?? source.name}</span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-sheet/60">
                Джерела ще не додані.
              </p>
            )}
            <button
              type="button"
              onClick={onOpenSources}
              className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#f0b89f] underline decoration-[#f0b89f]/50 underline-offset-4 transition hover:text-sheet hover:decoration-sheet focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f0b89f] focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
            >
              Усі джерела та довідка
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>

          {/* Emergency contacts */}
          <div>
            <h2 className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#f0b89f]">
              Екстрені служби
            </h2>
            <ul className="mt-3 space-y-2">
              {EMERGENCY_NUMBERS.map((item) => (
                <li key={item.number}>
                  <a
                    href={`tel:${item.number}`}
                    title={`Зателефонувати ${item.number}`}
                    className="group flex min-h-[48px] items-center gap-3 rounded-sm border border-sheet/15 bg-white/[0.04] px-3 py-2.5 transition hover:border-rust hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f0b89f] focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                  >
                    <span className="font-mono text-base font-bold tabular-nums text-sheet transition group-hover:text-[#f0b89f]">
                      {item.number}
                    </span>
                    <span className="text-xs leading-snug text-sheet/70">
                      {item.label}
                    </span>
                    <PhoneCall
                      className="ml-auto h-3.5 w-3.5 shrink-0 text-sheet/45 transition group-hover:text-[#f0b89f]"
                      aria-hidden="true"
                    />
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs leading-relaxed text-sheet/55">
              У реальній надзвичайній ситуації телефонуйте за цими номерами та
              дійте за офіційними вказівками.
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-sheet/15 pt-4 font-mono text-[10px] uppercase tracking-[0.1em] text-sheet/45 sm:flex-row sm:items-center sm:justify-between">
          <span>Навчальний тренажер · БЖД-Симулятор</span>
          <span>ДСНС · МОЗ · Dovidka.info · UATOM · TCCC</span>
        </div>
      </div>
    </footer>
  );
}
