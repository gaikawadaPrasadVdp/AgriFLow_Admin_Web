import React from 'react';
import { PublicNavbar, PublicFooter } from '@/components/layout';
import { Badge } from '@/components/ui';

export default function PrivacyPage() {
  return (
    <div className="flex flex-col min-h-screen">
      <PublicNavbar />

      <section className="bg-slate-900 text-white py-14 border-b border-slate-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-3">
          <Badge variant="neutral" size="sm">Legal & Compliance</Badge>
          <h1 className="text-3xl font-black">Privacy Policy</h1>
          <p className="text-slate-400 text-sm">Last updated: September 2026</p>
        </div>
      </section>

      <main className="flex-1 py-12 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 prose prose-slate text-sm leading-relaxed space-y-6 text-slate-700">
          <p>
            AgriFlow and Sri Siva Sai Seeds are dedicated to protecting the personal and agricultural information of all registered farmers and platform users.
          </p>

          <h3 className="text-lg font-bold text-slate-900">1. Information We Collect</h3>
          <p>
            When you register on AgriFlow, we collect your name, mobile phone number, agricultural land details (acres, soil type, crops), and bank account information for direct grain sale settlement.
          </p>

          <h3 className="text-lg font-bold text-slate-900">2. How We Use Your Data</h3>
          <ul className="list-disc pl-5 space-y-1">
            <li>To verify farmer eligibility and provide certified hybrid seeds.</li>
            <li>To process and settle grain sale transactions directly into your bank account.</li>
            <li>To provide personalized crop health diagnostics and agronomist farm visits.</li>
            <li>To send critical SMS notifications regarding warehouse slots, price changes, and weather alerts.</li>
          </ul>

          <h3 className="text-lg font-bold text-slate-900">3. Data Security</h3>
          <p>
            Your information is stored securely on encrypted database clusters with strict role-based access control. Bank account numbers are masked, and KYC documents are protected via short-lived signed access URLs.
          </p>

          <h3 className="text-lg font-bold text-slate-900">4. Contact Us</h3>
          <p>
            If you have questions about our privacy practices, contact us at <strong>privacy@srisivasaiseeds.com</strong> or call toll-free <strong>1800-425-7890</strong>.
          </p>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
