export type UserRole = 'admin' | 'kasir';

export type ProductCategory = 'makanan' | 'minuman' | 'snack';

export type TransactionStatus = 'open' | 'paid' | 'kasbon';

export type PaymentMethod = 'tunai' | 'qris';

export interface User {
  id: number;
  name: string;
  username: string;
  role: UserRole;
}

export interface LoginResponse {
  token: string;
  token_type: string;
  user: User;
}

export interface Product {
  id: number;
  name: string;
  category: ProductCategory;
  price: number;
  is_active: boolean;
  updated_by: number | null;
  updated_by_name: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface Customer {
  id: number;
  name: string;
  note: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface TransactionItem {
  id: number;
  transaction_id: number;
  product_id: number;
  product_name_snapshot: string;
  price_snapshot: number;
  qty: number;
  subtotal: number;
}

export interface Transaction {
  id: number;
  customer_id: number | null;
  customer_name: string;
  guest_count: number;
  status: TransactionStatus;
  payment_method: PaymentMethod | null;
  total_amount: number;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
  items: TransactionItem[];
  customer?: Customer | null;
}

export interface KasbonCustomerSummary {
  id: number;
  name: string;
  note: string | null;
  total_kasbon: number;
  total_paid: number;
  remaining_debt: number;
  kasbon_transactions_count: number;
}

export interface KasbonPayment {
  id: number;
  customer_id: number;
  amount: number;
  payment_method: PaymentMethod;
  paid_at: string;
  created_at?: string;
}

export interface KasbonCustomerDetail {
  customer: Customer;
  total_kasbon: number;
  total_paid: number;
  remaining_debt: number;
  transactions: Transaction[];
  payments: KasbonPayment[];
}

export interface KasbonPayResponse {
  message: string;
  data: KasbonPayment;
  total_kasbon: number;
  total_paid: number;
  remaining_debt: number;
}

export interface ApiListResponse<T> {
  data: T[];
}

export interface ApiItemResponse<T> {
  message?: string;
  data: T;
}

export type DashboardRangePreset = 'today' | '7days' | 'month';

export type ExpenseCategory = 'belanja' | 'operasional' | 'lainnya';

export interface Expense {
  id: number;
  description: string;
  amount: number;
  category: string | null;
  expense_date: string;
  created_by: number;
  created_by_name: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface ExpenseListResponse {
  range: DashboardRangePreset | 'custom';
  start_date: string;
  end_date: string;
  total_expenses: number;
  data: Expense[];
}

export interface DailyRecap {
  date: string;
  visitors: number;
  real_income: number;
  total_expenses: number;
  net_income: number;
}

export interface AdminDashboardResponse {
  range: DashboardRangePreset | 'custom';
  start_date: string;
  end_date: string;
  total_visitors: number;
  real_income: number;
  cash_total: number;
  qris_total: number;
  new_kasbon: number;
  active_receivables: number;
  total_expenses: number;
  net_income: number;
  daily_recap: DailyRecap[];
}

export interface AdminKasbonPaymentLog extends KasbonPayment {
  customer?: Customer | null;
}

export interface AdminHistoryResponse {
  transactions: Transaction[];
  kasbon_payments: AdminKasbonPaymentLog[];
}
