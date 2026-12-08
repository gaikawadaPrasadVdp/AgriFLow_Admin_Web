'use client';

import React, { useCallback, useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { X } from 'lucide-react';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl';
  isLoading?: boolean;
}

/**
 * Shared modal keyboard & initial-focus guard:
 * - Closes ONLY on Escape (when !isLoading).
 * - Moves focus into the first editable field on open so background trigger buttons
 *   or top-right X buttons never accidentally receive a Spacebar press.
 * - Stops Spacebar keydown from bubbling out of the modal container.
 */
export function useModalDialog(
  isOpen: boolean,
  onClose: () => void,
  isLoading: boolean = false
) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const mouseDownOnBackdropRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const isLoadingRef = useRef(isLoading);
  onCloseRef.current = onClose;
  isLoadingRef.current = isLoading;

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      const container = dialogRef.current;
      if (!container) return;
      // Do not steal focus if the user has already focused an element inside the modal
      if (document.activeElement && container.contains(document.activeElement) && document.activeElement !== container) {
        return;
      }
      const firstInput = container.querySelector<HTMLElement>(
        'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([disabled]):not([readonly]), select:not([disabled]), textarea:not([disabled])'
      );
      if (firstInput) {
        firstInput.focus({ preventScroll: true });
      } else if (!container.contains(document.activeElement)) {
        container.focus({ preventScroll: true });
      }
    }, 10);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoadingRef.current) {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleOverlayMouseDown = useCallback((e: React.MouseEvent<HTMLElement>) => {
    mouseDownOnBackdropRef.current = e.target === e.currentTarget;
  }, []);

  const handleOverlayClick = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      const shouldClose =
        !isLoading &&
        e.target === e.currentTarget &&
        mouseDownOnBackdropRef.current &&
        e.detail > 0;
      mouseDownOnBackdropRef.current = false;
      if (shouldClose) onClose();
    },
    [isLoading, onClose]
  );

  const handleContentMouseDown = useCallback((e: React.MouseEvent<HTMLElement>) => {
    mouseDownOnBackdropRef.current = false;
    e.stopPropagation();
  }, []);

  const handleContentClick = useCallback((e: React.MouseEvent<HTMLElement>) => {
    e.stopPropagation();
  }, []);

  const handleContentKeyDown = useCallback((e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === ' ') {
      e.stopPropagation();
    }
  }, []);

  return {
    dialogRef,
    overlayProps: {
      onMouseDown: handleOverlayMouseDown,
      onClick: handleOverlayClick,
    },
    contentProps: {
      ref: dialogRef,
      role: 'dialog' as const,
      'aria-modal': true,
      tabIndex: -1,
      onMouseDown: handleContentMouseDown,
      onClick: handleContentClick,
      onKeyDown: handleContentKeyDown,
    },
  };
}

export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  maxWidth = 'lg',
  isLoading = false,
}: ModalProps) {
  const { overlayProps, contentProps } = useModalDialog(isOpen, onClose, isLoading);

  if (!isOpen) return null;

  const maxWidths = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-3xl',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      {...overlayProps}
    >
      {/* Backdrop */}
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity animate-fadeIn pointer-events-none" />

      {/* Modal Dialog */}
      <div
        {...contentProps}
        className={cn(
          'relative w-full bg-white rounded-2xl shadow-2xl border border-slate-200/80 z-10 overflow-hidden transform transition-all animate-scaleUp my-8 focus:outline-none',
          maxWidths[maxWidth]
        )}
      >
        {/* Header */}
        {(title || description) && (
          <div className="px-6 pt-6 pb-4 border-b border-slate-100 flex items-start justify-between gap-4">
            <div>
              {title && (
                <h3 className="text-xl font-bold text-slate-900">{title}</h3>
              )}
              {description && (
                <p className="mt-1 text-sm text-slate-500">{description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Content */}
        <div className="p-6 max-h-[75vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
