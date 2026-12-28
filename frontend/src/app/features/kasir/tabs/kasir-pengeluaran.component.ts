import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Expense } from '../../../core/models/pos.models';
import { ExpenseService } from '../../../core/services/expense.service';
import {
  expenseCategoryLabel,
  formatRupiah,
  formatShortTime,
} from '../../../core/utils/format.util';
import { ExpenseFormComponent } from '../../../shared/components/expense-form/expense-form.component';

@Component({
  selector: 'app-kasir-pengeluaran',
  imports: [ExpenseFormComponent],
  templateUrl: './kasir-pengeluaran.component.html',
  styleUrl: './kasir-pengeluaran.component.scss',
})
export class KasirPengeluaranComponent implements OnInit {
  private readonly expenseService = inject(ExpenseService);

  readonly expenses = signal<Expense[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly toastMessage = signal<string | null>(null);
  readonly confirmDeleteId = signal<number | null>(null);
  readonly deletingId = signal<number | null>(null);

  readonly totalToday = computed(() => {
    return this.expenses().reduce((sum, item) => sum + item.amount, 0);
  });

  ngOnInit(): void {
    this.loadTodayExpenses();
  }

  loadTodayExpenses(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.expenseService.getExpenses({ range: 'today' }).subscribe({
      next: (res) => {
        this.expenses.set(res.data);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.errorMessage.set('Gagal memuat daftar pengeluaran hari ini.');
      },
    });
  }

  onExpenseSaved(created: Expense): void {
    this.expenses.update((list) => [created, ...list]);
    this.showToast(`Pengeluaran "${created.description}" berhasil disimpan.`);
  }

  requestDelete(id: number): void {
    this.confirmDeleteId.set(id);
  }

  cancelDelete(): void {
    this.confirmDeleteId.set(null);
  }

  confirmDelete(expense: Expense): void {
    if (this.deletingId()) return;

    this.deletingId.set(expense.id);
    this.errorMessage.set(null);

    this.expenseService.deleteExpense(expense.id).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.confirmDeleteId.set(null);
        this.expenses.update((list) => list.filter((item) => item.id !== expense.id));
        this.showToast(`"${expense.description}" berhasil dihapus.`);
      },
      error: (err: unknown) => {
        this.deletingId.set(null);
        this.confirmDeleteId.set(null);
        if (err instanceof HttpErrorResponse) {
          this.errorMessage.set(err.error?.message || 'Gagal menghapus pengeluaran.');
          return;
        }
        this.errorMessage.set('Gagal menghapus pengeluaran.');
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
  protected readonly formatShortTime = formatShortTime;
  protected readonly expenseCategoryLabel = expenseCategoryLabel;
}
