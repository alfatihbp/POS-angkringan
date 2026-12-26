import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminDashboardResponse, DashboardRangePreset } from '../../../core/models/pos.models';
import { PosApiService } from '../../../core/services/pos-api.service';
import { formatDateShort, formatRupiah } from '../../../core/utils/format.util';

@Component({
  selector: 'app-admin-dashboard',
  imports: [FormsModule],
  templateUrl: './admin-dashboard.component.html',
  styleUrl: './admin-dashboard.component.scss',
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
