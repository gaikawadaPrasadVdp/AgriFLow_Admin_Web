'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { PublicNavbar, PublicFooter } from '@/components/layout';
import { Button, Card, Badge, Skeleton } from '@/components/ui';
import { publicService } from '@/services/publicService';
import type { MarketRatePublic, SeedPublic, PublicStatsResponse } from '@/types/public';
import { formatCurrency, formatDate } from '@/lib/utils';
import {
  TrendingUp,
  Package,
  Warehouse,
  ChevronRight,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  PhoneCall,
  ScanLine,
  Coins,
} from 'lucide-react';

export default function HomePage() {
  const [stats, setStats] = useState<PublicStatsResponse | null>(null);
  const [marketRates, setMarketRates] = useState<MarketRatePublic[]>([]);
  const [seeds, setSeeds] = useState<SeedPublic[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    async function loadPublicData() {
      try {
        const [statsRes, ratesRes, seedsRes] = await Promise.allSettled([
          publicService.getStats(),
          publicService.getMarketRates(),
          publicService.getSeeds(),
        ]);

        if (statsRes.status === 'fulfilled' && statsRes.value) {
          setStats(statsRes.value);
        }
        if (ratesRes.status === 'fulfilled' && Array.isArray(ratesRes.value)) {
          setMarketRates(ratesRes.value);
        }
        if (seedsRes.status === 'fulfilled' && Array.isArray(seedsRes.value)) {
          setSeeds(seedsRes.value);
        }
      } catch (err) {
        console.error('Error loading public homepage data:', err);
      } finally {
        setLoading(false);
      }
    }

    loadPublicData();
  }, []);

  return (
    <div className="flex flex-col min-h-screen">
      <PublicNavbar />

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-brand-950 via-slate-900 to-slate-900 text-white pt-12 pb-24 lg:pt-20 lg:pb-32">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-brand-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-1/3 right-10 w-80 h-80 bg-harvest-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Headline */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-500/10 border border-brand-500/30 text-brand-300 text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5 text-harvest-400" />
                <span>Sri Siva Sai Seeds Official Digital Platform</span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-tight">
                Empowering India&apos;s Farmers with{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-400 via-brand-300 to-harvest-400">
                  Certified Seeds &amp; Fair Mandi Rates
                </span>
              </h1>

              <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
                Connect directly with certified seed distribution, transparent daily APMC market prices, modern climate-controlled warehouses, and AI crop disease scanning.
              </p>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link href="/contact?topic=Farmer+Registration">
                  <Button
                    variant="primary"
                    size="lg"
                    rightIcon={<ArrowRight className="w-5 h-5" />}
                    className="shadow-lg shadow-brand-600/30 font-bold"
                  >
                    Enquire for Farmer Account
                  </Button>
                </Link>
                <Link href="/login">
                  <Button
                    variant="outline"
                    size="lg"
                    className="border-slate-700 bg-slate-800/80 text-white hover:bg-slate-700 hover:text-white"
                  >
                    Portal Sign In
                  </Button>
                </Link>
                <Link href="/market-rates">
                  <Button
                    variant="ghost"
                    size="lg"
                    leftIcon={<TrendingUp className="w-5 h-5 text-emerald-400" />}
                    className="text-slate-300 hover:text-white hover:bg-slate-800"
                  >
                    View Live Mandi Rates
                  </Button>
                </Link>
              </div>

              {/* Platform Live Stats Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-8 border-t border-slate-800/80">
                <div className="space-y-1">
                  <div className="text-2xl sm:text-3xl font-black text-brand-400">
                    {loading ? <Skeleton className="h-8 w-16 bg-slate-800" /> : `${stats?.farmers ?? 0}+`}
                  </div>
                  <div className="text-xs text-slate-400 font-medium">Registered Farmers</div>
                </div>

                <div className="space-y-1">
                  <div className="text-2xl sm:text-3xl font-black text-harvest-400">
                    {loading ? <Skeleton className="h-8 w-16 bg-slate-800" /> : `${stats?.crops ?? 0}+`}
                  </div>
                  <div className="text-xs text-slate-400 font-medium">Active Crop Fields</div>
                </div>

                <div className="space-y-1">
                  <div className="text-2xl sm:text-3xl font-black text-blue-400">
                    {loading ? <Skeleton className="h-8 w-16 bg-slate-800" /> : `${stats?.seeds ?? 0}+`}
                  </div>
                  <div className="text-xs text-slate-400 font-medium">Certified Varieties</div>
                </div>

                <div className="space-y-1">
                  <div className="text-2xl sm:text-3xl font-black text-emerald-400">
                    {loading ? <Skeleton className="h-8 w-16 bg-slate-800" /> : `${stats?.warehouses ?? 0}+`}
                  </div>
                  <div className="text-xs text-slate-400 font-medium">Storage Warehouses</div>
                </div>
              </div>
            </div>

            {/* Right Live Mandi Rates Feature Card */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-slate-700/80 bg-slate-800/90 backdrop-blur-xl p-6 shadow-2xl space-y-5">
                <div className="flex items-center justify-between border-b border-slate-700/80 pb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                      <TrendingUp className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-white text-base">Live Mandi Rates</h3>
                      <p className="text-xs text-slate-400">Today&apos;s prevailing crop rates (per kg)</p>
                    </div>
                  </div>
                  <Badge variant="success" size="sm">
                    LIVE
                  </Badge>
                </div>

                {/* Rates List */}
                <div className="space-y-2.5">
                  {loading ? (
                    Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="flex justify-between items-center p-3 rounded-xl bg-slate-900/60">
                        <Skeleton className="h-4 w-24 bg-slate-700" />
                        <Skeleton className="h-4 w-16 bg-slate-700" />
                      </div>
                    ))
                  ) : marketRates.length > 0 ? (
                    marketRates.slice(0, 5).map((rate, idx) => (
                      <div
                        key={rate.id || idx}
                        className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 border border-slate-800 hover:border-brand-500/40 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-brand-900/50 text-brand-300 font-bold text-xs flex items-center justify-center">
                            {rate.crop_type.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-white">{rate.crop_type}</div>
                            <div className="text-[11px] text-slate-400">
                              Grade {rate.grade} • {formatDate(rate.effective_date)}
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-base font-bold text-emerald-400">
                            {formatCurrency(rate.price_per_kg)}/kg
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {formatCurrency(Number(rate.price_per_kg) * 100)}/qtl
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-400 py-4 text-center">No market rates published yet today.</p>
                  )}
                </div>

                <div className="pt-2">
                  <Link href="/market-rates">
                    <Button variant="secondary" size="md" className="w-full bg-slate-700/60 hover:bg-slate-700 text-white border-slate-600">
                      Explore All Mandi Prices
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Services Section */}
      <section className="py-20 bg-slate-50 border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-3 mb-16">
            <Badge variant="harvest" size="md">
              Farmer Solutions
            </Badge>
            <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
              Complete Agricultural Lifecycle Support
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              From sowing certified seeds to harvest storage and selling at transparent mandi prices, AgriFlow powers every step.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card className="hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-2xl bg-brand-100 text-brand-700 flex items-center justify-center mb-5">
                <Package className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Certified Seed Sales</h3>
              <p className="text-sm text-slate-600 mb-4 leading-relaxed">
                Direct access to Sri Siva Sai Seeds certified hybrids with high germination rates, disease tolerance, and optimal yield potential.
              </p>
              <Link href="/seeds" className="text-sm font-semibold text-brand-600 hover:text-brand-700 flex items-center gap-1">
                Browse Varieties <ChevronRight className="w-4 h-4" />
              </Link>
            </Card>

            <Card className="hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-2xl bg-harvest-100 text-harvest-700 flex items-center justify-center mb-5">
                <Warehouse className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Warehouse Storage</h3>
              <p className="text-sm text-slate-600 mb-4 leading-relaxed">
                Reserve dedicated warehouse slots for harvested grain with real-time moisture testing and modern pest-free preservation.
              </p>
              <Link href="/services" className="text-sm font-semibold text-harvest-600 hover:text-harvest-700 flex items-center gap-1">
                Storage Facilities <ChevronRight className="w-4 h-4" />
              </Link>
            </Card>

            <Card className="hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center mb-5">
                <ScanLine className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">AI Crop Health Scan</h3>
              <p className="text-sm text-slate-600 mb-4 leading-relaxed">
                Instant plant disease detection using mobile camera scans, backed by agronomist field visit scheduling and tailored fertilizer advice.
              </p>
              <Link href="/services" className="text-sm font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1">
                Health Diagnostics <ChevronRight className="w-4 h-4" />
              </Link>
            </Card>

            <Card className="hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mb-5">
                <Coins className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Direct Mandi Selling</h3>
              <p className="text-sm text-slate-600 mb-4 leading-relaxed">
                Submit grain selling offers directly to verified buyers and receive timely bank payouts with zero hidden broker commissions.
              </p>
              <Link href="/market-rates" className="text-sm font-semibold text-emerald-600 hover:text-emerald-700 flex items-center gap-1">
                Live Prices <ChevronRight className="w-4 h-4" />
              </Link>
            </Card>
          </div>
        </div>
      </section>

      {/* Certified Seeds Preview Section */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-4 mb-12">
            <div>
              <Badge variant="success" size="md">
                Certified Supply
              </Badge>
              <h2 className="text-3xl font-black text-slate-900 tracking-tight mt-2">
                High-Yield Certified Seeds
              </h2>
              <p className="text-slate-600 text-sm mt-1">
                Rigorous multi-stage quality tested hybrid seeds available directly for registered farmers.
              </p>
            </div>
            <Link href="/seeds">
              <Button variant="outline" size="md" rightIcon={<ArrowRight className="w-4 h-4" />}>
                View Full Catalog
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {loading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="p-6 rounded-2xl border border-slate-200 bg-white space-y-4">
                  <Skeleton className="h-32 w-full rounded-xl" />
                  <Skeleton className="h-5 w-1/2" />
                  <Skeleton className="h-4 w-full" />
                </div>
              ))
            ) : seeds.length > 0 ? (
              seeds.slice(0, 3).map((seed) => (
                <Card key={seed.id} className="flex flex-col justify-between hover:border-brand-300">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center font-bold text-sm">
                        <Package className="w-5 h-5" />
                      </div>
                      <Badge variant="success" size="sm">
                        In Stock: {seed.stock_kg} kg
                      </Badge>
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">{seed.name}</h3>
                      {seed.variety && <p className="text-xs font-semibold text-brand-600">{seed.variety}</p>}
                    </div>
                    <p className="text-xs text-slate-500 line-clamp-2">
                      {seed.description || 'Premium certified seed produced with high purity standards.'}
                    </p>
                  </div>

                  <div className="pt-5 mt-5 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <span className="text-xs text-slate-400 block">Farmer Price</span>
                      <span className="text-lg font-black text-slate-900">{formatCurrency(seed.price_per_kg)}/kg</span>
                    </div>
                    <Link href="/contact?topic=Seed+Order+Enquiry">
                      <Button variant="primary" size="sm">
                        Enquire
                      </Button>
                    </Link>
                  </div>
                </Card>
              ))
            ) : (
              <p className="col-span-3 text-center py-10 text-slate-500">Seed catalog updating.</p>
            )}
          </div>
        </div>
      </section>

      {/* Sri Siva Sai Seeds Heritage & Trust Section */}
      <section className="py-20 bg-slate-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-6">
              <Badge variant="harvest" size="md">
                Brand Heritage
              </Badge>
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
                Backed by Sri Siva Sai Seeds Decades of Trust
              </h2>
              <p className="text-slate-300 leading-relaxed text-sm sm:text-base">
                For years, Sri Siva Sai Seeds has partnered with thousands of farming families across Andhra Pradesh, Telangana, and neighboring states. AgriFlow brings this deep agronomic experience into a unified digital experience built specifically for the farming community.
              </p>

              <div className="space-y-3 pt-2">
                <div className="flex items-center gap-3 text-sm text-slate-200">
                  <CheckCircle2 className="w-5 h-5 text-brand-400 shrink-0" />
                  <span>Strict seed germination and genetic purity testing laboratories</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-slate-200">
                  <CheckCircle2 className="w-5 h-5 text-brand-400 shrink-0" />
                  <span>Licensed warehouse network with certified weight and quality receipts</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-slate-200">
                  <CheckCircle2 className="w-5 h-5 text-brand-400 shrink-0" />
                  <span>Direct-to-bank electronic settlement for grain sale transactions</span>
                </div>
              </div>

              <div className="pt-4">
                <Link href="/about">
                  <Button variant="outline" size="md" className="border-slate-700 text-white hover:bg-slate-800">
                    Read Company Story
                  </Button>
                </Link>
              </div>
            </div>

            <div className="rounded-3xl bg-gradient-to-tr from-brand-900/60 to-slate-800 border border-slate-700/80 p-8 space-y-6">
              <h3 className="text-xl font-bold text-white">Direct Farmer Helpline</h3>
              <p className="text-sm text-slate-300">
                Have questions about seed varieties, warehouse slot availability, or sowing advice? Speak directly with our regional agronomists.
              </p>
              <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-700 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-brand-500/20 text-brand-400 flex items-center justify-center shrink-0">
                  <PhoneCall className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-xs text-slate-400 font-medium">Toll-Free Kisan Support</div>
                  <div className="text-lg font-bold text-white">1800-425-7890</div>
                </div>
              </div>

              <div className="pt-2 text-xs text-slate-400">
                Monday to Saturday • 8:00 AM to 7:00 PM IST
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 bg-gradient-to-r from-brand-700 via-brand-600 to-emerald-700 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight">
            Ready to Accelerate Your Harvest &amp; Income?
          </h2>
          <p className="text-brand-100 max-w-2xl mx-auto text-sm sm:text-base">
            Connect with our field team to onboard your farm or sign in to the AgriFlow Portal.
          </p>
          <div className="flex flex-wrap justify-center gap-4 pt-2">
            <Link href="/contact?topic=Farmer+Registration">
              <Button
                variant="harvest"
                size="lg"
                rightIcon={<ArrowRight className="w-5 h-5" />}
                className="font-bold shadow-xl shadow-harvest-600/30 text-slate-950"
              >
                Request Farmer Onboarding
              </Button>
            </Link>
            <Link href="/login">
              <Button
                variant="outline"
                size="lg"
                className="border-white/30 text-white hover:bg-white/10 hover:text-white"
              >
                Sign In to Existing Account
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
