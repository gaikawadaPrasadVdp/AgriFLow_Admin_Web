import React from 'react';
import Link from 'next/link';
import { Sprout, Phone, Mail, MapPin, ShieldCheck, Award, HeartHandshake, ArrowUpRight } from 'lucide-react';

export function PublicFooter() {
  return (
    <footer className="bg-slate-950 text-slate-300 border-t border-slate-800">
      {/* Top Banner */}
      <div className="border-b border-slate-800/80 bg-slate-900/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-brand-500/10 border border-brand-500/20 flex items-center justify-center text-brand-400 shrink-0">
                <Award className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-semibold text-white">100% Certified Seeds</h4>
                <p className="text-xs text-slate-400 mt-0.5">High-germination genetic purity guaranteed</p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-harvest-500/10 border border-harvest-500/20 flex items-center justify-center text-harvest-400 shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-semibold text-white">Transparent Mandi Rates</h4>
                <p className="text-xs text-slate-400 mt-0.5">Live market rates updated daily without middlemen</p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 shrink-0">
                <HeartHandshake className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-semibold text-white">Dedicated Farmer Advisory</h4>
                <p className="text-xs text-slate-400 mt-0.5">Free field inspections and crop disease scanning</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10">
          {/* Company Info */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-brand-700 to-harvest-500 flex items-center justify-center text-white shadow-md">
                <Sprout className="w-5 h-5" />
              </div>
              <div>
                <span className="text-2xl font-black tracking-tight text-white">
                  Agri<span className="text-brand-500">Flow</span>
                </span>
                <span className="ml-2 text-xs font-semibold px-2 py-0.5 rounded bg-brand-900/60 text-brand-300 border border-brand-700/50">
                  Farmer First
                </span>
              </div>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
              Empowering farmers with high-quality hybrid seeds, modern warehouse storage, daily transparent market rates, and AI crop health advisory under Sri Siva Sai Seeds.
            </p>
            <div className="pt-2 text-xs text-slate-400 space-y-2">
              <div className="flex items-center gap-2.5">
                <MapPin className="w-4 h-4 text-brand-400 shrink-0" />
                <span>Sri Siva Sai Seeds Agro Hub, Andhra Pradesh & Telangana, India</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-brand-400 shrink-0" />
                <span>Farmer Toll-Free Helpline: 1800-425-7890</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-brand-400 shrink-0" />
                <span>support@srisivasaiseeds.com</span>
              </div>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h5 className="text-sm font-bold uppercase tracking-wider text-white mb-4">Quick Links</h5>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/login" className="hover:text-brand-400 transition-colors">
                  Portal Sign In
                </Link>
              </li>
              <li>
                <Link href="/contact?topic=Farmer+Registration" className="hover:text-brand-400 transition-colors">
                  Farmer Enquiry
                </Link>
              </li>
              <li>
                <Link href="/market-rates" className="hover:text-brand-400 transition-colors">
                  Live Mandi Prices
                </Link>
              </li>
              <li>
                <Link href="/seeds" className="hover:text-brand-400 transition-colors">
                  Seed Catalog & Varieties
                </Link>
              </li>
              <li>
                <Link href="/services" className="hover:text-brand-400 transition-colors">
                  Warehouse Storage
                </Link>
              </li>
            </ul>
          </div>

          {/* Information */}
          <div>
            <h5 className="text-sm font-bold uppercase tracking-wider text-white mb-4">About & Help</h5>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/about" className="hover:text-brand-400 transition-colors">
                  Our Mission & Heritage
                </Link>
              </li>
              <li>
                <Link href="/services" className="hover:text-brand-400 transition-colors">
                  Agronomy Advisory
                </Link>
              </li>
              <li>
                <Link href="/help" className="hover:text-brand-400 transition-colors">
                  Farmer Help & FAQs
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-brand-400 transition-colors">
                  Contact Regional Centers
                </Link>
              </li>
              <li>
                <a
                  href="https://www.srisivasaiseeds.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-brand-400 transition-colors flex items-center gap-1 text-slate-400"
                >
                  Sri Siva Sai Seeds
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              </li>
            </ul>
          </div>

          {/* Legal & Compliance */}
          <div>
            <h5 className="text-sm font-bold uppercase tracking-wider text-white mb-4">Trust & Legal</h5>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/privacy" className="hover:text-brand-400 transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-brand-400 transition-colors">
                  Terms & Conditions
                </Link>
              </li>
              <li>
                <Link href="/help" className="hover:text-brand-400 transition-colors">
                  Bank KYC Verification
                </Link>
              </li>
              <li>
                <div className="mt-4 p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-400">
                  <span className="font-semibold text-white block mb-1">Backend Connectivity</span>
                  <span className="text-emerald-400 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    Live AgriFlow ERP API
                  </span>
                </div>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} AgriFlow / Sri Siva Sai Seeds. All rights reserved. Dedicated to India&apos;s Farmers.</p>
          <p className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-slate-400 transition-colors">Privacy</Link>
            <span>•</span>
            <Link href="/terms" className="hover:text-slate-400 transition-colors">Terms</Link>
            <span>•</span>
            <Link href="/contact" className="hover:text-slate-400 transition-colors">Contact Support</Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
