import { apiClient } from '@/lib/api/client';
import { API_ENDPOINTS } from '@/lib/api/config';
import type { MarketRatePublic, PublicStatsResponse, SeedPublic } from '@/types/public';

export interface PublicEnquiryPayload {
  name: string;
  phone: string;
  topic?: string;
  message?: string;
}

export const publicService = {
  getStats: async (): Promise<PublicStatsResponse> => {
    return await apiClient.get<PublicStatsResponse>(API_ENDPOINTS.PUBLIC.STATS);
  },

  getMarketRates: async (): Promise<MarketRatePublic[]> => {
    const res = await apiClient.get<MarketRatePublic[]>(API_ENDPOINTS.PUBLIC.MARKET_RATES);
    return Array.isArray(res) ? res : [];
  },

  getSeeds: async (): Promise<SeedPublic[]> => {
    const res = await apiClient.get<SeedPublic[]>(API_ENDPOINTS.PUBLIC.SEEDS);
    return Array.isArray(res) ? res : [];
  },

  submitEnquiry: async (payload: PublicEnquiryPayload): Promise<{ submitted: boolean; phone: string }> => {
    return await apiClient.post<{ submitted: boolean; phone: string }>(API_ENDPOINTS.PUBLIC.ENQUIRIES, payload);
  },
};

export default publicService;
