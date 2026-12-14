import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type {
  CSSProperties,
  KeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from 'react';

interface ActiveDrag {
  id: string;
  pointerId: number;
  startX: number;
  startY: number;
  active: boolean;
  targetId: string | null;
}

interface UseSortableListOptions {
  onReorder: (fromId: string, toId: string) => void;
  onKeyboardMove?: (id: string, direction: -1 | 1) => void;
}

interface HandleProps {
  onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerUp: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerCancel: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
  'aria-label': string;
  title: string;
}

/**
 * Перетягування елементів списку (працює з мишею й дотиком через Pointer Events).
 * Візуально елемент «їде» за пальцем/курсором, цільовий елемент підсвічується,
 * а порядок застосовується після відпускання. Клавіші зі стрілками на ручці
 * також переміщують елемент (для доступності).
 */
export function useSortableList({
  onReorder,
  onKeyboardMove,
}: UseSortableListOptions) {
  const listId = useId();
  const activeRef = useRef<ActiveDrag | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const frameRef = useRef<number | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [targetId, setTargetId] = useState<string | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const stopAutoScroll = useCallback(() => {
    if (frameRef.current !== null) {
      window.cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
  }, []);

  useEffect(() => stopAutoScroll, [stopAutoScroll]);

  const updateTargetAt = useCallback(
    (clientX: number, clientY: number) => {
      const active = activeRef.current;
      if (!active) {
        return;
      }
      const elements = document.elementsFromPoint(clientX, clientY);
      const targetElement = elements.find(
        (element): element is HTMLElement =>
          element instanceof HTMLElement &&
          typeof element.dataset.sortId === 'string' &&
          element.dataset.sortList === listId &&
          element.dataset.sortId !== active.id,
      );
      const overId = targetElement?.dataset.sortId;
      if (overId) {
        active.targetId = overId;
        setTargetId(overId);
      }
    },
    [listId],
  );

  const startAutoScroll = useCallback(() => {
    if (frameRef.current !== null) {
      return;
    }
    const tick = () => {
      const active = activeRef.current;
      if (!active || !active.active) {
        frameRef.current = null;
        return;
      }
      const { x, y } = pointerRef.current;
      const edge = 96;
      const maxSpeed = 16;
      let delta = 0;
      if (y < edge) {
        delta = -Math.ceil(((edge - y) / edge) * maxSpeed);
      } else if (y > window.innerHeight - edge) {
        delta = Math.ceil(
          ((y - (window.innerHeight - edge)) / edge) * maxSpeed,
        );
      }
      if (delta !== 0) {
        window.scrollBy(0, delta);
        // Після прокрутки під пальцем може опинитися інший елемент.
        requestAnimationFrame(() => updateTargetAt(x, y));
      }
      frameRef.current = window.requestAnimationFrame(tick);
    };
    frameRef.current = window.requestAnimationFrame(tick);
  }, [updateTargetAt]);

  const finish = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement> | null, cancel: boolean) => {
      const active = activeRef.current;
      if (!active) {
        return;
      }
      activeRef.current = null;
      stopAutoScroll();
      if (event) {
        try {
          event.currentTarget.releasePointerCapture(active.pointerId);
        } catch {
          // pointer capture may already be released
        }
      }
      setDraggingId(null);
      setTargetId(null);
      setOffset({ x: 0, y: 0 });
      if (
        !cancel &&
        active.active &&
        active.targetId &&
        active.targetId !== active.id
      ) {
        onReorder(active.id, active.targetId);
      }
    },
    [onReorder, stopAutoScroll],
  );

  const getItemProps = useCallback(
    (id: string) => ({
      'data-sort-id': id,
      'data-sort-list': listId,
    }),
    [listId],
  );

  const getHandleProps = useCallback(
    (id: string): HandleProps => ({
      onPointerDown: (event) => {
        if (event.pointerType === 'mouse' && event.button !== 0) {
          return;
        }
        if (event.currentTarget.disabled) {
          return;
        }
        event.preventDefault();
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // ignore
        }
        activeRef.current = {
          id,
          pointerId: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          active: false,
          targetId: id,
        };
        setDraggingId(id);
        setTargetId(id);
        setOffset({ x: 0, y: 0 });
      },
      onPointerMove: (event) => {
        const active = activeRef.current;
        if (!active || active.pointerId !== event.pointerId) {
          return;
        }
        const dx = event.clientX - active.startX;
        const dy = event.clientY - active.startY;
        if (!active.active) {
          if (Math.hypot(dx, dy) < 4) {
            return;
          }
          active.active = true;
          startAutoScroll();
        }
        event.preventDefault();
        pointerRef.current = { x: event.clientX, y: event.clientY };
        setOffset({ x: dx, y: dy });
        updateTargetAt(event.clientX, event.clientY);
      },
      onPointerUp: (event) => {
        const active = activeRef.current;
        if (!active || active.pointerId !== event.pointerId) {
          return;
        }
        finish(event, false);
      },
      onPointerCancel: (event) => {
        const active = activeRef.current;
        if (!active || active.pointerId !== event.pointerId) {
          return;
        }
        finish(event, true);
      },
      onKeyDown: (event) => {
        if (!onKeyboardMove) {
          return;
        }
        if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
          event.preventDefault();
          onKeyboardMove(id, -1);
        } else if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
          event.preventDefault();
          onKeyboardMove(id, 1);
        }
      },
      'aria-label':
        'Перетягніть, щоб змінити порядок. Клавіші зі стрілками також переміщують елемент.',
      title:
        'Перетягніть, щоб змінити порядок (працюють і стрілки клавіатури)',
    }),
    [finish, onKeyboardMove, startAutoScroll, updateTargetAt],
  );

  const getItemStyle = useCallback(
    (id: string): CSSProperties =>
      draggingId === id
        ? {
            transform: `translate(${offset.x}px, ${offset.y}px)`,
            position: 'relative',
            zIndex: 40,
            opacity: 0.88,
            transition: 'none',
          }
        : {},
    [draggingId, offset.x, offset.y],
  );

  const isDragging = useCallback(
    (id: string) => draggingId === id,
    [draggingId],
  );

  const isTarget = useCallback(
    (id: string) =>
      draggingId !== null && targetId === id && draggingId !== id,
    [draggingId, targetId],
  );

  return {
    getItemProps,
    getHandleProps,
    getItemStyle,
    isDragging,
    isTarget,
  };
}
