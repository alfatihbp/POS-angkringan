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
  templateUrl: './kasir-kasbon.component.html',
  styleUrl: './kasir-kasbon.component.scss',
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
