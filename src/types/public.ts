export interface PublicStatsResponse {
  farmers: number;
  crops: number;
  seeds: number;
  warehouses: number;
}

export interface MarketRatePublic {
  id?: string;
  crop_type: string;
  variety?: string | null;
  grade: 'A' | 'B' | 'C' | string;
  price_per_kg: number | string;
  price_per_qtl?: number | string | null;
  effective_date?: string | null;
}

export interface SeedPublic {
  id: string;
  name: string;
  crop_type?: string | null;
  variety?: string | null;
  price_per_kg: number | string;
  price_grade_a?: number | string | null;
  price_grade_b?: number | string | null;
  price_grade_c?: number | string | null;
  stock_kg: number | string;
  description?: string | null;
  image_url?: string | null;
  is_active: boolean;
}
