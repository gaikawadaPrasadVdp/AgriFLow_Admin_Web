import { apiClient } from '../lib/api/client';
import { API_ENDPOINTS } from '../lib/api/config';

export const marketService = {
  async getRates() {
    const res = await apiClient.get(API_ENDPOINTS.MARKET_RATES.LIST_CREATE);
    return Array.isArray(res) ? res : res?.data || [];
  },

  async getCropTypes() {
    try {
      const res = await apiClient.get('/market-rates/crop-types');
      return Array.isArray(res) ? res : res?.data || [];
    } catch {
      return [];
    }
  },

  async setRate(rateData, adminId) {
    const { crop_type, grade, price_per_kg, effective_date } = rateData;
    return await apiClient.post(API_ENDPOINTS.MARKET_RATES.LIST_CREATE, {
      crop_type,
      grade,
      price_per_kg: parseFloat(price_per_kg),
      effective_date: effective_date || new Date().toISOString().split('T')[0]
    });
  },

  async setRatesBulk(rates) {
    return await apiClient.post(API_ENDPOINTS.MARKET_RATES.BULK, {
      rates: rates.map((r) => ({
        crop_type: r.crop_type,
        grade: r.grade,
        variety: r.variety || null,
        price_per_kg: parseFloat(r.price_per_kg),
        effective_date: r.effective_date || new Date().toISOString().split('T')[0],
      })),
    });
  },

  async updateRate(rateId, rateData, adminId) {
    return await this.setRate(rateData, adminId);
  },

  async deleteCropRates(cropType) {
    return await apiClient.delete(API_ENDPOINTS.MARKET_RATES.BY_CROP(cropType));
  }
};

export default marketService;
