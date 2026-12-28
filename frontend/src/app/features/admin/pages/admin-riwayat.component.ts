import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  AdminKasbonPaymentLog,
  DashboardRangePreset,
  Expense,
  KasbonCustomerDetail,
  KasbonCustomerSummary,
  Transaction,
  TransactionStatus,
} from '../../../core/models/pos.models';
import { ExpenseService } from '../../../core/services/expense.service';
import { PosApiService } from '../../../core/services/pos-api.service';
import {
  expenseCategoryLabel,
  formatDateShort,
  formatDateTime,
  formatRecapDate,
  formatRupiah,
  formatShortTime,
  paymentMethodLabel,
} from '../../../core/utils/format.util';

type HistoryTab = 'transaksi' | 'kasbon' | 'pengeluaran';
type StatusFilter = 'all' | TransactionStatus;

@Component({
  selector: 'app-admin-riwayat',
  imports: [FormsModule],
  templateUrl: './admin-riwayat.component.html',
  styleUrl: './admin-riwayat.component.scss',
})
export class AdminRiwayatComponent implements OnInit {
  private readonly api = inject(PosApiService);
  private readonly expenseService = inject(ExpenseService);

  readonly activeTab = signal<HistoryTab>('transaksi');
  readonly statusFilter = signal<StatusFilter>('all');
  readonly searchTerm = signal('');

  readonly transactions = signal<Transaction[]>([]);
  readonly kasbonPayments = signal<AdminKasbonPaymentLog[]>([]);
  readonly kasbonCustomers = signal<KasbonCustomerSummary[]>([]);
  readonly loading = signal(true);

  // Pengeluaran tab state
  readonly expenseRange = signal<DashboardRangePreset>('month');
  readonly expenses = signal<Expense[]>([]);
  readonly expensesTotal = signal(0);
  readonly loadingExpenses = signal(false);
  readonly confirmDeleteId = signal<number | null>(null);
  readonly deletingExpenseId = signal<number | null>(null);
  readonly expenseError = signal<string | null>(null);
  readonly expenseToast = signal<string | null>(null);

  readonly selectedTransaction = signal<Transaction | null>(null);
  readonly selectedKasbonDetail = signal<KasbonCustomerDetail | null>(null);

  readonly expensePresets: { value: DashboardRangePreset; label: string }[] = [
    { value: 'today', label: 'Hari Ini' },
    { value: '7days', label: '7 Hari' },
    { value: 'month', label: 'Bulan Ini' },
  ];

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
    this.loadExpenses('month');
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

  loadExpenses(range: DashboardRangePreset): void {
    this.expenseRange.set(range);
    this.loadingExpenses.set(true);
    this.expenseError.set(null);

    this.expenseService.getExpenses({ range }).subscribe({
      next: (res) => {
        this.expenses.set(res.data);
        this.expensesTotal.set(res.total_expenses);
        this.loadingExpenses.set(false);
      },
      error: () => {
        this.loadingExpenses.set(false);
        this.expenseError.set('Gagal memuat daftar pengeluaran.');
      },
    });
  }

  requestDeleteExpense(id: number): void {
    this.confirmDeleteId.set(id);
  }

  cancelDeleteExpense(): void {
    this.confirmDeleteId.set(null);
  }

  confirmDeleteExpense(expense: Expense): void {
    if (this.deletingExpenseId()) return;

    this.deletingExpenseId.set(expense.id);
    this.expenseError.set(null);

    this.expenseService.deleteExpense(expense.id).subscribe({
      next: () => {
        this.deletingExpenseId.set(null);
        this.confirmDeleteId.set(null);
        this.expenses.update((list) => list.filter((e) => e.id !== expense.id));
        this.expensesTotal.update((total) => Math.max(0, total - expense.amount));
        this.showExpenseToast(`Pengeluaran "${expense.description}" berhasil dihapus.`);
      },
      error: (err: unknown) => {
        this.deletingExpenseId.set(null);
        this.confirmDeleteId.set(null);
        if (err instanceof HttpErrorResponse) {
          this.expenseError.set(err.error?.message || 'Gagal menghapus pengeluaran.');
          return;
        }
        this.expenseError.set('Gagal menghapus pengeluaran.');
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

  private showExpenseToast(message: string): void {
    this.expenseToast.set(message);
    setTimeout(() => {
      if (this.expenseToast() === message) {
        this.expenseToast.set(null);
      }
    }, 3500);
  }

  protected readonly formatRupiah = formatRupiah;
  protected readonly formatShortTime = formatShortTime;
  protected readonly formatDateShort = formatDateShort;
  protected readonly formatDateTime = formatDateTime;
  protected readonly formatRecapDate = formatRecapDate;
  protected readonly paymentMethodLabel = paymentMethodLabel;
  protected readonly expenseCategoryLabel = expenseCategoryLabel;
}
