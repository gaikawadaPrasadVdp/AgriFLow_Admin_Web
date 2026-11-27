import { apiClient } from '../lib/api/client';
import { API_ENDPOINTS } from '../lib/api/config';

export const ledgerService = {
  async getTransactions(params = {}) {
    const [res, farmersRes] = await Promise.all([
      apiClient.get(API_ENDPOINTS.TRANSACTIONS.LIST, {
        page: params.page || 1,
        page_size: params.page_size || 100,
        search: params.search,
        status: params.status
      }),
      apiClient.get(API_ENDPOINTS.FARMERS.LIST_CREATE, { page_size: 100 }).catch(() => [])
    ]);

    const list = Array.isArray(res) ? res : res?.data || [];
    const rawFarmers = Array.isArray(farmersRes) ? farmersRes : farmersRes?.data || [];
    const farmerList = Array.isArray(rawFarmers) ? rawFarmers : rawFarmers?.farmers || [];
    const farmerMap = new Map(farmerList.map((f) => [f.id, f]));

    return list.map((t) => {
      const farmer = farmerMap.get(t.farmer_id);
      return {
        ...t,
        farmer_name: t.farmer_name || farmer?.name || t.farmer?.name || 'Farmer',
        phone: t.phone || t.farmer_phone || farmer?.phone || t.farmer?.phone || '',
        farmer_phone: t.farmer_phone || farmer?.phone || t.farmer?.phone || '',
      };
    });
  },

  async createTransaction() {
    throw new Error('Direct transaction creation is disabled; transactions are recorded through FastAPI seed purchases and grain sale payouts.');
  },

  async updateTransaction() {
    throw new Error('Direct transaction editing is disabled in the FastAPI ledger.');
  },

  async processPayment(txId, adminId, description) {
    return await apiClient.patch(API_ENDPOINTS.TRANSACTIONS.PAY(txId), {
      description: description || 'Payment processed by manager/admin'
    });
  }
};

export default ledgerService;
