import { apiClient } from '../lib/api/client';
import { API_ENDPOINTS } from '../lib/api/config';

export const adminService = {
  // ─── DASHBOARD & REPORTS ──────────────────────────────────────
  async getMonthlyRevenueSeries() {
    const months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months.push(mStr);
    }
    const results = await Promise.all(
      months.map(async (m) => {
        try {
          const res = await apiClient.get(API_ENDPOINTS.ADMIN.MONTHLY_REPORTS, { month: m });
          const d = res?.data || res || {};
          const seedRev = parseFloat(d.total_seed_purchases_amount || 0);
          const grainRev = parseFloat(d.total_grain_sales_amount || 0);
          return {
            month: m,
            total: seedRev + grainRev,
            seed_revenue: seedRev,
            grain_revenue: grainRev,
            bookings: d.total_bookings || 0,
            new_farmers: d.new_farmers || 0
          };
        } catch {
          return { month: m, total: 0, seed_revenue: 0, grain_revenue: 0, bookings: 0, new_farmers: 0 };
        }
      })
    );
    return results;
  },

  async getDashboard() {
    const [dashRes, revenueSeries, whRes, txRes, farmersRes] = await Promise.all([
      apiClient.get(API_ENDPOINTS.ADMIN.DASHBOARD),
      this.getMonthlyRevenueSeries().catch(() => []),
      apiClient.get(API_ENDPOINTS.WAREHOUSES.LIST_CREATE).catch(() => []),
      apiClient.get(API_ENDPOINTS.TRANSACTIONS.LIST, { page: 1, page_size: 5 }).catch(() => []),
      apiClient.get(API_ENDPOINTS.FARMERS.LIST_CREATE, { page_size: 100 }).catch(() => []),
    ]);
    const data = dashRes?.data || dashRes || {};
    const toArray = (res, nestedKey) => {
      if (Array.isArray(res)) return res;
      if (Array.isArray(res?.items)) return res.items;
      if (nestedKey && Array.isArray(res?.[nestedKey])) return res[nestedKey];
      if (Array.isArray(res?.data)) return res.data;
      if (Array.isArray(res?.data?.items)) return res.data.items;
      if (nestedKey && Array.isArray(res?.data?.[nestedKey])) return res.data[nestedKey];
      return [];
    };
    const warehouses = toArray(whRes, 'warehouses').map((w) => ({
      ...w,
      total_capacity_kg: parseFloat(w.total_capacity_kg || w.capacity || 0),
      current_load_kg: parseFloat(w.current_load_kg || 0),
    }));
    const farmerList = toArray(farmersRes, 'farmers');
    const farmerMap = new Map(farmerList.map((f) => [f.id, f]));
    const recentTx = toArray(txRes, 'transactions').map((tx) => ({
      ...tx,
      farmer_name: tx.farmer_name || farmerMap.get(tx.farmer_id)?.name || 'Farmer',
    }));
    return {
      ...data,
      warehouses,
      recentTx,
      monthlySales: Array.isArray(revenueSeries) ? revenueSeries : [],
    };
  },

  async getReportsMonthly(month) {
    return await apiClient.get(API_ENDPOINTS.ADMIN.MONTHLY_REPORTS, { month });
  },

  async getAuditLogs(params = {}) {
    const res = await apiClient.get(API_ENDPOINTS.ADMIN.AUDIT_LOGS, {
      page: params.page || 1,
      page_size: params.page_size || 50,
      search: params.search,
      status: params.status
    });
    return Array.isArray(res) ? res : res?.data || [];
  },

  async getAuditLogsPaginated(params = {}) {
    const res = await apiClient.getPaginated(API_ENDPOINTS.ADMIN.AUDIT_LOGS, {
      page: params.page || 1,
      page_size: params.page_size || 20,
      search: params.search || undefined,
      sort: params.sort || undefined,
      order: params.order || undefined,
    });
    return { items: res.data, pagination: res.pagination };
  },

  // ─── FARMERS MANAGEMENT ───────────────────────────────────────
  async getFarmersPaginated(params = {}) {
    const res = await apiClient.getPaginated(API_ENDPOINTS.FARMERS.LIST_CREATE, {
      page: params.page || 1,
      page_size: params.page_size || 20,
      status: params.status && params.status !== 'all' ? params.status : undefined,
      search: params.search || undefined,
      sort: params.sort || undefined,
      order: params.order || undefined,
    });
    return {
      items: res.data.map((f) => ({
        ...f,
        village: f.farmer_profile?.village || f.village || null,
        address: f.farmer_profile?.address || f.address || null,
        acres_of_land: f.farmer_profile?.acres_of_land || f.acres_of_land || null,
        crop_address: f.farmer_profile?.address || f.crop_address || null,
        bank_status: f.farmer_profile?.bank_status || f.bank_status || null,
        bank_name: f.farmer_profile?.bank_name || f.bank_name || null,
        account_number: f.farmer_profile?.account_number || f.account_number || null,
        ifsc_code: f.farmer_profile?.ifsc_code || f.ifsc_code || null,
        upi_id: f.farmer_profile?.upi_id || f.upi_id || null,
        soil_type: f.farmer_profile?.soil_type || f.soil_type || null,
        irrigation_type: f.farmer_profile?.irrigation_type || f.irrigation_type || null,
        primary_crop: f.farmer_profile?.primary_crop || f.primary_crop || null,
        secondary_crop: f.farmer_profile?.secondary_crop || f.secondary_crop || null,
      })),
      pagination: res.pagination,
    };
  },
  async getFarmers(statusOrOpts, searchArg) {
    const isObj = statusOrOpts && typeof statusOrOpts === 'object';
    const status = isObj ? statusOrOpts.status : statusOrOpts;
    const search = isObj ? statusOrOpts.search : searchArg;
    const pageSize = (isObj && statusOrOpts.page_size) ? statusOrOpts.page_size : 100;
    const res = await apiClient.get(API_ENDPOINTS.FARMERS.LIST_CREATE, {
      status: status && status !== 'all' ? status : undefined,
      search: search || undefined,
      page_size: pageSize
    });
    const list = Array.isArray(res) ? res : res?.data || [];
    const mapped = list.map((f) => ({
      ...f,
      village: f.farmer_profile?.village || f.village || null,
      address: f.farmer_profile?.address || f.address || null,
      acres_of_land: f.farmer_profile?.acres_of_land || f.acres_of_land || null,
      crop_address: f.farmer_profile?.address || f.crop_address || null,
      bank_status: f.farmer_profile?.bank_status || f.bank_status || null,
      bank_name: f.farmer_profile?.bank_name || f.bank_name || null,
      account_number: f.farmer_profile?.account_number || f.account_number || null,
      ifsc_code: f.farmer_profile?.ifsc_code || f.ifsc_code || null,
      upi_id: f.farmer_profile?.upi_id || f.upi_id || null,
      soil_type: f.farmer_profile?.soil_type || f.soil_type || null,
      irrigation_type: f.farmer_profile?.irrigation_type || f.irrigation_type || null,
      primary_crop: f.farmer_profile?.primary_crop || f.primary_crop || null,
      secondary_crop: f.farmer_profile?.secondary_crop || f.secondary_crop || null,
    }));
    return {
      farmers: mapped,
      total: Array.isArray(res) ? mapped.length : res?.pagination?.total || mapped.length
    };
  },

  async getAllFarmers() {
    const res = await apiClient.get(API_ENDPOINTS.FARMERS.LIST_CREATE, {
      page_size: 100
    });
    const list = Array.isArray(res) ? res : res?.data || [];
    return list.map((f) => ({
      ...f,
      address: f.farmer_profile?.address || f.address || null,
      acres_of_land: f.farmer_profile?.acres_of_land || f.acres_of_land || null,
      crop_address: f.farmer_profile?.address || f.crop_address || null,
      bank_status: f.farmer_profile?.bank_status || f.bank_status || null,
      bank_name: f.farmer_profile?.bank_name || f.bank_name || null,
      account_number: f.farmer_profile?.account_number || f.account_number || null,
      ifsc_code: f.farmer_profile?.ifsc_code || f.ifsc_code || null,
      upi_id: f.farmer_profile?.upi_id || f.upi_id || null,
      soil_type: f.farmer_profile?.soil_type || f.soil_type || null,
      irrigation_type: f.farmer_profile?.irrigation_type || f.irrigation_type || null,
      primary_crop: f.farmer_profile?.primary_crop || f.primary_crop || null,
      secondary_crop: f.farmer_profile?.secondary_crop || f.secondary_crop || null,
    }));
  },

  async getFarmerDocuments(farmerId) {
    const res = await apiClient.get(API_ENDPOINTS.FARMERS.DOCUMENTS(farmerId));
    return Array.isArray(res) ? res : (res?.data || []);
  },

  async uploadFarmerDocument(farmerId, docType, file) {
    const formData = new FormData();
    formData.append('doc_type', docType);
    formData.append('file', file);
    return await apiClient.upload(API_ENDPOINTS.FARMERS.DOCUMENTS(farmerId), formData);
  },

  async createFarmer(farmerData) {
    return await apiClient.post(API_ENDPOINTS.FARMERS.LIST_CREATE, {
      name: farmerData.name,
      phone: farmerData.phone,
      password: farmerData.password || 'Farmer@123',
      email: farmerData.email || undefined,
      address: farmerData.address || undefined,
      acres_of_land: farmerData.acres_of_land ? parseFloat(farmerData.acres_of_land) : undefined,
      crop_address: farmerData.crop_address || undefined
    });
  },

  async getFarmerDetails(farmerId) {
    const [res, cropsRes, txRes, salesRes, docsRes] = await Promise.all([
      apiClient.get(API_ENDPOINTS.FARMERS.DETAIL(farmerId)),
      apiClient.get(API_ENDPOINTS.CROPS.LIST_CREATE, { page_size: 100 }).catch(() => []),
      apiClient.get(API_ENDPOINTS.TRANSACTIONS.LIST, { page_size: 100 }).catch(() => []),
      apiClient.get(API_ENDPOINTS.GRAIN_SALES.LIST_CREATE, { page_size: 100 }).catch(() => []),
      apiClient.get(API_ENDPOINTS.FARMERS.DOCUMENTS(farmerId)).catch(() => [])
    ]);
    const farmer = {
      ...res,
      address: res?.farmer_profile?.address || res?.address || null,
      acres_of_land: res?.farmer_profile?.acres_of_land || res?.acres_of_land || null,
      crop_address: res?.farmer_profile?.address || res?.crop_address || null,
      bank_status: res?.farmer_profile?.bank_status || res?.bank_status || null,
      bank_name: res?.farmer_profile?.bank_name || res?.bank_name || null,
      account_number: res?.farmer_profile?.account_number || res?.account_number || null,
      ifsc_code: res?.farmer_profile?.ifsc_code || res?.ifsc_code || null,
      upi_id: res?.farmer_profile?.upi_id || res?.upi_id || null,
      soil_type: res?.farmer_profile?.soil_type || res?.soil_type || null,
      irrigation_type: res?.farmer_profile?.irrigation_type || res?.irrigation_type || null,
      primary_crop: res?.farmer_profile?.primary_crop || res?.primary_crop || null,
      secondary_crop: res?.farmer_profile?.secondary_crop || res?.secondary_crop || null,
    };
    const allCrops = Array.isArray(cropsRes) ? cropsRes : (cropsRes?.data || []);
    const allTx = Array.isArray(txRes) ? txRes : (txRes?.data || []);
    const allSales = Array.isArray(salesRes) ? salesRes : (salesRes?.data || []);
    const documents = Array.isArray(docsRes) ? docsRes : (docsRes?.data || []);
    return {
      farmer,
      crops: allCrops.filter((c) => c.farmer_id === farmerId),
      transactions: allTx.filter((t) => t.farmer_id === farmerId),
      grainSales: allSales.filter((s) => s.farmer_id === farmerId),
      documents
    };
  },

  async deleteFarmer(farmerId, adminId, adminName, profileUuid) {
    return await apiClient.patch(API_ENDPOINTS.FARMERS.APPROVAL(farmerId), {
      status: 'rejected'
    });
  },

  async updateFarmer(farmerId, data) {
    const payload = {};
    if (data.name !== undefined && data.name !== '') payload.name = data.name;
    if (data.phone !== undefined && data.phone !== '') payload.phone = data.phone;
    if (data.email !== undefined) payload.email = data.email || null;
    if (data.address !== undefined) payload.address = data.address || null;
    if (data.acres_of_land !== undefined && data.acres_of_land !== '') {
      payload.acres_of_land = parseFloat(data.acres_of_land);
    }
    if (data.soil_type !== undefined) payload.soil_type = data.soil_type || null;
    if (data.irrigation_type !== undefined) payload.irrigation_type = data.irrigation_type || null;
    if (data.primary_crop !== undefined) payload.primary_crop = data.primary_crop || null;
    if (data.secondary_crop !== undefined) payload.secondary_crop = data.secondary_crop || null;
    return await apiClient.patch(API_ENDPOINTS.FARMERS.DETAIL(farmerId), payload);
  },

  async reviewProfileChangeRequest(requestId, status, adminNotes) {
    return await apiClient.patch(
      `/farmers/profile-change-requests/${requestId}`,
      {
        status,
        ...(adminNotes ? { admin_notes: adminNotes } : {}),
      }
    );
  },

  // ─── MANAGERS MANAGEMENT ──────────────────────────────────────
  async getManagers() {
    const res = await apiClient.get(API_ENDPOINTS.MANAGERS.LIST_CREATE, {
      page_size: 100
    });
    const list = Array.isArray(res) ? res : res?.data || [];
    return {
      managers: list,
      total: Array.isArray(res) ? list.length : res?.pagination?.total || list.length
    };
  },

  async getManagersPaginated(params = {}) {
    const res = await apiClient.getPaginated(API_ENDPOINTS.MANAGERS.LIST_CREATE, {
      page: params.page || 1,
      page_size: params.page_size || 20,
      status: params.status && params.status !== 'all' ? params.status : undefined,
      search: params.search || undefined,
      sort: params.sort || undefined,
      order: params.order || undefined,
    });
    return { items: res.data, pagination: res.pagination };
  },

  async createManager(managerData) {
    return await apiClient.post(API_ENDPOINTS.MANAGERS.LIST_CREATE, managerData);
  },

  async updateManagerStatus(managerId, status, adminId) {
    let mappedStatus = status;
    if (status === 'approved') mappedStatus = 'active';
    return await apiClient.patch(API_ENDPOINTS.MANAGERS.STATUS(managerId), {
      status: mappedStatus
    });
  },

  async updateManager(managerId, managerData, adminId) {
    const { status, ...profileFields } = managerData;
    const updated = await apiClient.patch(API_ENDPOINTS.MANAGERS.BY_ID(managerId), {
      name: profileFields.name || undefined,
      phone: profileFields.phone || undefined,
      email: profileFields.email || null,
      assigned_region: profileFields.assigned_region,
      department: profileFields.department,
    });
    if (status) {
      await this.updateManagerStatus(managerId, status, adminId);
    }
    return updated;
  },

  async resetManagerPassword(managerId, newPassword) {
    return await apiClient.post(API_ENDPOINTS.MANAGERS.RESET_PASSWORD(managerId), {
      new_password: newPassword
    });
  },

  // ─── SEEDS INVENTORY ──────────────────────────────────────────
  async getSeeds() {
    const [seedsRes, whRes] = await Promise.all([
      apiClient.get(API_ENDPOINTS.SEEDS.LIST_CREATE),
      apiClient.get(API_ENDPOINTS.WAREHOUSES.LIST_CREATE).catch(() => [])
    ]);
    const rawSeeds = Array.isArray(seedsRes) ? seedsRes : (seedsRes?.data || []);
    const rawWh = Array.isArray(whRes) ? whRes : (whRes?.data || []);
    const whList = Array.isArray(rawWh) ? rawWh : (rawWh?.warehouses || []);

    const seeds = rawSeeds.map((seed) => {
      if (Array.isArray(seed.warehouses) && seed.warehouses.length > 0) {
        return seed;
      }
      const warehouseIds = Array.isArray(seed.warehouse_ids) ? seed.warehouse_ids : (seed.warehouse_id ? [seed.warehouse_id] : []);
      const assignedWarehouses = whList
        .filter((wh) => warehouseIds.some((id) => String(id) === String(wh.id)))
        .map((wh) => ({ id: wh.id, name: wh.name, address: wh.address }));
      return {
        ...seed,
        warehouses: assignedWarehouses
      };
    });

    return { seeds };
  },

  async createSeed(seedData) {
    const payload = {
      name: seedData.name,
      crop_type: seedData.crop_type || undefined,
      variety: seedData.variety || null,
      price_per_kg: parseFloat(seedData.price_per_kg),
      stock_kg: parseFloat(seedData.stock_kg),
      warehouse_ids: Array.isArray(seedData.warehouse_ids) ? seedData.warehouse_ids : [],
      description: seedData.description || null,
      image_url: seedData.image_url || null
    };
    if (seedData.price_grade_a !== undefined && seedData.price_grade_a !== null && seedData.price_grade_a !== '') {
      payload.price_grade_a = parseFloat(seedData.price_grade_a);
    }
    if (seedData.price_grade_b !== undefined && seedData.price_grade_b !== null && seedData.price_grade_b !== '') {
      payload.price_grade_b = parseFloat(seedData.price_grade_b);
    }
    if (seedData.price_grade_c !== undefined && seedData.price_grade_c !== null && seedData.price_grade_c !== '') {
      payload.price_grade_c = parseFloat(seedData.price_grade_c);
    }
    if (seedData.max_order_quantity_kg !== undefined && seedData.max_order_quantity_kg !== null && seedData.max_order_quantity_kg !== '') {
      payload.max_order_quantity_kg = parseFloat(seedData.max_order_quantity_kg);
    }
    return await apiClient.post(API_ENDPOINTS.SEEDS.LIST_CREATE, payload);
  },

  async updateSeed(seedId, seedData) {
    const cleanPayload = {};
    if (seedData.name !== undefined) cleanPayload.name = seedData.name;
    if (seedData.crop_type !== undefined) cleanPayload.crop_type = seedData.crop_type || null;
    if (seedData.variety !== undefined) cleanPayload.variety = seedData.variety || null;
    if (seedData.price_per_kg !== undefined) cleanPayload.price_per_kg = parseFloat(seedData.price_per_kg);
    if (seedData.price_grade_a !== undefined) {
      cleanPayload.price_grade_a = seedData.price_grade_a !== null && seedData.price_grade_a !== '' ? parseFloat(seedData.price_grade_a) : null;
    }
    if (seedData.price_grade_b !== undefined) {
      cleanPayload.price_grade_b = seedData.price_grade_b !== null && seedData.price_grade_b !== '' ? parseFloat(seedData.price_grade_b) : null;
    }
    if (seedData.price_grade_c !== undefined) {
      cleanPayload.price_grade_c = seedData.price_grade_c !== null && seedData.price_grade_c !== '' ? parseFloat(seedData.price_grade_c) : null;
    }
    if (seedData.max_order_quantity_kg !== undefined) {
      cleanPayload.max_order_quantity_kg = seedData.max_order_quantity_kg !== null && seedData.max_order_quantity_kg !== '' ? parseFloat(seedData.max_order_quantity_kg) : null;
    }
    if (seedData.stock_kg !== undefined) cleanPayload.stock_kg = parseFloat(seedData.stock_kg);
    if (seedData.description !== undefined) cleanPayload.description = seedData.description || null;
    if (seedData.image_url !== undefined) cleanPayload.image_url = seedData.image_url || null;
    if (seedData.is_active !== undefined) cleanPayload.is_active = Boolean(seedData.is_active);
    if (seedData.warehouse_ids !== undefined) cleanPayload.warehouse_ids = seedData.warehouse_ids;
    return await apiClient.patch(API_ENDPOINTS.SEEDS.BY_ID(seedId), cleanPayload);
  },

  async deleteSeed(seedId, reason) {
    return await apiClient.delete(API_ENDPOINTS.SEEDS.BY_ID(seedId), {
      body: JSON.stringify({ reason: String(reason || '').trim() }),
    });
  },

  // ─── SEED PURCHASES ───────────────────────────────────────────
  async getSeedPurchases() {
    const [purchasesRes, farmersRes, seedsRes] = await Promise.all([
      apiClient.get(API_ENDPOINTS.SEED_PURCHASES.LIST_CREATE, { page_size: 100 }),
      apiClient.get(API_ENDPOINTS.FARMERS.LIST_CREATE, { page_size: 100 }).catch(() => []),
      apiClient.get(API_ENDPOINTS.SEEDS.LIST_CREATE).catch(() => [])
    ]);

    const rawPurchases = Array.isArray(purchasesRes) ? purchasesRes : (purchasesRes?.data || []);
    const rawFarmers = Array.isArray(farmersRes) ? farmersRes : (farmersRes?.data || []);
    const rawSeeds = Array.isArray(seedsRes) ? seedsRes : (seedsRes?.data || []);

    const farmerList = Array.isArray(rawFarmers) ? rawFarmers : (rawFarmers?.farmers || []);
    const seedList = Array.isArray(rawSeeds) ? rawSeeds : (rawSeeds?.seeds || []);

    const farmerMap = new Map(farmerList.map((f) => [f.id, f]));
    const seedMap = new Map(seedList.map((s) => [s.id, s]));

    const purchases = rawPurchases.map((p) => {
      const farmer = farmerMap.get(p.farmer_id);
      const seed = seedMap.get(p.seed_id);
      return {
        ...p,
        farmer_name: farmer?.name || p.farmer_name || 'Farmer',
        farmer_phone: farmer?.phone || p.farmer_phone || '',
        farmer_email: farmer?.email || p.farmer_email || '',
        farmer_address: farmer?.farmer_profile?.address || farmer?.address || '',
        seed_name: seed?.name || p.seed_name || 'Seed',
        seed_variety: seed?.variety || p.seed_variety || '',
        quantity_kg: parseFloat(p.quantity_kg || 0),
        price_per_kg: parseFloat(p.price_per_kg || 0),
        total_amount: parseFloat(p.total_amount || 0)
      };
    });

    return { purchases };
  },

  async getSeedPurchasesPaginated(params = {}) {
    const [purchasesRes, farmersRes, seedsRes] = await Promise.all([
      apiClient.getPaginated(API_ENDPOINTS.SEED_PURCHASES.LIST_CREATE, {
        page: params.page || 1,
        page_size: params.page_size || 20,
        status: params.status && params.status !== 'all' ? params.status : undefined,
        search: params.search || undefined,
        sort: params.sort || undefined,
        order: params.order || undefined,
      }),
      apiClient.get(API_ENDPOINTS.FARMERS.LIST_CREATE, { page_size: 100 }).catch(() => []),
      apiClient.get(API_ENDPOINTS.SEEDS.LIST_CREATE).catch(() => [])
    ]);

    const rawFarmers = Array.isArray(farmersRes) ? farmersRes : (farmersRes?.data || []);
    const rawSeeds = Array.isArray(seedsRes) ? seedsRes : (seedsRes?.data || []);
    const farmerList = Array.isArray(rawFarmers) ? rawFarmers : (rawFarmers?.farmers || []);
    const seedList = Array.isArray(rawSeeds) ? rawSeeds : (rawSeeds?.seeds || []);
    const farmerMap = new Map(farmerList.map((f) => [f.id, f]));
    const seedMap = new Map(seedList.map((s) => [s.id, s]));

    return {
      items: purchasesRes.data.map((p) => {
        const farmer = farmerMap.get(p.farmer_id);
        const seed = seedMap.get(p.seed_id);
        return {
          ...p,
          farmer_name: farmer?.name || p.farmer_name || 'Farmer',
          farmer_phone: farmer?.phone || p.farmer_phone || '',
          farmer_email: farmer?.email || p.farmer_email || '',
          farmer_address: farmer?.farmer_profile?.address || farmer?.address || '',
          seed_name: seed?.name || p.seed_name || 'Seed',
          seed_variety: seed?.variety || p.seed_variety || '',
          quantity_kg: parseFloat(p.quantity_kg || 0),
          price_per_kg: parseFloat(p.price_per_kg || 0),
          total_amount: parseFloat(p.total_amount || 0)
        };
      }),
      pagination: purchasesRes.pagination,
    };
  },

  async updateSeedPurchaseStatus(purchaseId, status, adminId, reason) {
    let payment_status = status;
    if (status === 'approved') payment_status = 'paid';
    if (status === 'rejected') payment_status = 'failed';
    const payload = { payment_status };
    if (reason && String(reason).trim()) {
      payload.reason = String(reason).trim();
      payload.rejection_reason = String(reason).trim();
      payload.notes = String(reason).trim();
    }
    return await apiClient.patch(API_ENDPOINTS.SEED_PURCHASES.STATUS(purchaseId), payload);
  },

  // ─── WAREHOUSES ───────────────────────────────────────────────
  async getWarehouses() {
    const res = await apiClient.get(API_ENDPOINTS.WAREHOUSES.LIST_CREATE);
    const list = Array.isArray(res) ? res : res?.data || [];
    return {
      warehouses: list.map((w) => ({
        ...w,
        total_capacity_kg: parseFloat(w.total_capacity_kg || w.capacity || 0),
        current_load_kg: parseFloat(w.current_load_kg || 0),
        inventory: (Array.isArray(w.inventory) ? w.inventory : (Array.isArray(w.warehouse_inventory) ? w.warehouse_inventory : [])).map((inv) => ({
          ...inv,
          quantity_kg: parseFloat(inv.quantity_kg || 0)
        }))
      }))
    };
  }
};

export default adminService;


