import { apiClient } from '../lib/api/client';
import { API_ENDPOINTS } from '../lib/api/config';

const mapTransaction = (t, farmerMap) => {
  const farmer = farmerMap.get(t.farmer_id);
  return {
    ...t,
    farmer_name: t.farmer_name || farmer?.name || t.farmer?.name || 'Farmer',
    phone: t.phone || t.farmer_phone || farmer?.phone || t.farmer?.phone || '',
    farmer_phone: t.farmer_phone || farmer?.phone || t.farmer?.phone || '',
  };
};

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

    return list.map((t) => mapTransaction(t, farmerMap));
  },

  async getTransactionsPaginated(params = {}) {
    const [res, farmersRes] = await Promise.all([
      apiClient.getPaginated(API_ENDPOINTS.TRANSACTIONS.LIST, {
        page: params.page || 1,
        page_size: params.page_size || 20,
        direction: params.direction && params.direction !== 'all' ? params.direction : undefined,
        reference_type: params.reference_type && params.reference_type !== 'all' ? params.reference_type : undefined,
        status: params.status && params.status !== 'all' ? params.status : undefined,
        from_date: params.from_date || undefined,
        to_date: params.to_date || undefined,
        search: params.search || undefined,
        sort: params.sort || undefined,
        order: params.order || undefined,
      }),
      apiClient.get(API_ENDPOINTS.FARMERS.LIST_CREATE, { page_size: 100 }).catch(() => [])
    ]);

    const rawFarmers = Array.isArray(farmersRes) ? farmersRes : farmersRes?.data || [];
    const farmerList = Array.isArray(rawFarmers) ? rawFarmers : rawFarmers?.farmers || [];
    const farmerMap = new Map(farmerList.map((f) => [f.id, f]));

    return {
      items: res.data.map((t) => mapTransaction(t, farmerMap)),
      pagination: res.pagination,
    };
  },

  async createTransaction(txData) {
    return await apiClient.post(API_ENDPOINTS.TRANSACTIONS.LIST, {
      farmer_id: txData.farmer_id,
      amount: parseFloat(txData.amount),
      direction: txData.direction,
      reference_type: txData.reference_type || 'billing',
      description: txData.description?.trim() || undefined,
      status: txData.status || 'pending',
    });
  },

  async updateTransaction() {
    throw new Error('Direct transaction editing is disabled in the FastAPI ledger.');
  },

  async processPayment(txId, detailsOrAdminId, fallbackDescription) {
    const isDetailsObj = detailsOrAdminId && typeof detailsOrAdminId === 'object';
    const paymentMethod = isDetailsObj ? (detailsOrAdminId.payment_method || 'cash') : 'cash';
    const upiId = isDetailsObj ? (detailsOrAdminId.upi_id || '').trim() : '';
    const refNumber = isDetailsObj ? (detailsOrAdminId.reference_number || '').trim() : '';
    const proofUrl = isDetailsObj ? (detailsOrAdminId.payment_proof_url || '').trim() : '';
    const rawDesc = isDetailsObj
      ? (detailsOrAdminId.description || '').trim()
      : (fallbackDescription || '').trim();

    const methodLabel =
      paymentMethod === 'upi' ? 'UPI' : paymentMethod === 'rtgs' ? 'RTGS / Bank transfer' : 'Cash';
    const metaParts = [`Method: ${methodLabel}`];
    if (upiId) metaParts.push(`UPI: ${upiId}`);
    if (refNumber) metaParts.push(`Ref: ${refNumber}`);
    if (proofUrl) metaParts.push(`Proof: ${proofUrl}`);

    const summarySuffix = metaParts.join(' · ');
    const description = rawDesc ? `${rawDesc} (${summarySuffix})` : summarySuffix;
    const paymentReference = refNumber || upiId || (paymentMethod === 'cash' ? 'CASH' : undefined);

    return await apiClient.patch(API_ENDPOINTS.TRANSACTIONS.PAY(txId), {
      description,
      payment_reference: paymentReference,
    });
  }
};

export default ledgerService;
