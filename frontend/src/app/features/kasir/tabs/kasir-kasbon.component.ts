import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  KasbonCustomerDetail,
  KasbonCustomerSummary,
  PaymentMethod,
} from '../../../core/models/pos.models';
import { PosApiService } from '../../../core/services/pos-api.service';
import { formatDateTime, formatRupiah, paymentMethodLabel } from '../../../core/utils/format.util';

@Component({
  selector: 'app-kasir-kasbon',
  imports: [FormsModule],
  template: `
    @if (toastMessage()) {
      <div class="px-4 pt-3">
        <div class="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-sm font-semibold text-emerald-800">
          {{ toastMessage() }}
        </div>
      </div>
    }

    <!-- LIST PELANGGAN KASBON -->
    @if (!selectedDetail()) {
      <div class="px-4 pt-4 pb-8 space-y-4">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h1 class="text-xl font-bold text-slate-900">Buku Utang</h1>
            <p class="text-xs text-slate-500 mt-0.5">Daftar pelanggan yang masih punya sisa utang</p>
          </div>
          <span class="px-3 py-1 rounded-full bg-orange-100 text-orange-800 text-xs font-bold">
            {{ customers().length }} orang
          </span>
        </div>

        <div class="relative">
          <input
            type="search"
            [ngModel]="searchTerm()"
            (ngModelChange)="searchTerm.set($event)"
            placeholder="Cari nama pelanggan..."
            class="w-full h-11 pl-10 pr-4 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
          <svg
            class="w-5 h-5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="2"
          >
            <path stroke-linecap="round" stroke-linejoin="round" d="m21 21-4.35-4.35m0 0A7.5 7.5 0 1 0 6.04 6.04a7.5 7.5 0 0 0 10.61 10.61Z" />
          </svg>
        </div>

        @if (loadingList()) {
          <div class="space-y-3">
            @for (n of [1, 2, 3]; track n) {
              <div class="h-20 rounded-2xl bg-slate-200/70 animate-pulse"></div>
            }
          </div>
        } @else if (filteredCustomers().length === 0) {
          <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center space-y-1.5">
            <p class="text-base font-bold text-slate-800">Tidak ada catatan utang</p>
            <p class="text-sm text-slate-500">
              {{ searchTerm().trim() ? 'Nama pelanggan tidak ditemukan.' : 'Semua pelanggan kasbon sudah lunas.' }}
            </p>
          </div>
        } @else {
          <div class="space-y-3">
            @for (cust of filteredCustomers(); track cust.id) {
              <button
                type="button"
                (click)="openCustomer(cust.id)"
                class="w-full text-left bg-white rounded-2xl border border-slate-200 hover:border-orange-300 active:scale-[0.99] shadow-xs p-4 flex items-center justify-between gap-3 transition-all cursor-pointer"
              >
                <div class="min-w-0">
                  <h2 class="text-base font-bold text-slate-900 truncate">{{ cust.name }}</h2>
                  <p class="text-xs text-slate-500 truncate mt-0.5">
                    {{ cust.kasbon_transactions_count }} nota kasbon
                    @if (cust.note) {
                      · {{ cust.note }}
                    }
                  </p>
                </div>

                <div class="text-right shrink-0">
                  <p class="text-[11px] font-medium text-slate-400">Sisa Utang</p>
                  <p class="text-lg font-extrabold text-orange-600 tabular-nums">
                    {{ formatRupiah(cust.remaining_debt) }}
                  </p>
                </div>
              </button>
            }
          </div>
        }
      </div>
    } @else {
      <!-- DETAIL KASBON PELANGGAN -->
      @let detail = selectedDetail()!;
      <div class="px-4 pt-4 pb-8 space-y-4">
        <div class="flex items-center justify-between">
          <button
            type="button"
            (click)="backToList()"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <span>&larr;</span>
            <span>Kembali</span>
          </button>
        </div>

        <!-- Customer Debt Summary Card -->
        <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
          <div>
            <h1 class="text-xl font-bold text-slate-900">{{ detail.customer.name }}</h1>
            @if (detail.customer.note) {
              <p class="text-xs text-slate-500 mt-0.5">{{ detail.customer.note }}</p>
            }
          </div>

          <div class="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-center">
            <div class="bg-slate-50 rounded-xl p-2.5">
              <p class="text-[11px] text-slate-500">Total Utang</p>
              <p class="text-sm font-bold text-slate-800 tabular-nums mt-0.5">
                {{ formatRupiah(detail.total_kasbon) }}
              </p>
            </div>
            <div class="bg-emerald-50 rounded-xl p-2.5">
              <p class="text-[11px] text-emerald-700">Sudah Dibayar</p>
              <p class="text-sm font-bold text-emerald-800 tabular-nums mt-0.5">
                {{ formatRupiah(detail.total_paid) }}
              </p>
            </div>
            <div class="bg-orange-50 rounded-xl p-2.5">
              <p class="text-[11px] text-orange-700">Sisa Utang</p>
              <p class="text-sm font-extrabold text-orange-700 tabular-nums mt-0.5">
                {{ formatRupiah(detail.remaining_debt) }}
              </p>
            </div>
          </div>

          @if (detail.remaining_debt > 0) {
            <button
              type="button"
              (click)="openPayModal(detail)"
              class="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-base transition-colors cursor-pointer"
            >
              Bayar Kasbon
            </button>
          } @else {
            <div class="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-center text-sm font-bold text-emerald-800">
              Utang pelanggan ini sudah lunas.
            </div>
          }
        </div>

        <!-- Rincian Nota Kasbon -->
        <div class="space-y-2.5">
          <h2 class="text-sm font-bold text-slate-800 px-1">
            Nota Kasbon ({{ detail.transactions.length }})
          </h2>

          @for (tx of detail.transactions; track tx.id) {
            <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-2">
              <div class="flex items-center justify-between gap-2">
                <div>
                  <p class="text-sm font-bold text-slate-900">{{ tx.customer_name }}</p>
                  <p class="text-xs text-slate-400">{{ formatDateTime(tx.created_at) }}</p>
                </div>
                <span class="text-base font-extrabold text-orange-600 tabular-nums">
                  {{ formatRupiah(tx.total_amount) }}
                </span>
              </div>

              <div class="pt-2 border-t border-slate-100 space-y-1">
                @for (item of tx.items; track item.id) {
                  <div class="flex items-center justify-between text-xs text-slate-600">
                    <span>{{ item.product_name_snapshot }} &times;{{ item.qty }}</span>
                    <span class="tabular-nums font-medium">{{ formatRupiah(item.subtotal) }}</span>
                  </div>
                }
              </div>
            </div>
          }
        </div>

        <!-- Riwayat Cicilan -->
        <div class="space-y-2.5">
          <h2 class="text-sm font-bold text-slate-800 px-1">
            Riwayat Cicilan ({{ detail.payments.length }})
          </h2>

          @if (detail.payments.length === 0) {
            <div class="bg-white rounded-2xl border border-slate-200 p-4 text-center text-sm text-slate-500">
              Belum ada pembayaran cicilan.
            </div>
          } @else {
            <div class="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 shadow-xs">
              @for (p of detail.payments; track p.id) {
                <div class="px-4 py-3 flex items-center justify-between gap-3">
                  <div>
                    <p class="text-xs text-slate-500">{{ formatDateTime(p.paid_at) }}</p>
                    <span class="inline-block mt-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold">
                      {{ paymentMethodLabel(p.payment_method) }}
                    </span>
                  </div>
                  <p class="text-base font-bold text-emerald-700 tabular-nums">
                    + {{ formatRupiah(p.amount) }}
                  </p>
                </div>
              }
            </div>
          }
        </div>
      </div>
    }

    <!-- MODAL BAYAR KASBON -->
    @if (showPayModal() && selectedDetail(); as detail) {
      <div class="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
        <div class="w-full max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-5 space-y-4 shadow-xl">
          <div class="flex items-center justify-between">
            <div>
              <h2 class="text-lg font-bold text-slate-900">Bayar Kasbon</h2>
              <p class="text-xs text-slate-500">{{ detail.customer.name }}</p>
            </div>
            <button
              type="button"
              (click)="closePayModal()"
              class="px-2.5 py-1 rounded-lg text-sm font-semibold text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              Tutup
            </button>
          </div>

          <div class="rounded-xl bg-orange-50 border border-orange-200 px-4 py-3 flex items-center justify-between">
            <span class="text-xs font-semibold text-orange-800">Total Sisa Utang</span>
            <span class="text-lg font-extrabold text-orange-800 tabular-nums">
              {{ formatRupiah(detail.remaining_debt) }}
            </span>
          </div>

          @if (modalError()) {
            <div class="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700 font-medium">
              {{ modalError() }}
            </div>
          }

          <div class="space-y-1.5">
            <div class="flex items-center justify-between">
              <label for="kasbonPayAmount" class="text-sm font-semibold text-slate-700">
                Nominal Pembayaran
              </label>
              <button
                type="button"
                (click)="fillFullAmount(detail.remaining_debt)"
                class="text-xs font-bold text-emerald-700 hover:text-emerald-800 cursor-pointer"
              >
                Isi Penuh
              </button>
            </div>
            <input
              id="kasbonPayAmount"
              type="number"
              inputmode="numeric"
              min="1"
              [max]="detail.remaining_debt"
              [ngModel]="payAmountInput()"
              (ngModelChange)="payAmountInput.set($event)"
              class="w-full h-12 px-4 rounded-xl border border-slate-300 text-lg font-extrabold text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <p class="text-xs text-slate-500">
              @if (remainingAfterPay() === 0) {
                <span class="text-emerald-700 font-semibold">Utang akan langsung lunas.</span>
              } @else if (remainingAfterPay() > 0) {
                <span>Sisa utang setelah bayar: <strong class="tabular-nums">{{ formatRupiah(remainingAfterPay()) }}</strong></span>
              } @else {
                <span class="text-red-600 font-semibold">Nominal melebihi sisa utang.</span>
              }
            </p>
          </div>

          <div>
            <span class="block text-sm font-semibold text-slate-700 mb-2">Cara Bayar</span>
            <div class="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                (click)="payMethod.set('tunai')"
                class="h-12 rounded-xl border font-bold text-sm transition-colors cursor-pointer"
                [class.bg-emerald-600]="payMethod() === 'tunai'"
                [class.border-emerald-600]="payMethod() === 'tunai'"
                [class.text-white]="payMethod() === 'tunai'"
                [class.bg-white]="payMethod() !== 'tunai'"
                [class.border-slate-300]="payMethod() !== 'tunai'"
                [class.text-slate-700]="payMethod() !== 'tunai'"
              >
                Tunai (Cash)
              </button>
              <button
                type="button"
                (click)="payMethod.set('qris')"
                class="h-12 rounded-xl border font-bold text-sm transition-colors cursor-pointer"
                [class.bg-emerald-600]="payMethod() === 'qris'"
                [class.border-emerald-600]="payMethod() === 'qris'"
                [class.text-white]="payMethod() === 'qris'"
                [class.bg-white]="payMethod() !== 'qris'"
                [class.border-slate-300]="payMethod() !== 'qris'"
                [class.text-slate-700]="payMethod() !== 'qris'"
              >
                QRIS
              </button>
            </div>
          </div>

          <button
            type="button"
            (click)="submitKasbonPayment(detail)"
            [disabled]="saving()"
            class="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300 text-white font-bold text-base cursor-pointer"
          >
            {{ saving() ? 'Menyimpan...' : 'Simpan Pembayaran' }}
          </button>
        </div>
      </div>
    }
  `,
})
export class KasirKasbonComponent implements OnInit {
  private readonly api = inject(PosApiService);

