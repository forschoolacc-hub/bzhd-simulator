import { useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { QrCode, X } from 'lucide-react';

interface QrModalProps {
  onClose: () => void;
}

export function QrModal({ onClose }: QrModalProps) {
  const url = typeof window !== 'undefined' ? window.location.href : '';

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/65 p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="qr-modal-title"
        className="my-auto w-full max-w-md rounded-sm border border-ink bg-sheet p-5 shadow-[8px_8px_0_rgba(0,0,0,0.28)] sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="relative border-b border-line pb-4">
          <div className="flex items-center gap-3 pr-12">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center border border-ink bg-ink text-sheet">
              <QrCode className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="qr-modal-title"
                className="font-serif text-lg font-bold leading-tight text-ink sm:text-xl"
              >
                Відкрити на телефоні
              </h2>
              <p className="mt-0.5 font-mono text-[10px] uppercase leading-snug tracking-[0.1em] text-ink-soft">
                Режим семінару · QR-доступ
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

        <div className="mt-5 flex justify-center">
          <div className="w-full max-w-[300px] border-2 border-ink bg-white p-4">
            <QRCodeSVG
              value={url}
              size={268}
              level="M"
              bgColor="#FFFFFF"
              fgColor="#000000"
              className="h-auto w-full"
              role="img"
              aria-label={`QR-код для відкриття сторінки ${url}`}
            />
          </div>
        </div>

        <p className="mt-4 text-center text-sm leading-relaxed text-ink-soft">
          Наведіть камеру смартфона на QR-код, щоб відкрити тренажер у
          браузері. Код містить поточну адресу сторінки.
        </p>
        <p className="mt-3 break-all rounded-sm border border-line-strong bg-[#f4efe4] px-3 py-2 text-center font-mono text-[11px] text-ink-soft">
          {url}
        </p>
        {url.includes('localhost') || url.includes('127.0.0.1') ? (
          <p className="mt-3 border-l-2 border-warn-border bg-warn-bg px-3 py-2 text-xs leading-relaxed text-warn-text">
            Зараз сторінка відкрита за локальною адресою — телефон не зможе її
            відкрити. Запустіть сервер із параметром{' '}
            <code className="whitespace-nowrap font-mono text-[11px]">
              --host
            </code>{' '}
            або опублікуйте збірку на GitHub Pages, і QR-код працюватиме для
            всіх.
          </p>
        ) : null}
      </div>
    </div>
  );
}
