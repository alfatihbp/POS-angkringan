import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  AdminKasbonPaymentLog,
  KasbonCustomerDetail,
  KasbonCustomerSummary,
  Transaction,
  TransactionStatus,
} from '../../../core/models/pos.models';
import { PosApiService } from '../../../core/services/pos-api.service';
import {
  formatDateShort,
  formatDateTime,
  formatRupiah,
  formatShortTime,
  paymentMethodLabel,
} from '../../../core/utils/format.util';

type HistoryTab = 'transaksi' | 'kasbon';
type StatusFilter = 'all' | TransactionStatus;

@Component({
  selector: 'app-admin-riwayat',
  imports: [FormsModule],
  template: `
    <div class="px-4 lg:px-6 pt-5 pb-8 space-y-5">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">Riwayat</h1>
        <p class="text-sm text-slate-500 mt-0.5">Catatan transaksi pelanggan serta daftar kasbon &amp; cicilan</p>
      </div>

      <!-- 2 Main Tabs -->
      <div class="grid grid-cols-2 gap-2 bg-slate-200/70 p-1 rounded-2xl max-w-md">
        <button
          type="button"
          (click)="activeTab.set('transaksi')"
          class="h-11 rounded-xl text-sm font-bold transition-all cursor-pointer"
          [class.bg-white]="activeTab() === 'transaksi'"
          [class.text-slate-900]="activeTab() === 'transaksi'"
          [class.shadow-xs]="activeTab() === 'transaksi'"
          [class.text-slate-600]="activeTab() !== 'transaksi'"
        >
          Transaksi
        </button>

        <button
          type="button"
          (click)="activeTab.set('kasbon')"
          class="h-11 rounded-xl text-sm font-bold transition-all cursor-pointer"
          [class.bg-white]="activeTab() === 'kasbon'"
          [class.text-slate-900]="activeTab() === 'kasbon'"
          [class.shadow-xs]="activeTab() === 'kasbon'"
          [class.text-slate-600]="activeTab() !== 'kasbon'"
        >
          Kasbon &amp; Cicilan
        </button>
      </div>

      @if (loading()) {
        <div class="space-y-3">
          @for (n of [1, 2, 3, 4]; track n) {
            <div class="h-20 rounded-2xl bg-slate-200/70 animate-pulse"></div>
          }
        </div>
      } @else if (activeTab() === 'transaksi') {
        <!-- TAB 1: TRANSAKSI -->
        <div class="space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center gap-3">
            <input
              type="search"
              [ngModel]="searchTerm()"
              (ngModelChange)="searchTerm.set($event)"
              placeholder="Cari nama pelanggan..."
              class="flex-1 h-11 px-4 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />

            <div class="flex gap-1.5 overflow-x-auto no-scrollbar">
              @for (f of statusFilters; track f.value) {
                <button
                  type="button"
                  (click)="statusFilter.set(f.value)"
                  class="px-3.5 h-10 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer"
                  [class.bg-blue-600]="statusFilter() === f.value"
                  [class.text-white]="statusFilter() === f.value"
                  [class.bg-white]="statusFilter() !== f.value"
                  [class.text-slate-700]="statusFilter() !== f.value"
                  [class.border]="statusFilter() !== f.value"
                  [class.border-slate-200]="statusFilter() !== f.value"
                >
                  {{ f.label }}
                </button>
              }
            </div>
          </div>

          @if (filteredTransactions().length === 0) {
            <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
              Belum ada riwayat transaksi yang sesuai.
            </div>
          } @else {
            <div class="space-y-2.5">
              @for (tx of filteredTransactions(); track tx.id) {
                <button
                  type="button"
                  (click)="selectedTransaction.set(tx)"
                  class="w-full text-left bg-white rounded-2xl border border-slate-200 hover:border-blue-300 p-4 shadow-xs transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
                >
                  <div class="min-w-0">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="text-xs font-bold text-slate-500 tabular-nums">
                        {{ formatShortTime(tx.created_at) }} · {{ formatDateShort(tx.created_at) }}
                      </span>
                      <span
                        class="px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                        [class.bg-emerald-100]="tx.status === 'paid'"
                        [class.text-emerald-800]="tx.status === 'paid'"
                        [class.bg-orange-100]="tx.status === 'kasbon'"
                        [class.text-orange-800]="tx.status === 'kasbon'"
                        [class.bg-blue-100]="tx.status === 'open'"
                        [class.text-blue-800]="tx.status === 'open'"
                      >
                        {{ statusLabel(tx) }}
                      </span>
                    </div>

                    <p class="text-base font-bold text-slate-900 mt-1 truncate">
                      {{ tx.customer_name }}
                      <span class="text-xs font-semibold text-slate-500">
                        ({{ tx.guest_count }} orang)
                      </span>
                    </p>
                  </div>

                  <div class="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <div class="sm:text-right">
                      <p class="text-base font-extrabold text-slate-900 tabular-nums">
                        {{ formatRupiah(tx.total_amount) }}
                      </p>
                      <p class="text-[11px] text-slate-400">
                        {{ tx.items.length }} macam menu · Lihat rincian
                      </p>
                    </div>
                    <span class="text-slate-400 font-bold">&rsaquo;</span>
                  </div>
                </button>
              }
            </div>
          }
        </div>
      } @else {
        <!-- TAB 2: KASBON & CICILAN -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <!-- Daftar Pelanggan Berutang -->
          <section class="space-y-3">
            <div class="flex items-center justify-between">
              <h2 class="text-base font-bold text-slate-900">Pelanggan Berutang</h2>
              <span class="px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-800 text-xs font-bold">
                {{ kasbonCustomers().length }} orang
              </span>
            </div>

            @if (kasbonCustomers().length === 0) {
              <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
                Tidak ada pelanggan dengan sisa utang aktif.
              </div>
            } @else {
              <div class="space-y-2.5">
                @for (cust of kasbonCustomers(); track cust.id) {
                  <button
                    type="button"
                    (click)="openKasbonDetail(cust.id)"
                    class="w-full text-left bg-white rounded-2xl border border-slate-200 hover:border-orange-300 p-4 shadow-xs flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div class="min-w-0">
                      <p class="text-base font-bold text-slate-900 truncate">{{ cust.name }}</p>
                      <p class="text-xs text-slate-500 truncate mt-0.5">
                        {{ cust.kasbon_transactions_count }} nota
                        @if (cust.note) {
                          · {{ cust.note }}
                        }
                      </p>
                    </div>
                    <div class="text-right shrink-0">
                      <p class="text-[11px] text-slate-400">Sisa Utang</p>
                      <p class="text-base font-extrabold text-orange-600 tabular-nums">
                        {{ formatRupiah(cust.remaining_debt) }}
                      </p>
                    </div>
                  </button>
                }
              </div>
            }
          </section>

          <!-- Log Cicilan Masuk -->
          <section class="space-y-3">
            <div class="flex items-center justify-between">
              <h2 class="text-base font-bold text-slate-900">Log Cicilan Masuk</h2>
              <span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                {{ kasbonPayments().length }} catatan
              </span>
            </div>

            @if (kasbonPayments().length === 0) {
              <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
                Belum ada pembayaran cicilan kasbon yang tercatat.
              </div>
            } @else {
              <div class="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 shadow-xs">
                @for (log of kasbonPayments(); track log.id) {
                  <div class="p-4 flex items-center justify-between gap-3">
                    <div class="min-w-0">
                      <p class="text-sm font-bold text-slate-900 truncate">
                        {{ log.customer?.name || 'Pelanggan #' + log.customer_id }}
                      </p>
                      <div class="flex items-center gap-2 mt-0.5">
                        <span class="text-xs text-slate-400">{{ formatDateTime(log.paid_at) }}</span>
                        <span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold">
                          {{ paymentMethodLabel(log.payment_method) }}
                        </span>
                      </div>
                    </div>
                    <p class="text-base font-extrabold text-emerald-700 tabular-nums shrink-0">
                      + {{ formatRupiah(log.amount) }}
                    </p>
                  </div>
                }
              </div>
            }
          </section>
        </div>
      }
    </div>

    <!-- MODAL RINCIAN TRANSAKSI -->
    @if (selectedTransaction(); as tx) {
      <div class="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
        <div class="w-full max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-5 space-y-4 shadow-xl max-h-[90dvh] overflow-y-auto">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="text-xs font-semibold text-slate-400">{{ formatDateTime(tx.created_at) }}</p>
              <h2 class="text-lg font-bold text-slate-900 truncate">{{ tx.customer_name }}</h2>
              <p class="text-xs text-slate-500">
                {{ tx.guest_count }} orang · {{ statusLabel(tx) }}
                @if (tx.customer?.name) {
                  · Pelanggan: {{ tx.customer!.name }}
                }
              </p>
            </div>
            <button
              type="button"
              (click)="selectedTransaction.set(null)"
              class="px-2.5 py-1 rounded-lg text-sm font-semibold text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              Tutup
            </button>
          </div>

          <div class="rounded-2xl border border-slate-200 divide-y divide-slate-100">
            @for (item of tx.items; track item.id) {
              <div class="px-4 py-3 flex items-center justify-between gap-3 text-sm">
                <div class="min-w-0">
                  <p class="font-bold text-slate-900 truncate">{{ item.product_name_snapshot }}</p>
                  <p class="text-xs text-slate-500 tabular-nums">
                    {{ item.qty }} &times; {{ formatRupiah(item.price_snapshot) }}
                  </p>
                </div>
                <p class="font-bold text-slate-900 tabular-nums shrink-0">
                  {{ formatRupiah(item.subtotal) }}
                </p>
              </div>
            }
          </div>

          <div class="rounded-xl bg-slate-50 px-4 py-3 flex items-center justify-between">
            <span class="text-sm font-bold text-slate-700">Total Nota</span>
            <span class="text-xl font-extrabold text-slate-900 tabular-nums">
              {{ formatRupiah(tx.total_amount) }}
            </span>
          </div>
        </div>
      </div>
    }

    <!-- MODAL DETAIL PELANGGAN KASBON -->
    @if (selectedKasbonDetail(); as detail) {
      <div class="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
        <div class="w-full max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-5 space-y-4 shadow-xl max-h-[90dvh] overflow-y-auto">
          <div class="flex items-start justify-between gap-3">
            <div>
              <h2 class="text-lg font-bold text-slate-900">{{ detail.customer.name }}</h2>
              @if (detail.customer.note) {
                <p class="text-xs text-slate-500">{{ detail.customer.note }}</p>
              }
            </div>
            <button
              type="button"
              (click)="selectedKasbonDetail.set(null)"
              class="px-2.5 py-1 rounded-lg text-sm font-semibold text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              Tutup
            </button>
          </div>

          <div class="grid grid-cols-3 gap-2 text-center">
            <div class="rounded-xl bg-slate-50 p-2.5">
              <p class="text-[11px] text-slate-500">Total Utang</p>
              <p class="text-xs font-bold text-slate-800 tabular-nums mt-0.5">
                {{ formatRupiah(detail.total_kasbon) }}
              </p>
            </div>
            <div class="rounded-xl bg-emerald-50 p-2.5">
              <p class="text-[11px] text-emerald-700">Dibayar</p>
              <p class="text-xs font-bold text-emerald-800 tabular-nums mt-0.5">
                {{ formatRupiah(detail.total_paid) }}
              </p>
            </div>
            <div class="rounded-xl bg-orange-50 p-2.5">
              <p class="text-[11px] text-orange-700">Sisa</p>
              <p class="text-xs font-extrabold text-orange-700 tabular-nums mt-0.5">
                {{ formatRupiah(detail.remaining_debt) }}
              </p>
            </div>
          </div>

          <div class="space-y-2">
            <p class="text-xs font-bold text-slate-600 uppercase">Nota Kasbon</p>
            @for (tx of detail.transactions; track tx.id) {
              <div class="rounded-xl border border-slate-200 p-3 space-y-1.5">
                <div class="flex items-center justify-between text-xs">
                  <span class="font-bold text-slate-800">{{ formatDateTime(tx.created_at) }}</span>
                  <span class="font-extrabold text-orange-600 tabular-nums">{{ formatRupiah(tx.total_amount) }}</span>
                </div>
                @for (item of tx.items; track item.id) {
                  <div class="flex justify-between text-xs text-slate-500">
                    <span>{{ item.product_name_snapshot }} &times;{{ item.qty }}</span>
                    <span class="tabular-nums">{{ formatRupiah(item.subtotal) }}</span>
                  </div>
                }
              </div>
            }
          </div>
        </div>
      </div>
    }
  `,
})
export class AdminRiwayatComponent implements OnInit {
  private readonly api = inject(PosApiService);

