import React, { useEffect, useMemo, useState } from 'react';
import { TrendingUp, X, ChevronDown, ChevronRight, ArrowLeft } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import marketService from '../../services/marketService';
import { useAuth } from '../../context/AuthContext';
import { Tooltip } from '@/components/ui/Tooltip';
import { localizeApiValue } from '@/lib/i18nLabels';

const GRADES = ['A', 'B', 'C'];

export default function LiveMarketRatesWidget() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [selectedCrop, setSelectedCrop] = useState(null);

  useEffect(() => {
    if (!isOpen) {
      setSelectedCrop(null);
      return;
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  const { data: marketRates = [], isLoading } = useQuery({
    queryKey: ['admin-market-rates-widget'],
    queryFn: () => marketService.getRates(),
    enabled: !!user?.id,
    refetchInterval: 30000,
  });

  const groupedByCrop = useMemo(() => {
    const map = {};
    for (const rate of marketRates) {
      const crop = rate?.crop_type;
      if (!crop) continue;
      if (!map[crop]) map[crop] = {};
      if (rate?.grade) map[crop][rate.grade] = rate;
    }
    return Object.keys(map)
      .sort((a, b) => a.localeCompare(b))
      .map((crop) => ({ crop, grades: map[crop] }));
  }, [marketRates]);

  const activeCropEntry = selectedCrop
    ? groupedByCrop.find((item) => item.crop === selectedCrop) || null
    : null;

  return (
    <div className="fixed bottom-[calc(4rem+env(safe-area-inset-bottom)+20px)] md:bottom-6 right-4 md:right-6 z-[9999] flex flex-col items-end">
      {isOpen && (
        <div className="mb-4 w-80 bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden transform transition-all duration-300 origin-bottom-right">
          <div className="bg-gradient-to-r from-primary-600 to-green-600 p-4 text-white flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold">
              <TrendingUp size={18} className="animate-pulse" /> {t('live_market_rates')}
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close live market rates panel"
              className="hover:bg-white/20 p-1 rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <X size={18} />
            </button>
          </div>
          <div className="max-h-80 overflow-y-auto p-4 bg-gray-50/50 custom-scrollbar">
            {isLoading ? (
              <div className="flex justify-center p-4">
                <div className="w-6 h-6 border-2 border-primary-200 border-t-primary-600 rounded-full animate-spin"></div>
              </div>
            ) : groupedByCrop.length === 0 ? (
              <p className="text-center text-sm text-gray-500 py-4">{t('no_live_mandi_rates')}</p>
            ) : activeCropEntry ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-gray-200">
                  <button
                    type="button"
                    onClick={() => setSelectedCrop(null)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-700 hover:text-primary-800"
                  >
                    <ArrowLeft size={14} /> {t('all_crops')}
                  </button>
                  <span className="font-bold text-gray-800 text-sm truncate">{localizeApiValue(t, activeCropEntry.crop, i18n.language)}</span>
                </div>
                {GRADES.map((grade) => {
                  const rate = activeCropEntry.grades[grade];
                  return (
                    <div key={grade} className="bg-white p-3 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between">
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${grade === 'A' ? 'bg-green-100 text-green-700' : grade === 'B' ? 'bg-yellow-100 text-yellow-700' : 'bg-gray-100 text-gray-600'}`}>
                        {t('grade_label')} {grade}
                      </span>
                      {rate ? (
                        <div className="text-right tabular-nums">
                          <p className="text-base font-bold text-green-600">₹{rate.price_per_kg}</p>
                          <p className="text-[10px] text-gray-400">{t('per_kg')}</p>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400 italic">{t('not_set')}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                {groupedByCrop.map(({ crop }) => (
                  <button
                    key={crop}
                    type="button"
                    onClick={() => setSelectedCrop(crop)}
                    className="w-full text-left bg-white p-3 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between group hover:border-primary-300 hover:bg-primary-50/30 transition-colors"
                  >
                    <span className="font-bold text-gray-800 text-sm">{localizeApiValue(t, crop, i18n.language)}</span>
                    <ChevronRight size={16} className="text-gray-400 group-hover:text-primary-600 transition-colors" />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="bg-gray-50 p-2 text-center border-t border-gray-100">
            <p className="text-[10px] text-gray-400 font-medium">{t('updated_in_realtime')}</p>
          </div>
        </div>
      )}

      <Tooltip content={isOpen ? 'Hide live market rates' : 'Live market rates'} position="top-end">
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          aria-label={isOpen ? 'Hide live market rates' : 'Show live market rates'}
          aria-expanded={isOpen}
          className="w-14 h-14 bg-gradient-to-r from-primary-600 to-green-600 rounded-full flex items-center justify-center text-white shadow-xl hover:shadow-2xl hover:scale-105 transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
        >
          {isOpen ? <ChevronDown size={24} /> : <TrendingUp size={24} />}
        </button>
      </Tooltip>
    </div>
  );
}
