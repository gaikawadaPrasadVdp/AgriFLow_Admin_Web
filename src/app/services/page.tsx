import React from 'react';
import Link from 'next/link';
import { PublicNavbar, PublicFooter } from '@/components/layout';
import { Button, Card, Badge } from '@/components/ui';
import { Package, Warehouse, ScanLine, Coins, ShieldCheck, CheckCircle2, ArrowRight } from 'lucide-react';

export default function ServicesPage() {
  const services = [
    {
      icon: <Package className="w-8 h-8 text-brand-600" />,
      title: 'Certified Seed Procurement & Distribution',
      description:
        'Direct supply of high-germination hybrid seeds for Cotton, Maize, Paddy, Groundnut, and Pulses. Order directly through the farmer portal with flexible warehouse pickup or direct farm delivery.',
      features: [
        'Multi-stage germination rate testing',
        'Transparent per-kg pricing and batch certificates',
        'Multiple grade options (Grade A, B, C)',
        'Pre-season booking and guaranteed stock allocation',
      ],
      link: '/seeds',
      cta: 'View Seed Catalog',
    },
    {
      icon: <Warehouse className="w-8 h-8 text-harvest-600" />,
      title: 'Modern Climate-Controlled Warehousing',
      description:
        'Protect your harvest from spoilage and moisture damage. Reserve storage slots in verified regional warehouses with standardized quality inspection on intake.',
      features: [
        'Moisture and temperature-regulated storage facilities',
        'Digital slot booking with date and time scheduling',
        'Electronic intake receipts and inspection logs',
        'Integrated with direct grain selling options',
      ],
      link: '/login',
      cta: 'Book Storage Slot',
    },
    {
      icon: <ScanLine className="w-8 h-8 text-blue-600" />,
      title: 'AI Crop Health Diagnostics & Field Visits',
      description:
        'Upload camera photos of affected leaves or stems to instantly detect pests and fungal diseases. Schedule agronomist on-field visits for comprehensive soil and fertilizer advisory.',
      features: [
        'Instant mobile image disease classification',
        'Treatment recommendations and pesticide dosages',
        'Scheduled agronomist physical farm inspection visits',
        'Continuous crop growth stage monitoring',
      ],
      link: '/login',
      cta: 'Access Crop Diagnostics',
    },
    {
      icon: <Coins className="w-8 h-8 text-emerald-600" />,
      title: 'Direct Mandi Grain Trading & Bank Settlement',
      description:
        'Submit selling offers based on prevailing daily APMC mandi prices. Receive fast, transparent bank settlements directly to your verified bank account without hidden charges.',
      features: [
        'Live daily mandi rate benchmark indicators',
        'Submit custom quantity and asking price offers',
        'Automated payment tracking and digital invoices',
        'Secure direct-to-bank account transfers',
      ],
      link: '/market-rates',
      cta: "Check Today's Mandi Rates",
    },
  ];

  return (
    <div className="flex flex-col min-h-screen">
      <PublicNavbar />

      {/* Hero */}
      <section className="bg-slate-900 text-white py-16 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <Badge variant="success" size="md">
            Agricultural Services
          </Badge>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight">
            Integrated Solutions for Modern Farming
          </h1>
          <p className="text-slate-300 text-sm sm:text-base max-w-2xl leading-relaxed">
            Discover the full range of farmer-centric services designed to increase crop yields, reduce post-harvest losses, and maximize farm income.
          </p>
        </div>
      </section>

      {/* Services List */}
      <main className="flex-1 py-16 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {services.map((srv, idx) => (
              <Card key={idx} className="p-8 flex flex-col justify-between hover:shadow-md transition-all">
                <div className="space-y-5">
                  <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center">
                    {srv.icon}
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-slate-900">{srv.title}</h3>
                    <p className="text-sm text-slate-600 mt-2 leading-relaxed">{srv.description}</p>
                  </div>
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    {srv.features.map((feat, fidx) => (
                      <div key={fidx} className="flex items-start gap-2.5 text-xs text-slate-600">
                        <CheckCircle2 className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-6 mt-6 border-t border-slate-100">
                  <Link href={srv.link}>
                    <Button variant="primary" size="md" rightIcon={<ArrowRight className="w-4 h-4" />}>
                      {srv.cta}
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
