import { useState, useRef, useEffect, useCallback } from 'react';

/**
 * Enables native-feeling vertical swipe-down-to-close on bottom-sheet modals
 * without interfering with normal inner vertical scrolling or horizontal carousels.
 */
export function useBottomSheetSwipe({ isOpen, onClose, scrollRef = null, threshold = 95 }) {
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const touchStartY = useRef(0);
  const touchStartX = useRef(0);
  const touchStartTime = useRef(0);
  const canDragRef = useRef(false);
  const activeDragRef = useRef(false);

  useEffect(() => {
    if (!isOpen) {
      setDragY(0);
      setIsDragging(false);
      canDragRef.current = false;
      activeDragRef.current = false;
    }
  }, [isOpen]);

  const onTouchStart = useCallback((e) => {
    if (!e.touches || e.touches.length !== 1) return;
    const touch = e.touches[0];
    touchStartY.current = touch.clientY;
    touchStartX.current = touch.clientX;
    touchStartTime.current = Date.now();
    activeDragRef.current = false;

    const scrollEl = scrollRef?.current;
    const atTop = !scrollEl || scrollEl.scrollTop <= 2;
    canDragRef.current = atTop;
  }, [scrollRef]);

  const onTouchMove = useCallback((e) => {
    if (!canDragRef.current || !e.touches || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const deltaY = touch.clientY - touchStartY.current;
    const deltaX = touch.clientX - touchStartX.current;

    if (!activeDragRef.current) {
      if (deltaY < 8 || Math.abs(deltaX) > Math.abs(deltaY)) {
        if (Math.abs(deltaX) > 12 || deltaY < -6) {
          canDragRef.current = false;
        }
        return;
      }
      activeDragRef.current = true;
      setIsDragging(true);
    }

    if (deltaY > 0) {
      const resisted = deltaY > 220 ? 220 + (deltaY - 220) * 0.45 : deltaY;
      setDragY(resisted);
    } else {
      setDragY(0);
    }
  }, []);

  const onTouchEnd = useCallback(() => {
    if (!activeDragRef.current) {
      canDragRef.current = false;
      return;
    }
    const elapsed = Math.max(1, Date.now() - touchStartTime.current);
    const velocity = dragY / elapsed;

    if (dragY >= threshold || (dragY > 45 && velocity > 0.55)) {
      setIsDragging(false);
      setDragY(0);
      canDragRef.current = false;
      activeDragRef.current = false;
      if (onClose) onClose();
    } else {
      setIsDragging(false);
      setDragY(0);
      canDragRef.current = false;
      activeDragRef.current = false;
    }
  }, [dragY, threshold, onClose]);

  const sheetStyle = dragY > 0
    ? {
        transform: `translateY(${dragY}px)`,
        transition: isDragging ? 'none' : 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
      }
    : undefined;

  return {
    sheetTouchProps: {
      onTouchStart,
      onTouchMove,
      onTouchEnd,
      onTouchCancel: onTouchEnd
    },
    sheetStyle
  };
}