  readonly customers = signal<KasbonCustomerSummary[]>([]);
  readonly loadingList = signal(true);
  readonly searchTerm = signal('');

  readonly selectedDetail = signal<KasbonCustomerDetail | null>(null);
  readonly showPayModal = signal(false);
  readonly payAmountInput = signal<number | string>(0);
  readonly payMethod = signal<PaymentMethod>('tunai');
  readonly saving = signal(false);
  readonly modalError = signal<string | null>(null);
  readonly toastMessage = signal<string | null>(null);

  readonly filteredCustomers = computed(() => {
    const search = this.searchTerm().trim().toLowerCase();
    if (!search) {
      return this.customers();
    }
    return this.customers().filter(
      (c) =>
        c.name.toLowerCase().includes(search) ||
        (c.note && c.note.toLowerCase().includes(search)),
    );
  });

  readonly parsedAmount = computed(() => {
    const val = Number(this.payAmountInput());
    return Number.isFinite(val) ? Math.floor(val) : 0;
  });

  readonly remainingAfterPay = computed(() => {
    const detail = this.selectedDetail();
    if (!detail) return 0;
    return detail.remaining_debt - this.parsedAmount();
  });

  ngOnInit(): void {
    this.loadCustomers();
  }

  loadCustomers(): void {
    this.loadingList.set(true);
    this.api.getKasbonCustomers().subscribe({
      next: (list) => {
        this.customers.set(list);
        this.loadingList.set(false);
      },
      error: () => {
        this.loadingList.set(false);
      },
    });
  }

