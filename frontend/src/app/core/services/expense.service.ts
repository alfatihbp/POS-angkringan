import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { ApiItemResponse, Expense, ExpenseListResponse } from '../models/pos.models';
import { DateRangeFilterOptions, buildDateRangeParams } from '../utils/date-range.util';

export interface CreateExpensePayload {
  description: string;
  amount: number;
  category?: string | null;
  expense_date?: string;
}

@Injectable({
  providedIn: 'root',
})
export class ExpenseService {
  private readonly http = inject(HttpClient);

  getExpenses(options?: DateRangeFilterOptions): Observable<ExpenseListResponse> {
    const params = buildDateRangeParams(options);
    return this.http.get<ExpenseListResponse>(`${API_BASE_URL}/expenses`, { params });
  }

  createExpense(payload: CreateExpensePayload): Observable<Expense> {
    return this.http
      .post<ApiItemResponse<Expense>>(`${API_BASE_URL}/expenses`, payload)
      .pipe(map((res) => res.data));
  }

  deleteExpense(id: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${API_BASE_URL}/expenses/${id}`);
  }
}
