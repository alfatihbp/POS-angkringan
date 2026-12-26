import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminDashboardResponse, DashboardRangePreset } from '../../../core/models/pos.models';
import { PosApiService } from '../../../core/services/pos-api.service';
import { formatDateShort, formatRupiah } from '../../../core/utils/format.util';

@Component({
  selector: 'app-admin-dashboard',
  imports: [FormsModule],
  template: `
    <div class="px-4 lg:px-6 pt-5 pb-8 space-y-5">
      <!-- Page Header -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">Dashboard Pemilik</h1>
          <p class="text-sm text-slate-500 mt-0.5">
            Pantau pengunjung, uang masuk riil, dan catatan kasbon
          </p>
        </div>

        @if (dashboard()) {
          <span class="inline-flex items-center self-start px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-600">
            Periode: {{ periodLabel() }}
          </span>
        }
      </div>

      <!-- Period Filters -->
      <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
        <div class="flex flex-wrap items-center gap-2">
          @for (preset of presets; track preset.value) {
            <button
              type="button"
              (click)="selectPreset(preset.value)"
              class="px-4 h-10 rounded-xl text-sm font-bold transition-colors cursor-pointer"
              [class.bg-blue-600]="activeMode() === preset.value"
              [class.text-white]="activeMode() === preset.value"
              [class.bg-slate-100]="activeMode() !== preset.value"
              [class.text-slate-700]="activeMode() !== preset.value"
              [class.hover:bg-slate-200]="activeMode() !== preset.value"
            >
              {{ preset.label }}
            </button>
          }

          <button
            type="button"
            (click)="toggleCustomPicker()"
            class="px-4 h-10 rounded-xl text-sm font-bold transition-colors cursor-pointer"
            [class.bg-blue-600]="activeMode() === 'custom' || showCustomPicker()"
            [class.text-white]="activeMode() === 'custom' || showCustomPicker()"
            [class.bg-slate-100]="activeMode() !== 'custom' && !showCustomPicker()"
            [class.text-slate-700]="activeMode() !== 'custom' && !showCustomPicker()"
            [class.hover:bg-slate-200]="activeMode() !== 'custom' && !showCustomPicker()"
          >
            Pilih Tanggal
          </button>
        </div>

        @if (showCustomPicker()) {
          <div class="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-end gap-3">
            <div class="flex-1">
              <label for="startDate" class="block text-xs font-semibold text-slate-600 mb-1">
                Dari Tanggal
              </label>
              <input
                id="startDate"
                type="date"
                [(ngModel)]="startDate"
                class="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div class="flex-1">
              <label for="endDate" class="block text-xs font-semibold text-slate-600 mb-1">
                Sampai Tanggal
              </label>
              <input
                id="endDate"
                type="date"
                [(ngModel)]="endDate"
                class="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <button
              type="button"
              (click)="applyCustomDates()"
              class="h-11 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shrink-0 cursor-pointer"
            >
              Terapkan
            </button>
          </div>
        }
      </div>

      @if (errorMessage()) {
        <div class="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-medium text-red-700">
          {{ errorMessage() }}
        </div>
      }

      <!-- 4 Main KPI Cards -->
      @if (loading()) {
        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          @for (n of [1, 2, 3, 4]; track n) {
            <div class="h-36 rounded-2xl bg-slate-200/70 animate-pulse"></div>
          }
        </div>
      } @else if (dashboard(); as kpi) {
        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <!-- KPI 1: Jumlah Pengunjung -->
          <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between">
            <div class="flex items-center justify-between gap-2">
              <span class="text-sm font-bold text-slate-600">Jumlah Pengunjung</span>
              <span class="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 0 1 8.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0 1 11.964-3.07M12 6.375a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0Zm8.25 2.25a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z"
                  />
                </svg>
              </span>
            </div>
            <div class="mt-4">
              <p class="text-3xl font-extrabold text-slate-900 tabular-nums">
                {{ kpi.total_visitors }} <span class="text-base font-bold text-slate-500">orang</span>
              </p>
              <p class="text-xs text-slate-400 mt-1.5">Total tamu pada periode terpilih</p>
            </div>
          </div>

          <!-- KPI 2: Uang Masuk Riil -->
          <div class="bg-white rounded-2xl border border-emerald-200 p-5 shadow-xs flex flex-col justify-between">
            <div class="flex items-center justify-between gap-2">
              <span class="text-sm font-bold text-emerald-800">Uang Masuk Riil</span>
              <span class="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M2.25 18.75a60.07 60.07 0 0 1 15.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 0 1 3 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 0 0-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 0 1-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 0 0 3 15h-.75M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm3 0h.008v.008H18V10.5Zm-12 0h.008v.008H6V10.5Z"
                  />
                </svg>
              </span>
            </div>
            <div class="mt-4">
              <p class="text-3xl font-extrabold text-emerald-700 tabular-nums">
                {{ formatRupiah(kpi.real_income) }}
              </p>
              <p class="text-xs font-semibold text-slate-600 mt-2 tabular-nums">
                Tunai: {{ formatRupiah(kpi.cash_total) }} | QRIS: {{ formatRupiah(kpi.qris_total) }}
              </p>
            </div>
          </div>

          <!-- KPI 3: Kasbon Baru -->
          <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between">
            <div class="flex items-center justify-between gap-2">
              <span class="text-sm font-bold text-slate-600">Kasbon Baru</span>
              <span class="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25"
                  />
                </svg>
              </span>
            </div>
            <div class="mt-4">
              <p class="text-3xl font-extrabold text-slate-900 tabular-nums">
                {{ formatRupiah(kpi.new_kasbon) }}
              </p>
              <p class="text-xs text-slate-400 mt-1.5">Utang baru pada periode terpilih</p>
            </div>
          </div>

          <!-- KPI 4: Total Piutang Aktif -->
          <div class="bg-white rounded-2xl border border-orange-200 p-5 shadow-xs flex flex-col justify-between">
            <div class="flex items-center justify-between gap-2">
              <span class="text-sm font-bold text-orange-800">Total Piutang Aktif</span>
              <span class="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z"
                  />
                </svg>
              </span>
            </div>
            <div class="mt-4">
              <p class="text-3xl font-extrabold text-orange-600 tabular-nums">
                {{ formatRupiah(kpi.active_receivables) }}
              </p>
              <p class="text-xs text-orange-700/80 mt-1.5">Akumulasi seluruh utang belum lunas</p>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class AdminDashboardComponent implements OnInit {
  private readonly api = inject(PosApiService);

  readonly presets: { value: DashboardRangePreset; label: string }[] = [
    { value: 'today', label: 'Hari Ini' },
    { value: '7days', label: '7 Hari' },
    { value: 'month', label: 'Bulan Ini' },
  ];

  readonly activeMode = signal<DashboardRangePreset | 'custom'>('today');
  readonly showCustomPicker = signal(false);
  startDate = this.todayIso();
  endDate = this.todayIso();

  readonly dashboard = signal<AdminDashboardResponse | null>(null);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  readonly periodLabel = computed(() => {
    const d = this.dashboard();
    if (!d) return '';
    if (d.start_date === d.end_date) {
      return formatDateShort(d.start_date);
    }
    return `${formatDateShort(d.start_date)} - ${formatDateShort(d.end_date)}`;
  });

  ngOnInit(): void {
    this.loadPreset('today');
  }

  selectPreset(range: DashboardRangePreset): void {
    this.showCustomPicker.set(false);
    this.activeMode.set(range);
    this.loadPreset(range);
  }

  toggleCustomPicker(): void {
    this.showCustomPicker.update((v) => !v);
  }

  applyCustomDates(): void {
    if (!this.startDate || !this.endDate) {
      this.errorMessage.set('Pilih tanggal awal dan tanggal akhir terlebih dahulu.');
      return;
    }
    if (this.endDate < this.startDate) {
      this.errorMessage.set('Tanggal akhir tidak boleh lebih awal dari tanggal mulai.');
      return;
    }

    this.activeMode.set('custom');
    this.loading.set(true);
    this.errorMessage.set(null);

    this.api.getAdminDashboard({ start_date: this.startDate, end_date: this.endDate }).subscribe({
      next: (res) => {
        this.dashboard.set(res);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(this.extractError(err));
      },
    });
  }

  private loadPreset(range: DashboardRangePreset): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.api.getAdminDashboard({ range }).subscribe({
      next: (res) => {
        this.dashboard.set(res);
        this.startDate = res.start_date;
        this.endDate = res.end_date;
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(this.extractError(err));
      },
    });
  }

  private extractError(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      return err.error?.message || 'Gagal memuat data dashboard.';
    }
    return 'Gagal memuat data dashboard.';
  }

  private todayIso(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  protected readonly formatRupiah = formatRupiah;
}
