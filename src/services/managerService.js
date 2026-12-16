import { apiClient } from '../lib/api/client';
import { API_ENDPOINTS } from '../lib/api/config';

export const managerService = {
  // ─── FARMER APPROVALS & BANK REQUESTS ─────────────────────────
  async approveFarmer(farmerId, status, notes, adminId) {
    let mappedStatus = status;
    if (status === 'approved') mappedStatus = 'active';
    return await apiClient.patch(API_ENDPOINTS.FARMERS.APPROVAL(farmerId), {
      status: mappedStatus
    });
  },

  async getBankRequests() {
    const [res, farmersRes] = await Promise.all([
      apiClient.get(API_ENDPOINTS.FARMERS.BANK_REQUESTS, { page_size: 100 }),
      apiClient.get(API_ENDPOINTS.FARMERS.LIST_CREATE, { page_size: 100 }).catch(() => [])
    ]);
    const list = Array.isArray(res) ? res : res?.data || [];
    const rawFarmers = Array.isArray(farmersRes) ? farmersRes : (farmersRes?.data || []);
    const farmerList = Array.isArray(rawFarmers) ? rawFarmers : (rawFarmers?.farmers || []);
    const farmerMap = new Map(farmerList.map((f) => [f.id, f]));
    return {
      requests: list.map((r) => {
        const farmer = farmerMap.get(r.farmer_id);
        return {
          ...r,
          farmer_name: r.farmer_name || farmer?.name || 'Farmer',
          farmer_phone: r.farmer_phone || farmer?.phone || '',
        };
      })
    };
  },

  async getBankRequestsPaginated(params = {}) {
    const [res, farmersRes] = await Promise.all([
      apiClient.getPaginated(API_ENDPOINTS.FARMERS.BANK_REQUESTS, {
        page: params.page || 1,
        page_size: params.page_size || 20,
        status: params.status && params.status !== 'all' ? params.status : undefined,
        search: params.search || undefined,
        sort: params.sort || undefined,
        order: params.order || undefined,
      }),
      apiClient.get(API_ENDPOINTS.FARMERS.LIST_CREATE, { page_size: 100 }).catch(() => [])
    ]);
    const rawFarmers = Array.isArray(farmersRes) ? farmersRes : (farmersRes?.data || []);
    const farmerList = Array.isArray(rawFarmers) ? rawFarmers : (rawFarmers?.farmers || []);
    const farmerMap = new Map(farmerList.map((f) => [f.id, f]));
    return {
      items: res.data.map((r) => {
        const farmer = farmerMap.get(r.farmer_id);
        return {
          ...r,
          farmer_name: r.farmer_name || farmer?.name || 'Farmer',
          farmer_phone: r.farmer_phone || farmer?.phone || '',
        };
      }),
      pagination: res.pagination,
    };
  },

  async reviewBankRequest(requestId, status, notes, adminId) {
    return await apiClient.patch(API_ENDPOINTS.FARMERS.BANK_REQUEST_REVIEW(requestId), {
      approve: status === 'approved' || status === true,
      admin_notes: notes || null
    });
  },

  async revealFarmerBankDetails(farmerId) {
    return await apiClient.get(API_ENDPOINTS.FARMERS.BANK_DETAILS(farmerId));
  },

  // ─── FARM VISITS & CROPS ──────────────────────────────────────
  async getVisits(adminId, role) {
    const canListManagers = !role || role === 'super_admin' || role === 'admin';
    const [visitsRes, farmersRes, cropsRes, managersRes] = await Promise.all([
      apiClient.get(API_ENDPOINTS.FARM_VISITS.LIST_CREATE, { page_size: 100 }),
      apiClient.get(API_ENDPOINTS.FARMERS.LIST_CREATE, { page_size: 100 }).catch(() => []),
      apiClient.get(API_ENDPOINTS.CROPS.LIST_CREATE, { page_size: 100 }).catch(() => []),
      canListManagers ? apiClient.get(API_ENDPOINTS.MANAGERS.LIST_CREATE, { page_size: 100 }).catch(() => []) : Promise.resolve([])
    ]);

    const rawVisits = Array.isArray(visitsRes) ? visitsRes : (visitsRes?.data || []);
    const rawFarmers = Array.isArray(farmersRes) ? farmersRes : (farmersRes?.data || []);
    const farmerList = Array.isArray(rawFarmers) ? rawFarmers : (rawFarmers?.farmers || []);
    const rawCrops = Array.isArray(cropsRes) ? cropsRes : (cropsRes?.data || []);
    const rawManagers = Array.isArray(managersRes) ? managersRes : (managersRes?.data || []);
    const managerList = Array.isArray(rawManagers) ? rawManagers : (rawManagers?.managers || []);

    const farmerMap = new Map(farmerList.map((f) => [f.id, f]));
    const cropMap = new Map(rawCrops.map((c) => [c.id, c]));
    const managerMap = new Map(managerList.map((m) => [m.id, m]));

    return {
      visits: rawVisits.map((v) => {
        const farmer = farmerMap.get(v.farmer_id);
        const crop = cropMap.get(v.crop_id);
        const staff = v.staff_id ? managerMap.get(v.staff_id) : null;
        return {
          ...v,
          admin_id: v.staff_id || v.admin_id || '',
          staff_id: v.staff_id || v.admin_id || '',
          image_url: v.image_url || (v.report && /^https?:\/\//i.test(v.report) ? v.report : null),
          farmer_name: v.farmer_name || farmer?.name || 'Farmer',
          farmer_phone: v.farmer_phone || farmer?.phone || '',
          crop_address: v.crop_address || farmer?.farmer_profile?.address || farmer?.address || '',
          crop_type: v.crop_type || crop?.crop_type || '',
          crop_acres: v.crop_acres ?? crop?.acres ?? null,
          farmer_acres: v.farmer_acres ?? farmer?.farmer_profile?.acres_of_land ?? farmer?.acres_of_land ?? null,
          sowing_date: v.sowing_date || crop?.sowing_date || '',
          manager_name: v.manager_name || staff?.name || '',
          manager_phone: v.manager_phone || staff?.phone || '',
        };
      })
    };
  },

  async getVisitsPaginated(adminId, role, params = {}) {
    const canListManagers = !role || role === 'super_admin' || role === 'admin';
    const [visitsRes, farmersRes, cropsRes, managersRes] = await Promise.all([
      apiClient.getPaginated(API_ENDPOINTS.FARM_VISITS.LIST_CREATE, {
        page: params.page || 1,
        page_size: params.page_size || 20,
        status: params.status && params.status !== 'all' ? params.status : undefined,
        search: params.search || undefined,
        sort: params.sort || undefined,
        order: params.order || undefined,
      }),
      apiClient.get(API_ENDPOINTS.FARMERS.LIST_CREATE, { page_size: 100 }).catch(() => []),
      apiClient.get(API_ENDPOINTS.CROPS.LIST_CREATE, { page_size: 100 }).catch(() => []),
      canListManagers ? apiClient.get(API_ENDPOINTS.MANAGERS.LIST_CREATE, { page_size: 100 }).catch(() => []) : Promise.resolve([])
    ]);

    const rawFarmers = Array.isArray(farmersRes) ? farmersRes : (farmersRes?.data || []);
    const farmerList = Array.isArray(rawFarmers) ? rawFarmers : (rawFarmers?.farmers || []);
    const rawCrops = Array.isArray(cropsRes) ? cropsRes : (cropsRes?.data || []);
    const rawManagers = Array.isArray(managersRes) ? managersRes : (managersRes?.data || []);
    const managerList = Array.isArray(rawManagers) ? rawManagers : (rawManagers?.managers || []);

    const farmerMap = new Map(farmerList.map((f) => [f.id, f]));
    const cropMap = new Map(rawCrops.map((c) => [c.id, c]));
    const managerMap = new Map(managerList.map((m) => [m.id, m]));

    return {
      items: visitsRes.data.map((v) => {
        const farmer = farmerMap.get(v.farmer_id);
        const crop = cropMap.get(v.crop_id);
        const staff = v.staff_id ? managerMap.get(v.staff_id) : null;
        return {
          ...v,
          admin_id: v.staff_id || v.admin_id || '',
          staff_id: v.staff_id || v.admin_id || '',
          image_url: v.image_url || (v.report && /^https?:\/\//i.test(v.report) ? v.report : null),
          farmer_name: v.farmer_name || farmer?.name || 'Farmer',
          farmer_phone: v.farmer_phone || farmer?.phone || '',
          crop_address: v.crop_address || farmer?.farmer_profile?.address || farmer?.address || '',
          crop_type: v.crop_type || crop?.crop_type || '',
          crop_acres: v.crop_acres ?? crop?.acres ?? null,
          farmer_acres: v.farmer_acres ?? farmer?.farmer_profile?.acres_of_land ?? farmer?.acres_of_land ?? null,
          sowing_date: v.sowing_date || crop?.sowing_date || '',
          manager_name: v.manager_name || staff?.name || '',
          manager_phone: v.manager_phone || staff?.phone || '',
        };
      }),
      pagination: visitsRes.pagination,
    };
  },

  async getCrops() {
    const [res, farmersRes] = await Promise.all([
      apiClient.get(API_ENDPOINTS.CROPS.LIST_CREATE, { page_size: 100 }),
      apiClient.get(API_ENDPOINTS.FARMERS.LIST_CREATE, { page_size: 100 }).catch(() => [])
    ]);
    const list = Array.isArray(res) ? res : res?.data || [];
    const rawFarmers = Array.isArray(farmersRes) ? farmersRes : (farmersRes?.data || []);
    const farmerList = Array.isArray(rawFarmers) ? rawFarmers : (rawFarmers?.farmers || []);
    const farmerMap = new Map(farmerList.map((f) => [f.id, f]));
    return {
      crops: list.map((c) => {
        const farmer = farmerMap.get(c.farmer_id);
        return {
          ...c,
          farmer_name: c.farmer_name || farmer?.name || 'Farmer',
          farmer_phone: c.farmer_phone || farmer?.phone || '',
        };
      })
    };
  },

  async getCropsPaginated(params = {}) {
    const [res, farmersRes] = await Promise.all([
      apiClient.getPaginated(API_ENDPOINTS.CROPS.LIST_CREATE, {
        page: params.page || 1,
        page_size: params.page_size || 20,
        status: params.status && params.status !== 'all' ? params.status : undefined,
        search: params.search || undefined,
        sort: params.sort || undefined,
        order: params.order || undefined,
      }),
      apiClient.get(API_ENDPOINTS.FARMERS.LIST_CREATE, { page_size: 100 }).catch(() => [])
    ]);
    const rawFarmers = Array.isArray(farmersRes) ? farmersRes : (farmersRes?.data || []);
    const farmerList = Array.isArray(rawFarmers) ? rawFarmers : (rawFarmers?.farmers || []);
    const farmerMap = new Map(farmerList.map((f) => [f.id, f]));
    return {
      items: res.data.map((c) => {
        const farmer = farmerMap.get(c.farmer_id);
        return {
          ...c,
          farmer_name: c.farmer_name || farmer?.name || 'Farmer',
          farmer_phone: c.farmer_phone || farmer?.phone || '',
        };
      }),
      pagination: res.pagination,
    };
  },

  async getActiveCrops() {
    const [res, farmersRes] = await Promise.all([
      apiClient.get(API_ENDPOINTS.CROPS.ACTIVE, { page_size: 100 }),
      apiClient.get(API_ENDPOINTS.FARMERS.LIST_CREATE, { page_size: 100 }).catch(() => [])
    ]);
    const list = Array.isArray(res) ? res : res?.data || [];
    const rawFarmers = Array.isArray(farmersRes) ? farmersRes : (farmersRes?.data || []);
    const farmerList = Array.isArray(rawFarmers) ? rawFarmers : (rawFarmers?.farmers || []);
    const farmerMap = new Map(farmerList.map((f) => [f.id, f]));
    return {
      crops: list.map((c) => ({
        ...c,
        id: c.id || c.crop_id,
        crop_id: c.id || c.crop_id,
        farmer_name: c.farmer_name || farmerMap.get(c.farmer_id)?.name || c.farmer?.name || 'Farmer'
      }))
    };
  },

  async scheduleVisit(visitData, adminId, adminRole) {
    if (visitData.visit_id) {
      return await apiClient.patch(API_ENDPOINTS.FARM_VISITS.SCHEDULE(visitData.visit_id), {
        scheduled_date: visitData.scheduled_date || undefined,
        staff_id: visitData.staff_id || visitData.admin_id || undefined
      });
    }
    return await apiClient.post(API_ENDPOINTS.FARM_VISITS.LIST_CREATE, {
      crop_id: visitData.crop_id,
      visit_month: parseInt(visitData.visit_month, 10) || 1,
      scheduled_date: visitData.scheduled_date,
      staff_id: visitData.staff_id || visitData.admin_id || undefined
    });
  },

  async assignStaffToVisit(visitId, staffId) {
    return await apiClient.patch(API_ENDPOINTS.FARM_VISITS.SCHEDULE(visitId), {
      staff_id: staffId || null
    });
  },

  async updateVisit(visitId, visitData, adminId) {
    return await apiClient.patch(API_ENDPOINTS.FARM_VISITS.COMPLETE(visitId), {
      verified_acres: (visitData.verified_acres && parseFloat(visitData.verified_acres) > 0) ? parseFloat(visitData.verified_acres) : 1.0,
      report: visitData.report || visitData.notes || 'Farm visit verified and completed',
      diagnosis: visitData.diagnosis || null,
      recommendation: visitData.recommendation || null,
      image_path: visitData.image_path || null,
      actual_date: visitData.actual_date || null,
    });
  },

  async triggerVisitNotifications(adminId) {
    return await apiClient.post(API_ENDPOINTS.FARM_VISITS.REMINDERS);
  },

  // ─── BOOKING SLOTS & INSPECTIONS ──────────────────────────────
  async getBookingSlots() {
    const [bookingsRes, farmersRes, warehousesRes, slotsRes, salesRes] = await Promise.all([
      apiClient.get(API_ENDPOINTS.BOOKINGS.LIST_CREATE, { page_size: 100 }),
      apiClient.get(API_ENDPOINTS.FARMERS.LIST_CREATE, { page_size: 100 }).catch(() => []),
      apiClient.get(API_ENDPOINTS.WAREHOUSES.LIST_CREATE).catch(() => []),
      apiClient.get(API_ENDPOINTS.WAREHOUSE_SLOTS.LIST_CREATE).catch(() => []),
      apiClient.get(API_ENDPOINTS.GRAIN_SALES.LIST_CREATE, { page_size: 100 }).catch(() => [])
    ]);

    const rawBookings = Array.isArray(bookingsRes) ? bookingsRes : (bookingsRes?.data || []);
    const rawFarmers = Array.isArray(farmersRes) ? farmersRes : (farmersRes?.data || farmersRes?.farmers || []);
    const rawWarehouses = Array.isArray(warehousesRes) ? warehousesRes : (warehousesRes?.data || warehousesRes?.warehouses || []);
    const rawSlots = Array.isArray(slotsRes) ? slotsRes : (slotsRes?.data || []);
    const rawSales = Array.isArray(salesRes) ? salesRes : (salesRes?.data || []);

    const farmerList = Array.isArray(rawFarmers) ? rawFarmers : (rawFarmers?.farmers || []);
    const warehouseList = Array.isArray(rawWarehouses) ? rawWarehouses : (rawWarehouses?.warehouses || []);
    const slotList = Array.isArray(rawSlots) ? rawSlots : [];
    const salesList = Array.isArray(rawSales) ? rawSales : (rawSales?.sales || []);

    const farmerMap = new Map(farmerList.map((f) => [f.id, f]));
    const warehouseMap = new Map(warehouseList.map((w) => [w.id, w]));
    const slotMap = new Map(slotList.map((s) => [s.id, s]));
    const saleMap = new Map(salesList.map((gs) => [gs.id, gs]));

    const slots = rawBookings.map((b) => {
      const farmer = farmerMap.get(b.farmer_id);
      const warehouse = warehouseMap.get(b.warehouse_id);
      const slot = b.warehouse_slot_id ? slotMap.get(b.warehouse_slot_id) : null;
      const grainSale = b.grain_sale_id ? saleMap.get(b.grain_sale_id) : null;

      return {
        ...b,
        farmer_name: farmer?.name || b.farmer_name || 'Farmer',
        phone: farmer?.phone || b.phone || '',
        farmer_phone: farmer?.phone || b.phone || '',
        farmer_email: farmer?.email || '',
        farmer_address: farmer?.farmer_profile?.address || farmer?.address || '',
        warehouse_name: warehouse?.name || b.warehouse_name || 'Warehouse',
        warehouse_address: warehouse?.address || '',
        delivery_address: warehouse?.address || farmer?.farmer_profile?.address || farmer?.address || '',
        start_time: slot?.start_time || b.start_time || '',
        end_time: slot?.end_time || b.end_time || '',
        quantity_kg: parseFloat(b.quantity_kg || 0),
        grain_sale: grainSale || null,
      };
    });

    return { slots };
  },

  async getBookingSlotsPaginated(params = {}) {
    const [bookingsRes, farmersRes, warehousesRes, slotsRes, salesRes] = await Promise.all([
      apiClient.getPaginated(API_ENDPOINTS.BOOKINGS.LIST_CREATE, {
        page: params.page || 1,
        page_size: params.page_size || 20,
        status: params.status && params.status !== 'all' ? params.status : undefined,
        search: params.search || undefined,
        sort: params.sort || undefined,
        order: params.order || undefined,
      }),
      apiClient.get(API_ENDPOINTS.FARMERS.LIST_CREATE, { page_size: 100 }).catch(() => []),
      apiClient.get(API_ENDPOINTS.WAREHOUSES.LIST_CREATE).catch(() => []),
      apiClient.get(API_ENDPOINTS.WAREHOUSE_SLOTS.LIST_CREATE).catch(() => []),
      apiClient.get(API_ENDPOINTS.GRAIN_SALES.LIST_CREATE, { page_size: 100 }).catch(() => [])
    ]);

    const rawFarmers = Array.isArray(farmersRes) ? farmersRes : (farmersRes?.data || farmersRes?.farmers || []);
    const rawWarehouses = Array.isArray(warehousesRes) ? warehousesRes : (warehousesRes?.data || warehousesRes?.warehouses || []);
    const rawSlots = Array.isArray(slotsRes) ? slotsRes : (slotsRes?.data || []);
    const rawSales = Array.isArray(salesRes) ? salesRes : (salesRes?.data || []);

    const farmerList = Array.isArray(rawFarmers) ? rawFarmers : (rawFarmers?.farmers || []);
    const warehouseList = Array.isArray(rawWarehouses) ? rawWarehouses : (rawWarehouses?.warehouses || []);
    const slotList = Array.isArray(rawSlots) ? rawSlots : [];
    const salesList = Array.isArray(rawSales) ? rawSales : (rawSales?.sales || []);

    const farmerMap = new Map(farmerList.map((f) => [f.id, f]));
    const warehouseMap = new Map(warehouseList.map((w) => [w.id, w]));
    const slotMap = new Map(slotList.map((s) => [s.id, s]));
    const saleMap = new Map(salesList.map((gs) => [gs.id, gs]));

    return {
      items: bookingsRes.data.map((b) => {
        const farmer = farmerMap.get(b.farmer_id);
        const warehouse = warehouseMap.get(b.warehouse_id);
        const slot = b.warehouse_slot_id ? slotMap.get(b.warehouse_slot_id) : null;
        const grainSale = b.grain_sale_id ? saleMap.get(b.grain_sale_id) : null;
        return {
          ...b,
          farmer_name: farmer?.name || b.farmer_name || 'Farmer',
          phone: farmer?.phone || b.phone || '',
          farmer_phone: farmer?.phone || b.phone || '',
          farmer_email: farmer?.email || '',
          farmer_address: farmer?.farmer_profile?.address || farmer?.address || '',
          warehouse_name: warehouse?.name || b.warehouse_name || 'Warehouse',
          warehouse_address: warehouse?.address || '',
          delivery_address: warehouse?.address || farmer?.farmer_profile?.address || farmer?.address || '',
          start_time: slot?.start_time || b.start_time || '',
          end_time: slot?.end_time || b.end_time || '',
          quantity_kg: parseFloat(b.quantity_kg || 0),
          grain_sale: grainSale || null,
        };
      }),
      pagination: bookingsRes.pagination,
    };
  },

  async updateBookingStatus(slotId, status, notesOrWarehouse, adminName, adminId) {
    let mappedStatus = status;
    if (status === 'approved') mappedStatus = 'confirmed';
    if (status === 'rejected') mappedStatus = 'cancelled';
    
    const notes = typeof notesOrWarehouse === 'string' ? notesOrWarehouse : null;
    return await apiClient.patch(API_ENDPOINTS.BOOKINGS.STATUS(slotId), {
      status: mappedStatus,
      notes: notes || null
    });
  },

  async inspectCrop(slotId, goodQty, badQty, rejectionReason, notes, inspectorId, inspectorName) {
    return await apiClient.post(API_ENDPOINTS.BOOKINGS.INSPECT(slotId), {
      good_quantity_kg: parseFloat(goodQty) || 0,
      bad_quantity_kg: parseFloat(badQty) || 0,
      rejection_reason: rejectionReason || null,
      notes: notes || null
    });
  },

  async editYield(slotId, goodQty, badQty, adminName, adminId) {
    return await apiClient.patch(API_ENDPOINTS.GRAIN_SALES.YIELD(slotId), {
      good_material_kg: parseFloat(goodQty) || 0,
      wastage_kg: parseFloat(badQty) || 0
    });
  },

  // ─── GRAIN SALES & PROCUREMENT ────────────────────────────────
  async getGrainSales() {
    const [salesRes, farmersRes, bookingsRes] = await Promise.all([
      apiClient.get(API_ENDPOINTS.GRAIN_SALES.LIST_CREATE, { page_size: 100 }),
      apiClient.get(API_ENDPOINTS.FARMERS.LIST_CREATE, { page_size: 100 }).catch(() => []),
      apiClient.get(API_ENDPOINTS.BOOKINGS.LIST_CREATE, { page_size: 100 }).catch(() => [])
    ]);

    const rawSales = Array.isArray(salesRes) ? salesRes : (salesRes?.data || []);
    const rawFarmers = Array.isArray(farmersRes) ? farmersRes : (farmersRes?.data || farmersRes?.farmers || []);
    const rawBookings = Array.isArray(bookingsRes) ? bookingsRes : (bookingsRes?.data || []);
    const farmerList = Array.isArray(rawFarmers) ? rawFarmers : (rawFarmers?.farmers || []);
    const bookingList = Array.isArray(rawBookings) ? rawBookings : (rawBookings?.slots || []);
    const farmerMap = new Map(farmerList.map((f) => [f.id, f]));
    const bookingBySaleId = new Map(
      bookingList.filter((b) => b.grain_sale_id).map((b) => [b.grain_sale_id, b])
    );

    const sales = rawSales.map((s) => {
      const farmer = farmerMap.get(s.farmer_id);
      const linkedBooking = bookingBySaleId.get(s.id);
      return {
        ...s,
        booking_slot_id: s.booking_slot_id || linkedBooking?.id || null,
        farmer_name: farmer?.name || s.farmer_name || 'Farmer',
        farmer_phone: farmer?.phone || s.farmer_phone || '',
        farmer_email: farmer?.email || '',
        farmer_address: farmer?.farmer_profile?.address || farmer?.address || '',
        raw_material_kg: parseFloat(s.raw_material_kg || 0),
        good_material_kg: parseFloat(s.good_material_kg || 0),
        wastage_kg: parseFloat(s.wastage_kg || 0),
        price_per_kg: s.price_per_kg ? parseFloat(s.price_per_kg) : null,
        offered_price_per_kg: s.offered_price_per_kg ? parseFloat(s.offered_price_per_kg) : null,
        total_amount: parseFloat(s.total_amount || 0)
      };
    });

    return { sales };
  },

  async getGrainSalesPaginated(params = {}) {
    const [salesRes, farmersRes, bookingsRes] = await Promise.all([
      apiClient.getPaginated(API_ENDPOINTS.GRAIN_SALES.LIST_CREATE, {
        page: params.page || 1,
        page_size: params.page_size || 20,
        status: params.status && params.status !== 'all' ? params.status : undefined,
        search: params.search || undefined,
        sort: params.sort || undefined,
        order: params.order || undefined,
      }),
      apiClient.get(API_ENDPOINTS.FARMERS.LIST_CREATE, { page_size: 100 }).catch(() => []),
      apiClient.get(API_ENDPOINTS.BOOKINGS.LIST_CREATE, { page_size: 100 }).catch(() => [])
    ]);

    const rawFarmers = Array.isArray(farmersRes) ? farmersRes : (farmersRes?.data || farmersRes?.farmers || []);
    const rawBookings = Array.isArray(bookingsRes) ? bookingsRes : (bookingsRes?.data || []);
    const farmerList = Array.isArray(rawFarmers) ? rawFarmers : (rawFarmers?.farmers || []);
    const bookingList = Array.isArray(rawBookings) ? rawBookings : (rawBookings?.slots || []);
    const farmerMap = new Map(farmerList.map((f) => [f.id, f]));
    const bookingBySaleId = new Map(
      bookingList.filter((b) => b.grain_sale_id).map((b) => [b.grain_sale_id, b])
    );

    return {
      items: salesRes.data.map((s) => {
        const farmer = farmerMap.get(s.farmer_id);
        const linkedBooking = bookingBySaleId.get(s.id);
        return {
          ...s,
          booking_slot_id: s.booking_slot_id || linkedBooking?.id || null,
          farmer_name: farmer?.name || s.farmer_name || 'Farmer',
          farmer_phone: farmer?.phone || s.farmer_phone || '',
          farmer_email: farmer?.email || '',
          farmer_address: farmer?.farmer_profile?.address || farmer?.address || '',
          raw_material_kg: parseFloat(s.raw_material_kg || 0),
          good_material_kg: parseFloat(s.good_material_kg || 0),
          wastage_kg: parseFloat(s.wastage_kg || 0),
          price_per_kg: s.price_per_kg ? parseFloat(s.price_per_kg) : null,
          offered_price_per_kg: s.offered_price_per_kg ? parseFloat(s.offered_price_per_kg) : null,
          total_amount: parseFloat(s.total_amount || 0)
        };
      }),
      pagination: salesRes.pagination,
    };
  },

  async procureGrainBooking(procData, adminId, adminName) {
    if (procData.procurement_status === 'Rejected') {
      if (procData.slot_id) {
        await apiClient.patch(API_ENDPOINTS.BOOKINGS.STATUS(procData.slot_id), {
          status: 'cancelled',
          notes: procData.remarks || 'Booking rejected during grain intake inspection'
        });
      }
      return null;
    }

    const gradeMap = { Good: 'A', Average: 'B', Bad: 'C' };
    const grade = procData.grade || gradeMap[procData.quality] || 'A';
    const goodKg = parseFloat(procData.good_material_kg ?? procData.good_quantity_kg ?? procData.received_qty_kg ?? 0);
    const rawKg = parseFloat(procData.raw_material_kg ?? procData.quantity_kg ?? goodKg);
    const wastageKg = procData.wastage_kg !== undefined && procData.wastage_kg !== null
      ? parseFloat(procData.wastage_kg)
      : Math.max(0, Number((rawKg - goodKg).toFixed(2)));
    const normalizedRawKg = Number((goodKg + wastageKg).toFixed(2));

    const sale = await apiClient.post(API_ENDPOINTS.GRAIN_SALES.PROCURE, {
      farmer_id: procData.farmer_id,
      ...(procData.warehouse_id ? { warehouse_id: procData.warehouse_id } : {}),
      grain_type: procData.grain_type,
      grade,
      raw_material_kg: normalizedRawKg,
      good_material_kg: goodKg,
      wastage_kg: wastageKg
    });

    if (procData.slot_id) {
      await apiClient.patch(API_ENDPOINTS.BOOKINGS.STATUS(procData.slot_id), {
        status: 'completed',
        notes: procData.remarks || `Procured (${procData.quality || 'Good'}, grade ${grade})`
      });
    }

    return sale;
  },

  async procureCrop(procData, adminId) {
    return await this.procureGrainBooking(procData, adminId);
  },

  async reviewGrainSale(saleId, statusOrData, finalAmount, adminId) {
    if (typeof statusOrData === 'object' && statusOrData !== null) {
      return await apiClient.patch(API_ENDPOINTS.GRAIN_SALES.REVIEW(saleId), statusOrData);
    }
    const isApprove = statusOrData === 'approved' || statusOrData === true;
    return await apiClient.patch(API_ENDPOINTS.GRAIN_SALES.REVIEW(saleId), {
      booking_slot_id: null,
      good_quantity_kg: parseFloat(finalAmount) || 0,
      bad_quantity_kg: 0,
      approve: isApprove
    });
  },

  async payGrainSale(saleId, description, adminId) {
    return await apiClient.patch(API_ENDPOINTS.GRAIN_SALES.PAY(saleId), {
      payment_reference: description || null
    });
  }
};

export default managerService;

