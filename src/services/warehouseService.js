import { apiClient } from '../lib/api/client';
import { API_ENDPOINTS } from '../lib/api/config';

export const warehouseService = {
  async getWarehouses() {
    const res = await apiClient.get(API_ENDPOINTS.WAREHOUSES.LIST_CREATE);
    const list = Array.isArray(res) ? res : res?.data || [];
    return list.map((w) => ({
      ...w,
      total_capacity_kg: parseFloat(w.total_capacity_kg || w.capacity || 0),
      current_load_kg: parseFloat(w.current_load_kg || 0),
      inventory: (Array.isArray(w.inventory) ? w.inventory : (Array.isArray(w.warehouse_inventory) ? w.warehouse_inventory : [])).map((inv) => ({
        ...inv,
        quantity_kg: parseFloat(inv.quantity_kg || 0)
      }))
    }));
  },

  async getWarehouseById(warehouseId) {
    const res = await apiClient.get(API_ENDPOINTS.WAREHOUSES.BY_ID(warehouseId));
    const w = res?.data || res || {};
    return {
      ...w,
      total_capacity_kg: parseFloat(w.total_capacity_kg || w.capacity || 0),
      current_load_kg: parseFloat(w.current_load_kg || 0),
      inventory: (Array.isArray(w.inventory) ? w.inventory : (Array.isArray(w.warehouse_inventory) ? w.warehouse_inventory : [])).map((inv) => ({
        ...inv,
        quantity_kg: parseFloat(inv.quantity_kg || 0),
      })),
    };
  },

  async createWarehouse(whData) {
    const { name, address, total_capacity_kg, capacity_quintals } = whData;
    const capacity = total_capacity_kg !== undefined ? total_capacity_kg : (capacity_quintals ? capacity_quintals * 100 : 0);
    return await apiClient.post(API_ENDPOINTS.WAREHOUSES.LIST_CREATE, {
      name,
      address,
      total_capacity_kg: parseFloat(capacity)
    });
  },

  async updateWarehouse(warehouseId, whData) {
    const payload = {};
    if (whData.name !== undefined) payload.name = whData.name;
    if (whData.address !== undefined) payload.address = whData.address;
    if (whData.total_capacity_kg !== undefined) payload.total_capacity_kg = parseFloat(whData.total_capacity_kg);
    if (whData.is_active !== undefined) payload.is_active = Boolean(whData.is_active);
    return await apiClient.patch(API_ENDPOINTS.WAREHOUSES.BY_ID(warehouseId), payload);
  },

  async deleteWarehouse(warehouseId, reason) {
    return await apiClient.delete(API_ENDPOINTS.WAREHOUSES.BY_ID(warehouseId), {
      body: JSON.stringify({ reason: String(reason || '').trim() })
    });
  },

  async addInventory(warehouseId, inventoryData) {
    const { grain_type, quantity_kg } = inventoryData;
    return await apiClient.post(API_ENDPOINTS.WAREHOUSES.INVENTORY(warehouseId), {
      grain_type,
      quantity_kg: parseFloat(quantity_kg)
    });
  },

  async getWarehouseInventory(warehouseId) {
    const res = await apiClient.get(API_ENDPOINTS.WAREHOUSES.INVENTORY(warehouseId));
    const list = Array.isArray(res) ? res : res?.data || [];
    return list.map((inv) => ({
      ...inv,
      quantity_kg: parseFloat(inv.quantity_kg || 0),
    }));
  },

  async getWarehouseSlots(warehouseId, date) {
    const res = await apiClient.get(API_ENDPOINTS.WAREHOUSE_SLOTS.LIST_CREATE, {
      warehouse_id: warehouseId || undefined,
      date: date || undefined
    });
    const list = Array.isArray(res) ? res : res?.data || [];
    return list.map((s) => ({
      ...s,
      capacity_kg: parseFloat(s.capacity_kg || s.total_capacity_kg || 0),
      booked_kg: parseFloat(s.booked_kg || s.booked_capacity_kg || 0),
      total_capacity_kg: parseFloat(s.capacity_kg || s.total_capacity_kg || 0),
      booked_capacity_kg: parseFloat(s.booked_kg || s.booked_capacity_kg || 0),
    }));
  },

  async getWarehouseSlotsList(warehouseId, date) {
    return await this.getWarehouseSlots(warehouseId, date);
  },

  async createSlot(slotData) {
    return await apiClient.post(API_ENDPOINTS.WAREHOUSE_SLOTS.LIST_CREATE, {
      warehouse_id: slotData.warehouse_id,
      slot_date: slotData.slot_date,
      start_time: slotData.start_time,
      end_time: slotData.end_time,
      capacity_kg: parseFloat(slotData.capacity_kg || slotData.total_capacity_kg || 0)
    });
  },

  async updateSlot(slotId, slotData) {
    return await apiClient.patch(API_ENDPOINTS.WAREHOUSE_SLOTS.BY_ID(slotId), {
      status: slotData.status || undefined,
      capacity_kg: (slotData.capacity_kg || slotData.total_capacity_kg) ? parseFloat(slotData.capacity_kg || slotData.total_capacity_kg) : undefined
    });
  },

  async deleteSlot(slotId) {
    return await apiClient.delete(API_ENDPOINTS.WAREHOUSE_SLOTS.BY_ID(slotId));
  }
};

export default warehouseService;
