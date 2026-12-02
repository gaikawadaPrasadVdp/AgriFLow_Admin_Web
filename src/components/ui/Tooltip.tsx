'use client';

import React, { useEffect, useId, useRef, useState } from 'react';

export interface TooltipProps {
  content: string;
  children: React.ReactNode;
  delayMs?: number;
  position?: 'top' | 'bottom' | 'top-end';
}

/**
 * Hover Delay (~300ms) & keyboard-accessible tooltip wrapper.
 * Prevents distracting flashes when users sweep across dense action toolbars.
 */
export function Tooltip({ content, children, delayMs = 300, position = 'top' }: TooltipProps) {
  const [open, setOpen] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tooltipId = useId();

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => () => clearTimer(), []);

  const show = () => {
    clearTimer();
    timerRef.current = setTimeout(() => setOpen(true), delayMs);
  };

  const hide = () => {
    clearTimer();
    setOpen(false);
  };

  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      aria-describedby={open ? tooltipId : undefined}
    >
      {children}
      {open && (
        <span
          id={tooltipId}
          role="tooltip"
          className={`pointer-events-none absolute z-50 whitespace-nowrap rounded-lg bg-gray-900 px-2.5 py-1 text-[11px] font-medium text-white shadow-lg transition-opacity duration-150 ${
            position === 'top-end'
              ? 'bottom-full mb-2 right-0'
              : position === 'top'
                ? 'bottom-full mb-2 left-1/2 -translate-x-1/2'
                : 'top-full mt-2 left-1/2 -translate-x-1/2'
          }`}
        >
          {content}
        </span>
      )}
    </span>
  );
}

export default Tooltip;
