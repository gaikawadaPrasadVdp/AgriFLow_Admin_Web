'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { HelpCircle, ChevronDown, ChevronUp, Phone, Shield, FileText } from 'lucide-react';

const SUPPORT_PHONE = '+91 9502662924';

const MANAGER_FAQS = [
  {
    q: 'How do I approve a seed request?',
    a: 'Open Seed Purchase, select a pending request, review its details, then choose Approve. Choose Reject to decline it.',
  },
  {
    q: 'How do I create a new visit slot?',
    a: 'Open Farm Visits and schedule a visit by choosing the crop, date, and staff member, then submit.',
  },
  {
    q: 'How do I mark a grain sale as paid?',
    a: 'Open Grain Sales, select the sale, and choose Mark Paid after confirming the payment.',
  },
  {
    q: 'How do I manage warehouse booking slots?',
    a: 'Open Booking Slot to view incoming grain delivery slots, inspect quality/weight details, and update booking statuses.',
  },
];

export default function HelpSupportView() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="animate-fade-in max-w-3xl mx-auto space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <HelpCircle className="w-6 h-6 text-primary-700" />
            Help & Support
          </h1>
          <p className="page-subtitle">Quick answers and support contact for Manager operations</p>
        </div>
      </div>

      {/* Support Contact Card */}
      <div className="bg-gradient-to-r from-primary-800 to-primary-950 text-white rounded-2xl p-6 shadow-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold">Need operational assistance?</h2>
          <p className="text-sm text-white/80 mt-1">
            Contact the AgriFlow support desk directly by phone.
          </p>
        </div>
        <a
          href={`tel:${SUPPORT_PHONE.replace(/\s+/g, '')}`}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white text-primary-900 font-bold text-sm hover:bg-primary-50 transition-colors shrink-0"
        >
          <Phone className="w-4 h-4" />
          {SUPPORT_PHONE}
        </a>
      </div>

      {/* FAQs */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-gray-500 px-1">
          Frequently Asked Questions
        </h2>
        {MANAGER_FAQS.map((faq, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div
              key={faq.q}
              className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="w-full p-4 sm:p-5 flex items-center justify-between gap-4 text-left hover:bg-gray-50 transition-colors"
                aria-expanded={isOpen}
              >
                <span className="font-semibold text-sm sm:text-base text-gray-900">{faq.q}</span>
                {isOpen ? (
                  <ChevronUp className="w-5 h-5 text-primary-700 shrink-0" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-gray-400 shrink-0" />
                )}
              </button>
              {isOpen && (
                <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-1 text-sm text-gray-600 leading-relaxed border-t border-gray-100">
                  {faq.a}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Legal Links */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm divide-y divide-gray-100 overflow-hidden">
        <Link
          href="/privacy"
          className="flex items-center justify-between p-4 sm:px-5 hover:bg-gray-50 transition-colors"
        >
          <span className="flex items-center gap-3 text-sm font-semibold text-gray-800">
            <Shield className="w-4 h-4 text-primary-700" />
            Privacy Policy
          </span>
          <span className="text-xs text-gray-400">View</span>
        </Link>
        <Link
          href="/terms"
          className="flex items-center justify-between p-4 sm:px-5 hover:bg-gray-50 transition-colors"
        >
          <span className="flex items-center gap-3 text-sm font-semibold text-gray-800">
            <FileText className="w-4 h-4 text-primary-700" />
            Terms of Service
          </span>
          <span className="text-xs text-gray-400">View</span>
        </Link>
      </div>
    </div>
  );
}