  openCustomer(customerId: number): void {
    this.api.getKasbonCustomerDetail(customerId).subscribe({
      next: (detail) => {
        this.selectedDetail.set(detail);
      },
    });
  }

  backToList(): void {
    this.selectedDetail.set(null);
    this.loadCustomers();
  }

  openPayModal(detail: KasbonCustomerDetail): void {
    this.payAmountInput.set(detail.remaining_debt);
    this.payMethod.set('tunai');
    this.modalError.set(null);
    this.showPayModal.set(true);
  }

  closePayModal(): void {
    this.showPayModal.set(false);
  }

  fillFullAmount(amount: number): void {
    this.payAmountInput.set(amount);
  }

  submitKasbonPayment(detail: KasbonCustomerDetail): void {
    const amount = this.parsedAmount();
    if (amount < 1) {
      this.modalError.set('Nominal pembayaran harus lebih dari Rp 0.');
      return;
    }
    if (amount > detail.remaining_debt) {
      this.modalError.set(
        `Nominal tidak boleh melebihi sisa utang (${formatRupiah(detail.remaining_debt)}).`,
      );
      return;
    }

    this.saving.set(true);
    this.modalError.set(null);

    this.api.payKasbonCustomer(detail.customer.id, amount, this.payMethod()).subscribe({
      next: (res) => {
        this.saving.set(false);
        this.showPayModal.set(false);
        this.openCustomer(detail.customer.id);
        this.loadCustomers();
        const msg =
          res.remaining_debt === 0
            ? `Kasbon ${detail.customer.name} sudah lunas!`
            : `Cicilan ${formatRupiah(amount)} untuk ${detail.customer.name} tercatat.`;
        this.showToast(msg);
      },
      error: (err) => {
        this.saving.set(false);
        if (err instanceof HttpErrorResponse) {
          this.modalError.set(err.error?.message || 'Gagal mencatat pembayaran kasbon.');
          return;
        }
        this.modalError.set('Gagal mencatat pembayaran kasbon.');
      },
    });
  }

  private showToast(message: string): void {
    this.toastMessage.set(message);
    setTimeout(() => {
      if (this.toastMessage() === message) {
        this.toastMessage.set(null);
      }
    }, 3500);
  }

  protected readonly formatRupiah = formatRupiah;
  protected readonly formatDateTime = formatDateTime;
  protected readonly paymentMethodLabel = paymentMethodLabel;
}
