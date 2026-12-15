'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Bell, ChevronUp } from 'lucide-react';

export interface AndroidBannerNotification {
  id: string;
  title: string;
  message: string;
  created_at?: string;
  type?: string;
}

interface AndroidNotificationBannerProps {
  notification: AndroidBannerNotification | null;
  onOpen: (notif: AndroidBannerNotification) => void;
  onDismiss: () => void;
  autoDismissMs?: number;
}

export default function AndroidNotificationBanner({
  notification,
  onOpen,
  onDismiss,
  autoDismissMs = 6000,
}: AndroidNotificationBannerProps) {
  const [closing, setClosing] = useState(false);
  const touchStartY = useRef<number | null>(null);

  useEffect(() => {
    if (!notification) return;
    setClosing(false);
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(40);
      } catch {
        // Ignore on unsupported browsers
      }
    }
    const timer = window.setTimeout(() => {
      handleClose();
    }, autoDismissMs);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notification?.id, autoDismissMs]);

  if (!notification) return null;

  const handleClose = () => {
    setClosing(true);
    window.setTimeout(() => {
      onDismiss();
    }, 200);
  };

  const formattedTime = (() => {
    const raw = notification.created_at ? new Date(notification.created_at) : new Date();
    if (Number.isNaN(raw.getTime())) return 'now';
    return raw.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).toLowerCase();
  })();

  return (
    <>
      <style>{`
        @keyframes agriflowSlideDown {
          from { opacity: 0; transform: translateY(-28px) scale(0.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes agriflowSlideUp {
          from { opacity: 1; transform: translateY(0) scale(1); }
          to { opacity: 0; transform: translateY(-24px) scale(0.97); }
        }
      `}</style>
      <div
        role="dialog"
        aria-live="assertive"
        aria-label={notification.title}
        onClick={handleClose}
        className={`fixed inset-0 z-[9999] flex items-start justify-center px-3 pt-3 sm:pt-4 bg-[#d6ddd8]/40 backdrop-blur-md transition-opacity duration-200 ${
          closing ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div
          onClick={(e) => {
            e.stopPropagation();
            onOpen(notification);
          }}
          onTouchStart={(e) => {
            touchStartY.current = e.touches[0]?.clientY ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartY.current == null) return;
            const endY = e.changedTouches[0]?.clientY ?? touchStartY.current;
            if (touchStartY.current - endY > 30) {
              handleClose();
            }
            touchStartY.current = null;
          }}
          style={{
            animation: closing
              ? 'agriflowSlideUp 200ms ease-in forwards'
              : 'agriflowSlideDown 260ms cubic-bezier(0.22, 1, 0.36, 1) forwards',
          }}
          className="w-full max-w-md cursor-pointer select-none rounded-[20px] bg-white/85 backdrop-blur-xl border border-white/70 shadow-[0_14px_38px_rgba(15,23,42,0.16)] px-3.5 py-3 flex items-center gap-3"
        >
          {/* App logo */}
          <div className="w-10 h-10 rounded-full bg-white shadow-sm border border-gray-100 overflow-hidden shrink-0 flex items-center justify-center">
            <img
              src="/logo-icon.jpeg"
              alt="Sri Siva Sai Seeds"
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] text-gray-600 font-medium">
              <span className="truncate">Sri Siva Sai Seeds</span>
              <span aria-hidden="true">•</span>
              <span className="shrink-0">{formattedTime}</span>
            </div>
            <p className="text-[13.5px] font-bold text-gray-900 leading-snug truncate mt-0.5">
              {notification.title || 'AgriFlow Notification'}
            </p>
            {notification.message && (
              <p className="text-[12px] text-gray-700 leading-snug line-clamp-2 mt-0.5">
                {notification.message}
              </p>
            )}
          </div>

          {/* Right controls */}
          <div className="flex flex-col items-end justify-between gap-1.5 shrink-0">
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={(e) => {
                e.stopPropagation();
                handleClose();
              }}
              className="p-0.5 rounded-full text-gray-500 hover:text-gray-800 hover:bg-black/5 transition-colors"
            >
              <ChevronUp size={15} />
            </button>
            <div className="w-7 h-7 rounded-full bg-gray-900/10 flex items-center justify-center text-gray-700">
              <Bell size={14} />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
