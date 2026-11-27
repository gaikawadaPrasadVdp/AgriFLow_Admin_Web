import React from 'react';
import { PublicNavbar, PublicFooter } from '@/components/layout';
import { Badge } from '@/components/ui';

export default function TermsPage() {
  return (
    <div className="flex flex-col min-h-screen">
      <PublicNavbar />

      <section className="bg-slate-900 text-white py-14 border-b border-slate-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-3">
          <Badge variant="neutral" size="sm">Legal & Compliance</Badge>
          <h1 className="text-3xl font-black">Terms & Conditions</h1>
          <p className="text-slate-400 text-sm">Last updated: September 2026</p>
        </div>
      </section>

      <main className="flex-1 py-12 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 prose prose-slate text-sm leading-relaxed space-y-6 text-slate-700">
          <p>
            Welcome to AgriFlow. By accessing or using our Farmer Portal and services provided by Sri Siva Sai Seeds, you agree to comply with and be bound by the following terms.
          </p>

          <h3 className="text-lg font-bold text-slate-900">1. Farmer Eligibility</h3>
          <p>
            The AgriFlow Farmer Portal is strictly for verified agricultural cultivators, farmers, and farm owners. You represent that the information provided during registration is true and accurate.
          </p>

          <h3 className="text-lg font-bold text-slate-900">2. Seed Purchases & Quality</h3>
          <p>
            All certified seeds are distributed in accordance with the Seeds Act and official germination testing standards. Pickup schedules and payment terms must be adhered to as confirmed in your order receipt.
          </p>

          <h3 className="text-lg font-bold text-slate-900">3. Warehousing & Grain Sales</h3>
          <p>
            Warehouse storage slot reservations are subject to physical grain quality inspection upon delivery. Final grain sale pricing will follow the confirmed rate agreed in the offer or prevailing Mandi settlement price.
          </p>

          <h3 className="text-lg font-bold text-slate-900">4. Account Security</h3>
          <p>
            You are responsible for maintaining the confidentiality of your mobile login credentials and OTP verification codes.
          </p>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
