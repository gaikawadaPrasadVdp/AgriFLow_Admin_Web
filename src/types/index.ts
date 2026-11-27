export type UserRole = 'manager' | 'admin' | 'super_admin' | 'farmer';

export interface User {
  id?: number | string | null;
  uuid?: string;
  name: string;
  email?: string;
  phone?: string;
  role: UserRole;
  status?: string;
  first_login?: boolean;
}

export interface UserProfile {
  id: string;
  app_user_id?: number | null;
  name: string;
  email?: string;
  phone?: string;
  role: UserRole;
  status?: string;
  first_login?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    page_size: number;
    total: number;
    total_pages: number;
    has_next?: boolean;
    has_prev?: boolean;
  };
}

export interface Farmer {
  id: number | string;
  uuid?: string;
  user_id?: string;
  name: string;
  phone: string;
  email?: string;
  status: 'active' | 'pending' | 'rejected' | 'suspended';
  address?: string;
  crop_address?: string;
  acres_of_land?: number;
  credit_limit?: number;
  used_credit?: number;
  kyc_status?: string;
  bank_name?: string;
  account_number?: string;
  ifsc_code?: string;
  created_at?: string;
  updated_at?: string;
}

export interface BankChangeRequest {
  id: string;
  farmer_id: string;
  farmer_name?: string;
  farmer_phone?: string;
  bank_name: string;
  account_number: string;
  ifsc_code: string;
  upi_id?: string;
  status: 'pending' | 'approved' | 'rejected';
  admin_notes?: string;
  requested_at: string;
  reviewed_at?: string;
}

export interface ManagerUser {
  id: string | number;
  user_id?: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  status: 'active' | 'inactive' | 'suspended';
  created_at?: string;
  updated_at?: string;
}

export interface Seed {
  id: number | string;
  name: string;
  variety?: string;
  category?: string;
  crop_type?: string;
  price_per_kg: number;
  stock_quantity_kg: number;
  stock_kg?: number;
  warehouse_id?: number | string;
  warehouse_name?: string;
  image_url?: string;
  description?: string;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface SeedPurchase {
  id: number | string;
  farmer_id: number | string;
  farmer_name?: string;
  farmer_phone?: string;
  seed_id: number | string;
  seed_name?: string;
  quantity_kg: number;
  price_per_kg: number;
  total_amount: number;
  payment_method?: string;
  payment_status: string;
  invoice_number?: string;
  created_at: string;
}

export interface Warehouse {
  id: number | string;
  name: string;
  location?: string;
  address?: string;
  total_capacity_kg?: number;
  capacity_quintals?: number;
  current_occupancy_kg?: number;
  current_occupancy_quintals?: number;
  manager_id?: number | string;
  manager_name?: string;
  contact_phone?: string;
  inventory?: Array<{
    id?: string | number;
    grain_type: string;
    quantity_kg: number;
  }>;
  created_at?: string;
}

export interface WarehouseSlot {
  id: string | number;
  warehouse_id: string | number;
  warehouse_name?: string;
  slot_date: string;
  start_time: string;
  end_time: string;
  total_capacity_kg: number;
  booked_capacity_kg?: number;
  status: 'active' | 'inactive' | 'full';
  created_at?: string;
}

export interface BookingSlot {
  id: number | string;
  farmer_id: number | string;
  farmer_name?: string;
  phone?: string;
  warehouse_id: number | string;
  warehouse_name?: string;
  warehouse_slot_id?: string | number;
  booking_date: string;
  time_slot?: string;
  grain_type: string;
  crop_type?: string;
  quantity_kg?: number;
  estimated_quantity_quintals?: number;
  status: 'pending' | 'approved' | 'rejected' | 'completed' | 'cancelled';
  delivery_address?: string;
  grain_sale_id?: string | null;
  notes?: string;
  good_quantity_kg?: number;
  bad_quantity_kg?: number;
  rejection_reason?: string;
  created_at?: string;
}

export interface GrainProcurement {
  id: number | string;
  booking_id?: number | string;
  farmer_id: number | string;
  farmer_name?: string;
  grain_type: string;
  grade: 'A' | 'B' | 'C' | string;
  raw_material_kg: number;
  good_material_kg: number;
  wastage_kg: number;
  price_per_kg: number;
  total_amount: number;
  procured_by?: number | string;
  created_at: string;
}

export interface GrainSale {
  id: string | number;
  farmer_id: string | number;
  farmer_name?: string;
  farmer_phone?: string;
  crop_id?: string | number;
  grain_type: string;
  grade?: string;
  estimated_quantity_kg: number;
  actual_quantity_kg?: number;
  good_quantity_kg?: number;
  bad_quantity_kg?: number;
  price_per_kg: number;
  total_amount?: number;
  status: 'pending' | 'inspected' | 'approved' | 'rejected' | 'paid';
  notes?: string;
  created_at: string;
  updated_at?: string;
}

export interface FarmVisit {
  id: number | string;
  farmer_id: number | string;
  farmer_name?: string;
  phone?: string;
  crop_id?: string | number;
  crop_type: string;
  visit_month?: number;
  scheduled_date: string;
  visited_date?: string;
  status: 'scheduled' | 'completed' | 'rescheduled' | 'cancelled';
  manager_id?: number | string;
  manager_name?: string;
  crop_stage?: string;
  crop_health?: string;
  observations?: string;
  recommendations?: string;
  photos?: string[];
  created_at?: string;
}

export interface MarketRate {
  id: number | string;
  crop_type: string;
  grade: 'A' | 'B' | 'C' | string;
  price_per_kg: number;
  effective_date?: string;
  updated_by?: number | string;
  updated_at?: string;
}

export interface CreditRecord {
  id: number | string;
  farmer_id: number | string;
  farmer_name?: string;
  amount: number;
  direction: 'credit' | 'debit';
  description?: string;
  status: string;
  created_at: string;
}

export interface EventLog {
  id: number | string;
  user_id?: string;
  action: string;
  entity_type?: string;
  entity_id?: string;
  details?: string;
  performed_by?: string;
  performed_by_role?: string;
  created_at: string;
}

export interface AdminDashboardStats {
  total_farmers: number;
  active_farmers: number;
  pending_farmer_approvals: number;
  total_managers: number;
  active_bookings: number;
  pending_grain_sales: number;
  total_seed_stock_kg: string | number;
  warehouse_inventory_kg: string | number;
  procurement_mtd_kg: string | number;
  revenue_mtd: string | number;
  procurement_cost_mtd?: string | number;
  profit_mtd: string | number;
  pending_payments: number;
  active_crops: number;
  visits_today: number;
}
