'use client';

import React from 'react';
import { Check, X } from 'lucide-react';

export interface WorkflowStep {
  key: string;
  label: string;
}

export interface WorkflowStepperProps {
  steps: WorkflowStep[];
  currentKey: string;
  failedKeys?: string[];
}

/**
 * Goal Gradient workflow progress stepper for multi-stage operations
 * (grain sale review -> payout, booking inspection, etc.).
 */
export function WorkflowStepper({
  steps,
  currentKey,
  failedKeys = ['rejected', 'cancelled'],
}: WorkflowStepperProps) {
  const isFailed = failedKeys.includes(currentKey);
  const activeIdx = steps.findIndex((s) => s.key === currentKey);
  const resolvedIdx = activeIdx >= 0 ? activeIdx : 0;

  return (
    <div className="w-full py-2" aria-label="Workflow progress">
      <div className="flex items-center justify-between gap-1">
        {steps.map((step, idx) => {
          const done = !isFailed && (idx < resolvedIdx || (idx === steps.length - 1 && currentKey === step.key));
          const active = !isFailed && idx === resolvedIdx && !done;
          return (
            <React.Fragment key={step.key}>
              <div className="flex flex-col items-center gap-1 min-w-0">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-all duration-300 ${
                    isFailed && idx === 0
                      ? 'bg-red-500 border-red-500 text-white'
                      : done
                      ? 'bg-primary-600 border-primary-600 text-white'
                      : active
                      ? 'bg-amber-400 border-amber-500 text-white shadow-sm'
                      : 'bg-gray-100 border-gray-300 text-gray-400'
                  }`}
                >
                  {isFailed && idx === 0 ? (
                    <X size={13} />
                  ) : done ? (
                    <Check size={13} />
                  ) : (
                    idx + 1
                  )}
                </div>
                <span
                  className={`text-[10px] font-semibold text-center leading-tight truncate max-w-[74px] ${
                    isFailed
                      ? 'text-red-600'
                      : done || active
                      ? 'text-gray-800'
                      : 'text-gray-400'
                  }`}
                >
                  {step.label}
                </span>
              </div>
              {idx < steps.length - 1 && (
                <div
                  className={`flex-1 h-0.5 -mt-4 rounded-full transition-colors duration-300 ${
                    !isFailed && idx < resolvedIdx ? 'bg-primary-500' : 'bg-gray-200'
                  }`}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}

export default WorkflowStepper;
