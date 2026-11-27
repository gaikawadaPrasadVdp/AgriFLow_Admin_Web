'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { PublicNavbar, PublicFooter } from '@/components/layout';
import { Card, Badge, Input, Select, Button, Alert, CardSkeleton } from '@/components/ui';
import { publicService } from '@/services/publicService';
import type { SeedPublic } from '@/types/public';
import { formatCurrency } from '@/lib/utils';
import { Package, Search, RefreshCw, CheckCircle2, ShoppingCart } from 'lucide-react';

export default function SeedsCatalogPage() {
  const [seeds, setSeeds] = useState<SeedPublic[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState<string>('');
  const [filterActive, setFilterActive] = useState<string>('all');

  const fetchSeeds = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await publicService.getSeeds();
      setSeeds(Array.isArray(list) ? list : []);
    } catch {
      setError('Unable to fetch seed catalog from backend.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSeeds();
  }, []);

  const filteredSeeds = useMemo(() => {
    const q = search.toLowerCase();
    return seeds.filter((s) => {
      const matchesSearch =
        (s.name || '').toLowerCase().includes(q) ||
        (s.variety || '').toLowerCase().includes(q) ||
        (s.description && s.description.toLowerCase().includes(q));
      const matchesStock = filterActive === 'all' ? true : filterActive === 'instock' ? Number(s.stock_kg) > 0 : true;
      return matchesSearch && matchesStock;
    });
  }, [seeds, search, filterActive]);

  return (
    <div className="flex flex-col min-h-screen">
      <PublicNavbar />

      {/* Hero Header */}
      <section className="bg-slate-900 text-white py-14 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-harvest-500/10 border border-harvest-500/30 text-harvest-400 text-xs font-semibold">
            <Package className="w-3.5 h-3.5" />
            <span>Sri Siva Sai Seeds Certified Catalog</span>
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight">
            Certified High-Yield Hybrid Seeds
          </h1>
          <p className="text-slate-300 text-sm sm:text-base max-w-2xl">
            Genetically pure, laboratory-tested hybrid seeds for cotton, maize, paddy, pulses, and oilseeds with guaranteed germination rates.
          </p>
        </div>
      </section>

      {/* Main Content */}
      <main className="flex-1 py-10 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          {error && <Alert variant="error">{error}</Alert>}

          {/* Search Toolbar */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="w-full md:w-80">
              <Input
                placeholder="Search seed name or variety..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Search className="w-4 h-4" />}
              />
            </div>

            <div className="w-full md:w-auto flex items-center gap-3">
              <div className="w-40">
                <Select
                  value={filterActive}
                  onChange={(e) => setFilterActive(e.target.value)}
                >
                  <option value="all">All Seeds</option>
                  <option value="instock">In Stock Only</option>
                </Select>
              </div>

              <Button
                variant="outline"
                size="md"
                onClick={fetchSeeds}
                isLoading={loading}
                leftIcon={<RefreshCw className="w-4 h-4" />}
              >
                Refresh
              </Button>
            </div>
          </div>

          {/* Seed Grid */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <CardSkeleton key={i} />
              ))}
            </div>
          ) : filteredSeeds.length === 0 ? (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 space-y-3">
              <Package className="w-12 h-12 text-slate-300 mx-auto" />
              <h3 className="text-lg font-bold text-slate-800">No Seeds Found</h3>
              <p className="text-sm text-slate-500">
                Try searching for another seed name or clearing your search.
              </p>
              <Button variant="ghost" size="sm" onClick={() => setSearch('')}>
                Reset Search
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredSeeds.map((seed) => {
                const inStock = Number(seed.stock_kg) > 0;
                return (
                  <Card key={seed.id} className="flex flex-col justify-between hover:border-brand-300 transition-all">
                    <div className="space-y-4">
                      <div className="flex items-start justify-between">
                        <div className="w-12 h-12 rounded-2xl bg-brand-50 text-brand-700 flex items-center justify-center font-bold">
                          <Package className="w-6 h-6" />
                        </div>
                        <Badge variant={inStock ? 'success' : 'neutral'} size="sm">
                          {inStock ? `In Stock: ${seed.stock_kg} kg` : 'Out of Stock'}
                        </Badge>
                      </div>

                      <div>
                        <h3 className="text-xl font-bold text-slate-900">{seed.name}</h3>
                        {seed.variety && (
                          <p className="text-xs font-semibold text-brand-600 uppercase tracking-wide mt-0.5">
                            Variety: {seed.variety}
                          </p>
                        )}
                      </div>

                      <p className="text-sm text-slate-600 line-clamp-3 leading-relaxed">
                        {seed.description ||
                          'Scientifically bred and conditioned for maximum germination rate, pest resistance, and abundant crop yield.'}
                      </p>

                      <div className="space-y-1.5 pt-2 text-xs text-slate-500">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                          <span>Purity Tested &amp; Germination Certified</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                          <span>Direct Warehouse Pickup or Delivery</span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-6 mt-6 border-t border-slate-100 flex items-center justify-between">
                      <div>
                        <span className="text-[11px] uppercase font-bold text-slate-400 block tracking-wider">
                          Subsidized Price
                        </span>
                        <span className="text-2xl font-black text-slate-900">
                          {formatCurrency(seed.price_per_kg)}
                          <span className="text-xs font-medium text-slate-500">/kg</span>
                        </span>
                      </div>

                      <Link href={`/contact?topic=${encodeURIComponent(`Seed Order: ${seed.name}`)}`}>
                        <Button variant="primary" size="md" leftIcon={<ShoppingCart className="w-4 h-4" />}>
                          Enquire Now
                        </Button>
                      </Link>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
