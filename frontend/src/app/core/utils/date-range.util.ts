import { HttpParams } from '@angular/common/http';
import { DashboardRangePreset } from '../models/pos.models';

export interface DateRangeFilterOptions {
  range?: DashboardRangePreset;
  start_date?: string;
  end_date?: string;
}

export function buildDateRangeParams(options?: DateRangeFilterOptions): HttpParams {
  let params = new HttpParams();
  if (options?.start_date || options?.end_date) {
    if (options.start_date) params = params.set('start_date', options.start_date);
    if (options.end_date) params = params.set('end_date', options.end_date);
  } else if (options?.range) {
    params = params.set('range', options.range);
  }
  return params;
}

export function todayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
