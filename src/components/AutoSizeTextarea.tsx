import { useCallback, useEffect, useRef } from 'react';
import type { TextareaHTMLAttributes } from 'react';

/**
 * Багаторядкове поле, яке автоматично підлаштовує висоту під текст.
 * На мобільних при фокусі поле додатково збільшується, щоб було видно
 * більше тексту під час редагування, і повертається до звичайної висоти
 * після втрати фокусу. Висота обмежена половиною видимої області екрана
 * (з урахуванням відкритої екранної клавіатури).
 */
export function AutoSizeTextarea({
  className = '',
  rows = 3,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  const resize = useCallback(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    const isMobile = window.matchMedia('(max-width: 767px)').matches;
    const isFocused = document.activeElement === element;
    const viewportHeight =
      window.visualViewport?.height ?? window.innerHeight;
    const maxHeight = Math.max(220, Math.round(viewportHeight * 0.55));
    const focusedMinHeight = Math.min(
      260,
      Math.round(viewportHeight * 0.5),
    );

    element.style.height = 'auto';
    const contentHeight = element.scrollHeight;
    let targetHeight = contentHeight;
    if (isMobile && isFocused) {
      targetHeight = Math.max(targetHeight, focusedMinHeight);
    }
    targetHeight = Math.max(64, Math.min(targetHeight, maxHeight));
    element.style.height = `${targetHeight}px`;
    element.style.overflowY = contentHeight > maxHeight ? 'auto' : 'hidden';
  }, []);

  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    let frame: number | null = null;
    let focusTimer: number | null = null;

    const scheduleResize = () => {
      if (frame !== null) {
        window.cancelAnimationFrame(frame);
      }
      frame = window.requestAnimationFrame(() => {
        frame = null;
        resize();
      });
    };

    const handleFocus = () => {
      scheduleResize();
      if (window.matchMedia('(max-width: 767px)').matches) {
        if (focusTimer !== null) {
          window.clearTimeout(focusTimer);
        }
        focusTimer = window.setTimeout(() => {
          focusTimer = null;
          resize();
          if (document.activeElement === element) {
            element.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          }
        }, 300);
      }
    };

    element.addEventListener('focus', handleFocus);
    element.addEventListener('blur', scheduleResize);
    element.addEventListener('input', scheduleResize);
    window.addEventListener('resize', scheduleResize);
    window.visualViewport?.addEventListener('resize', scheduleResize);
    resize();

    return () => {
      if (frame !== null) {
        window.cancelAnimationFrame(frame);
      }
      if (focusTimer !== null) {
        window.clearTimeout(focusTimer);
      }
      element.removeEventListener('focus', handleFocus);
      element.removeEventListener('blur', scheduleResize);
      element.removeEventListener('input', scheduleResize);
      window.removeEventListener('resize', scheduleResize);
      window.visualViewport?.removeEventListener('resize', scheduleResize);
    };
  }, [resize]);

  useEffect(() => {
    resize();
  }, [props.value, resize]);

  return (
    <textarea
      ref={ref}
      rows={rows}
      className={`field resize-none ${className}`.trim()}
      {...props}
    />
  );
}