  readonly activeTab = signal<HistoryTab>('transaksi');
  readonly statusFilter = signal<StatusFilter>('all');
  readonly searchTerm = signal('');

  readonly transactions = signal<Transaction[]>([]);
  readonly kasbonPayments = signal<AdminKasbonPaymentLog[]>([]);
  readonly kasbonCustomers = signal<KasbonCustomerSummary[]>([]);
  readonly loading = signal(true);

  readonly selectedTransaction = signal<Transaction | null>(null);
  readonly selectedKasbonDetail = signal<KasbonCustomerDetail | null>(null);

  readonly statusFilters: { value: StatusFilter; label: string }[] = [
    { value: 'all', label: 'Semua' },
    { value: 'paid', label: 'Lunas' },
    { value: 'kasbon', label: 'Kasbon' },
    { value: 'open', label: 'Sedang Makan' },
  ];

  readonly filteredTransactions = computed(() => {
    const status = this.statusFilter();
    const search = this.searchTerm().trim().toLowerCase();

    return this.transactions().filter((tx) => {
      if (status !== 'all' && tx.status !== status) {
        return false;
      }
      if (search) {
        const matchesCustomerName = tx.customer_name.toLowerCase().includes(search);
        const matchesLinkedCustomer = tx.customer?.name?.toLowerCase().includes(search) ?? false;
        if (!matchesCustomerName && !matchesLinkedCustomer) {
          return false;
        }
      }
      return true;
    });
  });

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loading.set(true);

