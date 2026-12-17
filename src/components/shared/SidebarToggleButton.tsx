'use client';

import React from 'react';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { Tooltip } from '@/components/ui/Tooltip';

export interface SidebarToggleButtonProps {
  isOpen: boolean;
  onToggle: () => void;
}

export default function SidebarToggleButton({ isOpen, onToggle }: SidebarToggleButtonProps) {
  const label = isOpen ? 'Hide Sidebar' : 'Show Sidebar';

  return (
    <Tooltip content={label} position="bottom">
      <button
        type="button"
        onClick={onToggle}
        aria-label={label}
        aria-expanded={isOpen}
        className="flex-shrink-0 flex items-center justify-center p-2 rounded-lg bg-transparent text-gray-600 hover:bg-emerald-50 hover:text-emerald-700 active:scale-95 transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
      >
        {isOpen ? (
          <PanelLeftClose size={20} className="transition-transform duration-200" />
        ) : (
          <PanelLeftOpen size={20} className="transition-transform duration-200" />
        )}
      </button>
    </Tooltip>
  );
}
