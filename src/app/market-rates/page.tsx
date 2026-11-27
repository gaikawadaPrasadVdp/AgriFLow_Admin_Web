'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { PublicNavbar, PublicFooter } from '@/components/layout';
import { Badge, Input, Select, Button, TableSkeleton, Alert } from '@/components/ui';
import { publicService } from '@/services/publicService';
import type { MarketRatePublic } from '@/types/public';
import { formatCurrency, formatDate } from '@/lib/utils';
import { TrendingUp, Search, RefreshCw, ArrowRight } from 'lucide-react';

export default function MarketRatesPage() {
  const [rates, setRates] = useState<MarketRatePublic[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState<string>('');
  const [gradeFilter, setGradeFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'price_asc' | 'price_desc' | 'name'>('price_desc');

  const fetchRates = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await publicService.getMarketRates();
      setRates(Array.isArray(list) ? list : []);
    } catch {
      setError('Unable to load live market rates from the backend. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRates();
  }, []);

  const filteredRates = useMemo(() => {
    return rates
      .filter((r) => {
        const matchesSearch =
          r.crop_type.toLowerCase().includes(search.toLowerCase()) ||
          (r.variety && r.variety.toLowerCase().includes(search.toLowerCase()));
        const matchesGrade = gradeFilter === 'all' || r.grade === gradeFilter;
        return matchesSearch && matchesGrade;
      })
      .sort((a, b) => {
        const priceA = Number(a.price_per_kg) || 0;
        const priceB = Number(b.price_per_kg) || 0;
        if (sortBy === 'price_desc') return priceB - priceA;
        if (sortBy === 'price_asc') return priceA - priceB;
        return a.crop_type.localeCompare(b.crop_type);
      });
  }, [rates, search, gradeFilter, sortBy]);

  return (
    <div className="flex flex-col min-h-screen">
      <PublicNavbar />

      {/* Hero Header */}
      <section className="bg-slate-900 text-white py-14 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>APMC Mandi Price Intelligence</span>
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight">
            Today&apos;s Mandi Market Rates
          </h1>
          <p className="text-slate-300 text-sm sm:text-base max-w-2xl">
            Live prices for major agricultural commodities and certified seed yields across regional mandis. Transparent benchmark rates with zero brokerage.
          </p>
        </div>
      </section>

      {/* Main Content */}
      <main className="flex-1 py-10 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          {error && <Alert variant="error">{error}</Alert>}

          {/* Filter & Search Toolbar */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="w-full md:w-80">
              <Input
                placeholder="Search crop (e.g. Cotton, Paddy, Wheat)..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Search className="w-4 h-4" />}
              />
            </div>

            <div className="w-full md:w-auto flex flex-wrap items-center gap-3">
              <div className="w-36">
                <Select
                  value={gradeFilter}
                  onChange={(e) => setGradeFilter(e.target.value)}
                >
                  <option value="all">All Grades</option>
                  <option value="A">Grade A (Premium)</option>
                  <option value="B">Grade B (Standard)</option>
                  <option value="C">Grade C (Commercial)</option>
                </Select>
              </div>

              <div className="w-44">
                <Select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'price_asc' | 'price_desc' | 'name')}
                >
                  <option value="price_desc">Price: High to Low</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="name">Crop Name: A-Z</option>
                </Select>
              </div>

              <Button
                variant="outline"
                size="md"
                onClick={fetchRates}
                isLoading={loading}
                leftIcon={<RefreshCw className="w-4 h-4" />}
              >
                Refresh
              </Button>
            </div>
          </div>

          {/* Rates Table / Grid */}
          {loading ? (
            <TableSkeleton rows={8} />
          ) : filteredRates.length === 0 ? (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 space-y-3">
              <TrendingUp className="w-12 h-12 text-slate-300 mx-auto" />
              <h3 className="text-lg font-bold text-slate-800">No Market Rates Found</h3>
              <p className="text-sm text-slate-500">
                No crops match your current search and filter criteria.
              </p>
              <Button variant="ghost" size="sm" onClick={() => { setSearch(''); setGradeFilter('all'); }}>
                Clear Filters
              </Button>
            </div>
          ) : (
            <div className="overflow-hidden bg-white rounded-2xl border border-slate-200 shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-700">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-6 py-4">Commodity / Crop</th>
                      <th className="px-6 py-4">Quality Grade</th>
                      <th className="px-6 py-4">Rate / Kg</th>
                      <th className="px-6 py-4">Rate / Quintal</th>
                      <th className="px-6 py-4">Effective Date</th>
                      <th className="px-6 py-4 text-right">Farmer Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRates.map((rate, i) => {
                      const priceKg = Number(rate.price_per_kg) || 0;
                      const priceQtl = rate.price_per_qtl ? Number(rate.price_per_qtl) : priceKg * 100;
                      return (
                        <tr key={rate.id || i} className="hover:bg-slate-50/80 transition-colors">
                          <td className="px-6 py-4 font-bold text-slate-900">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-700 font-bold text-xs flex items-center justify-center">
                                {rate.crop_type.slice(0, 2).toUpperCase()}
                              </div>
                              <div>
                                <span>{rate.crop_type}</span>
                                {rate.variety && (
                                  <span className="block text-xs text-slate-400 font-normal">
                                    {rate.variety}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <Badge
                              variant={rate.grade === 'A' ? 'success' : rate.grade === 'B' ? 'info' : 'warning'}
                              size="sm"
                            >
                              Grade {rate.grade}
                            </Badge>
                          </td>
                          <td className="px-6 py-4 font-bold text-base text-emerald-700">
                            {formatCurrency(priceKg)}
                          </td>
                          <td className="px-6 py-4 font-semibold text-slate-900">
                            {formatCurrency(priceQtl)}
                          </td>
                          <td className="px-6 py-4 text-xs text-slate-500">
                            {formatDate(rate.effective_date)}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <Link href="/contact?topic=Grain+Sale+Enquiry">
                              <Button variant="primary" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                                Enquire to Sell
                              </Button>
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Mandi Trading Advisory Note */}
          <div className="p-6 rounded-2xl bg-amber-50/70 border border-amber-200/80 text-amber-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h4 className="font-bold text-sm">Need to sell grain in bulk at these prevailing prices?</h4>
              <p className="text-xs text-amber-800 mt-1">
                Contact our procurement desk to schedule warehouse delivery slots or onboard as a verified farmer.
              </p>
            </div>
            <Link href="/contact?topic=Farmer+Registration">
              <Button variant="harvest" size="sm" className="shrink-0 text-slate-950 font-bold">
                Request Farmer Onboarding
              </Button>
            </Link>
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