    let historyDone = false;
    let kasbonDone = false;
    const finishIfReady = () => {
      if (historyDone && kasbonDone) {
        this.loading.set(false);
      }
    };

    this.api.getAdminHistory().subscribe({
      next: (res) => {
        this.transactions.set(res.transactions);
        this.kasbonPayments.set(res.kasbon_payments);
        historyDone = true;
        finishIfReady();
      },
      error: () => {
        historyDone = true;
        finishIfReady();
      },
    });

    this.api.getKasbonCustomers().subscribe({
      next: (list) => {
        this.kasbonCustomers.set(list);
        kasbonDone = true;
        finishIfReady();
      },
      error: () => {
        kasbonDone = true;
        finishIfReady();
      },
    });
  }

  openKasbonDetail(customerId: number): void {
    this.api.getKasbonCustomerDetail(customerId).subscribe({
      next: (detail) => {
        this.selectedKasbonDetail.set(detail);
      },
    });
  }

  statusLabel(tx: Transaction): string {
    if (tx.status === 'paid') {
      const method = paymentMethodLabel(tx.payment_method);
      return method !== '-' ? `Lunas · ${method}` : 'Lunas';
    }
    if (tx.status === 'kasbon') {
      return 'Kasbon';
    }
    return 'Sedang Makan';
  }

  protected readonly formatRupiah = formatRupiah;
  protected readonly formatShortTime = formatShortTime;
  protected readonly formatDateShort = formatDateShort;
  protected readonly formatDateTime = formatDateTime;
  protected readonly paymentMethodLabel = paymentMethodLabel;
}
