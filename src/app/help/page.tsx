'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { PublicNavbar, PublicFooter } from '@/components/layout';
import { Card, Badge, Button } from '@/components/ui';
import { HelpCircle, ChevronDown, ChevronUp, ArrowRight, ShieldCheck, Phone } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function HelpFaqPage() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const faqs = [
    {
      q: 'How do I register as a farmer on AgriFlow?',
      a: 'Click "Register as Farmer" at the top of the page. Enter your full name, 10-digit mobile number, and password. You will receive an instant SMS OTP to verify your phone number. Once verified, your farmer account is activated immediately.',
    },
    {
      q: 'How can I buy certified seeds?',
      a: 'After signing into your Farmer Portal, navigate to "Buy Certified Seeds" in the sidebar. Browse available hybrid seed varieties, enter the quantity in kg, select your preferred grade and pickup warehouse, and confirm your order. You can pay directly at the warehouse or through digital banking.',
    },
    {
      q: 'How does warehouse storage slot booking work?',
      a: 'Under the "Warehouse & Storage" section, select your nearest Sri Siva Sai Seeds partner warehouse. You will see open calendar dates and available tonnage capacity. Select your preferred slot, enter your expected grain type and quantity, and confirm your booking reservation.',
    },
    {
      q: 'How do I submit grain for sale at Mandi rates?',
      a: 'Go to the "Grain Sales & Mandi" tab. Review today\'s live mandi prices, click "Submit Selling Offer", enter your crop type, grade, quantity, and asking price. Once verified by our procurement team, payout is made directly to your registered bank account.',
    },
    {
      q: 'How do I update my Bank Account for payouts?',
      a: 'Go to the "Profile & Bank KYC" page. Under the Bank Details card, click "Request Bank Account Change", enter your Bank Name, Account Number, and IFSC Code. Our verification team approves the change to ensure secure payouts.',
    },
    {
      q: 'How does the AI Crop Health Scanner work?',
      a: 'Open your registered crop details in the "My Crops" section. Click "AI Crop Disease Scan", take a clear photo of the affected leaf or crop section with your phone camera, and submit. The system provides an instant diagnostic report with recommended remedies.',
    },
  ];

  return (
    <div className="flex flex-col min-h-screen">
      <PublicNavbar />

      {/* Hero */}
      <section className="bg-slate-900 text-white py-16 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <Badge variant="info" size="md">
            Help Center & Guidelines
          </Badge>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight">
            Frequently Asked Questions
          </h1>
          <p className="text-slate-300 text-sm sm:text-base max-w-2xl leading-relaxed">
            Find quick answers to common questions about seed ordering, warehouse slot bookings, mandi payouts, and crop advisory.
          </p>
        </div>
      </section>

      {/* FAQ Accordion */}
      <main className="flex-1 py-16 bg-slate-50">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="space-y-4">
            {faqs.map((faq, idx) => {
              const isOpen = openIdx === idx;
              return (
                <Card
                  key={idx}
                  className="p-0 overflow-hidden cursor-pointer transition-all hover:border-slate-300"
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                >
                  <div className="p-5 flex items-center justify-between gap-4 select-none">
                    <h3 className="text-base font-bold text-slate-900 flex items-center gap-3">
                      <HelpCircle className="w-5 h-5 text-brand-600 shrink-0" />
                      {faq.q}
                    </h3>
                    <div className="p-1 rounded-lg text-slate-400 shrink-0">
                      {isOpen ? <ChevronUp className="w-5 h-5 text-brand-600" /> : <ChevronDown className="w-5 h-5" />}
                    </div>
                  </div>
                  {isOpen && (
                    <div className="px-5 pb-5 pt-1 text-sm text-slate-600 leading-relaxed border-t border-slate-100 animate-fadeIn">
                      {faq.a}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>

          {/* Need more help banner */}
          <div className="p-8 rounded-3xl bg-slate-900 text-white text-center space-y-4 mt-12">
            <h3 className="text-xl font-bold">Still have questions?</h3>
            <p className="text-sm text-slate-300 max-w-md mx-auto">
              Our regional agricultural support desk is here to assist you over the phone.
            </p>
            <div className="flex flex-wrap justify-center gap-4 pt-2">
              <a href="tel:18004257890">
                <Button variant="harvest" size="md" leftIcon={<Phone className="w-4 h-4 text-slate-950" />} className="text-slate-950 font-bold">
                  Call Kisan Helpline (1800-425-7890)
                </Button>
              </a>
              <Link href="/contact">
                <Button variant="outline" size="md" className="border-slate-700 text-white hover:bg-slate-800">
                  Submit Online Inquiry
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
