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
  templateUrl: './admin-riwayat.component.html',
  styleUrl: './admin-riwayat.component.scss',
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
