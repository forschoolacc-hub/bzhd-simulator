import { BookOpen, Pencil, QrCode } from 'lucide-react';

interface HeaderProps {
  onOpenQr: () => void;
  onOpenSources: () => void;
  onOpenEditor?: () => void;
  onHome?: () => void;
}

export function Header({
  onOpenQr,
  onOpenSources,
  onOpenEditor,
  onHome,
}: HeaderProps) {
  const brand = (
    <>
      <span className="sr-only sm:hidden">БЖД-Симулятор</span>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center border border-ink bg-ink font-mono text-[11px] font-bold tracking-tight text-sheet">
        БЖД
      </span>
      <span className="hidden min-w-0 text-left sm:block">
        <span className="block font-serif text-base font-bold leading-tight text-ink decoration-rust decoration-2 underline-offset-4 group-hover:underline">
          БЖД-Симулятор
        </span>
        <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-ink-soft">
          Безпека життєдіяльності
        </span>
      </span>
    </>
  );

  const navButton =
    'inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-sm border px-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-sheet sm:px-3';

  return (
    <header className="sticky top-0 z-30 border-b border-line-strong bg-sheet/95 backdrop-blur">
      <div className="h-1 w-full bg-rust" aria-hidden="true" />
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2">
        <button
          type="button"
          onClick={onHome}
          title="На головну"
          className="group flex min-w-0 items-center gap-2.5 rounded-sm transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-sheet"
          aria-label="БЖД-Симулятор — повернутися на головний екран"
        >
          {brand}
        </button>

        <nav
          className="flex shrink-0 items-center gap-1.5 sm:gap-2"
          aria-label="Основна навігація"
        >
          {onOpenEditor && (
            <button
              type="button"
              onClick={onOpenEditor}
              title="Редактор наповнення"
              aria-label="Редактор наповнення"
              className={`${navButton} border-line-strong bg-transparent text-ink hover:border-ink hover:bg-[#e9e3d7]`}
            >
              <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Редактор</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenQr}
            title="Відкрити на телефоні (QR)"
            aria-label="Відкрити на телефоні (QR)"
            className={`${navButton} border-rust bg-rust text-sheet hover:border-rust-dark hover:bg-rust-dark`}
          >
            <QrCode className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>QR</span>
          </button>
          <button
            type="button"
            onClick={onOpenSources}
            title="Довідкові матеріали та джерела"
            aria-label="Довідкові матеріали та джерела"
            className={`${navButton} border-line-strong bg-transparent text-ink hover:border-ink hover:bg-[#e9e3d7]`}
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Довідка</span>
          </button>
        </nav>
      </div>
    </header>
  );
}
