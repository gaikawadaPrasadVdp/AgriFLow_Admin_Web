import React from 'react';
import Link from 'next/link';
import { PublicNavbar, PublicFooter } from '@/components/layout';
import { Button, Card, Badge } from '@/components/ui';
import { Sprout, Award, ShieldCheck, HeartHandshake, Users, Leaf, Target, ArrowRight } from 'lucide-react';

export default function AboutPage() {
  return (
    <div className="flex flex-col min-h-screen">
      <PublicNavbar />

      {/* Hero */}
      <section className="bg-slate-900 text-white py-16 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <Badge variant="harvest" size="md">
            Our Journey & Mission
          </Badge>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight">
            About AgriFlow & Sri Siva Sai Seeds
          </h1>
          <p className="text-slate-300 text-sm sm:text-base max-w-2xl leading-relaxed">
            Building trusted agricultural infrastructure that connects farming families with certified hybrid genetics, transparent market rates, and modern post-harvest storage.
          </p>
        </div>
      </section>

      {/* Story Content */}
      <main className="flex-1 py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-6">
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                Rooted in Farming Excellence Since Inception
              </h2>
              <p className="text-slate-600 leading-relaxed text-sm sm:text-base">
                Sri Siva Sai Seeds was founded on a simple yet profound premise: India&apos;s agricultural prosperity starts with seed purity. For years, we have worked closely with seed growers, breeders, and state agricultural institutions to develop resilient seed varieties adapted to regional soils and shifting weather patterns.
              </p>
              <p className="text-slate-600 leading-relaxed text-sm sm:text-base">
                AgriFlow is our next-generation digital ecosystem designed exclusively for farmers. By eliminating intermediaries and giving every grower access to scientific crop monitoring and direct mandi selling, we ensure that the value created in the field remains with the farmer.
              </p>
            </div>

            <div className="rounded-3xl bg-slate-50 border border-slate-200 p-8 space-y-6">
              <h3 className="text-xl font-bold text-slate-900">Our Core Pillars</h3>
              <div className="space-y-4">
                <div className="flex gap-4">
                  <div className="w-10 h-10 rounded-xl bg-brand-100 text-brand-700 flex items-center justify-center shrink-0 font-bold">
                    <Award className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">Certified Genetic Purity</h4>
                    <p className="text-xs text-slate-500 mt-0.5">Every seed batch undergoes stringent physical and genetic lab tests.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="w-10 h-10 rounded-xl bg-harvest-100 text-harvest-700 flex items-center justify-center shrink-0 font-bold">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">Fair & Transparent Mandi Pricing</h4>
                    <p className="text-xs text-slate-500 mt-0.5">Real-time prevailing APMC market benchmarks with direct bank payouts.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 font-bold">
                    <Leaf className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">Sustainable Soil & Crop Health</h4>
                    <p className="text-xs text-slate-500 mt-0.5">AI crop disease detection and tailored agronomist field visits.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Impact Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 p-8 rounded-3xl bg-slate-900 text-white text-center">
            <div className="space-y-1">
              <div className="text-3xl font-black text-brand-400">100%</div>
              <div className="text-xs text-slate-400">Certified Seed Batches</div>
            </div>
            <div className="space-y-1">
              <div className="text-3xl font-black text-harvest-400">9+</div>
              <div className="text-xs text-slate-400">Warehouse Hubs</div>
            </div>
            <div className="space-y-1">
              <div className="text-3xl font-black text-blue-400">24/7</div>
              <div className="text-xs text-slate-400">Digital Access</div>
            </div>
            <div className="space-y-1">
              <div className="text-3xl font-black text-emerald-400">0%</div>
              <div className="text-xs text-slate-400">Middlemen Brokerage</div>
            </div>
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
