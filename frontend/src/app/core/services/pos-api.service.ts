import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import {
  AdminDashboardResponse,
  AdminHistoryResponse,
  ApiItemResponse,
  ApiListResponse,
  Customer,
  DashboardRangePreset,
  KasbonCustomerDetail,
  KasbonCustomerSummary,
  KasbonPayResponse,
  PaymentMethod,
  Product,
  ProductCategory,
  Transaction,
  TransactionStatus,
} from '../models/pos.models';

export interface CreateProductPayload {
  name: string;
  category: ProductCategory;
  price: number;
  is_active?: boolean;
}

export interface UpdateProductPayload {
  name?: string;
  category?: ProductCategory;
  price?: number;
  is_active?: boolean;
}

export interface OrderItemInput {
  product_id: number;
  qty: number;
}

export interface CreateTransactionPayload {
  status?: TransactionStatus;
  customer_name?: string | null;
  guest_count?: number;
  payment_method?: PaymentMethod;
  customer_id?: number;
  new_customer_name?: string;
  note?: string | null;
  items: OrderItemInput[];
}

export interface KasbonAssignPayload {
  customer_id?: number;
  new_customer_name?: string;
  note?: string | null;
}

@Injectable({
  providedIn: 'root',
})
export class PosApiService {
  private readonly http = inject(HttpClient);

  // Products
  getProducts(options?: {
    all?: boolean;
    category?: ProductCategory | 'all';
    search?: string;
  }): Observable<Product[]> {
    let params = new HttpParams();
    if (options?.all) {
      params = params.set('all', 'true');
    }
    if (options?.category && options.category !== 'all') {
      params = params.set('category', options.category);
    }
    if (options?.search && options.search.trim()) {
      params = params.set('search', options.search.trim());
    }

    return this.http
      .get<ApiListResponse<Product>>(`${API_BASE_URL}/products`, { params })
      .pipe(map((res) => res.data));
  }

  createProduct(payload: CreateProductPayload): Observable<Product> {
    return this.http
      .post<ApiItemResponse<Product>>(`${API_BASE_URL}/products`, payload)
      .pipe(map((res) => res.data));
  }

  updateProduct(id: number, payload: UpdateProductPayload): Observable<Product> {
    return this.http
      .put<ApiItemResponse<Product>>(`${API_BASE_URL}/products/${id}`, payload)
      .pipe(map((res) => res.data));
  }

  // Transactions (Sedang Makan / Pesanan)
  getTransactions(status: TransactionStatus = 'open'): Observable<Transaction[]> {
    const params = new HttpParams().set('status', status);
    return this.http
      .get<ApiListResponse<Transaction>>(`${API_BASE_URL}/transactions`, { params })
      .pipe(map((res) => res.data));
  }

  createTransaction(payload: CreateTransactionPayload): Observable<Transaction> {
    return this.http
      .post<ApiItemResponse<Transaction>>(`${API_BASE_URL}/transactions`, payload)
      .pipe(map((res) => res.data));
  }

  updateTransactionItems(id: number, items: OrderItemInput[]): Observable<Transaction> {
    return this.http
      .post<ApiItemResponse<Transaction>>(`${API_BASE_URL}/transactions/${id}/items`, { items })
      .pipe(map((res) => res.data));
  }

  payTransaction(id: number, paymentMethod: PaymentMethod): Observable<Transaction> {
    return this.http
      .post<ApiItemResponse<Transaction>>(`${API_BASE_URL}/transactions/${id}/pay`, {
        payment_method: paymentMethod,
      })
      .pipe(map((res) => res.data));
  }

  assignTransactionToKasbon(id: number, payload: KasbonAssignPayload): Observable<Transaction> {
    return this.http
      .post<ApiItemResponse<Transaction>>(`${API_BASE_URL}/transactions/${id}/kasbon`, payload)
      .pipe(map((res) => res.data));
  }

  // Customers & Kasbon
  getAllCustomers(search?: string): Observable<Customer[]> {
    let params = new HttpParams();
    if (search && search.trim()) {
      params = params.set('search', search.trim());
    }
    return this.http
      .get<ApiListResponse<Customer>>(`${API_BASE_URL}/customers`, { params })
      .pipe(map((res) => res.data));
  }

  getKasbonCustomers(search?: string): Observable<KasbonCustomerSummary[]> {
    let params = new HttpParams();
    if (search && search.trim()) {
      params = params.set('search', search.trim());
    }
    return this.http
      .get<ApiListResponse<KasbonCustomerSummary>>(`${API_BASE_URL}/kasbon/customers`, { params })
      .pipe(map((res) => res.data));
  }

  getKasbonCustomerDetail(id: number): Observable<KasbonCustomerDetail> {
    return this.http.get<KasbonCustomerDetail>(`${API_BASE_URL}/kasbon/customers/${id}`);
  }

  payKasbonCustomer(
    id: number,
    amount: number,
    paymentMethod: PaymentMethod,
  ): Observable<KasbonPayResponse> {
    return this.http.post<KasbonPayResponse>(`${API_BASE_URL}/kasbon/customers/${id}/pay`, {
      amount,
      payment_method: paymentMethod,
    });
  }

  // Admin Dashboard & History
  getAdminDashboard(options?: {
    range?: DashboardRangePreset;
    start_date?: string;
    end_date?: string;
  }): Observable<AdminDashboardResponse> {
    let params = new HttpParams();
    if (options?.start_date || options?.end_date) {
      if (options.start_date) params = params.set('start_date', options.start_date);
      if (options.end_date) params = params.set('end_date', options.end_date);
    } else if (options?.range) {
      params = params.set('range', options.range);
    }

    return this.http.get<AdminDashboardResponse>(`${API_BASE_URL}/admin/dashboard`, { params });
  }

  getAdminHistory(options?: {
    status?: TransactionStatus;
    limit?: number;
  }): Observable<AdminHistoryResponse> {
    let params = new HttpParams();
    if (options?.status) {
      params = params.set('status', options.status);
    }
    if (options?.limit) {
      params = params.set('limit', String(options.limit));
    }

    return this.http.get<AdminHistoryResponse>(`${API_BASE_URL}/admin/history`, { params });
  }
}
