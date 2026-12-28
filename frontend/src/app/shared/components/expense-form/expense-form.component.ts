import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Expense, ExpenseCategory } from '../../../core/models/pos.models';
import { ExpenseService } from '../../../core/services/expense.service';
import { todayIsoDate } from '../../../core/utils/date-range.util';

@Component({
  selector: 'app-expense-form',
  imports: [FormsModule],
  templateUrl: './expense-form.component.html',
  styleUrl: './expense-form.component.scss',
})
export class ExpenseFormComponent {
  private readonly expenseService = inject(ExpenseService);

  readonly showDateInput = input(false);
  readonly submitLabel = input('Simpan Pengeluaran');

  readonly saved = output<Expense>();

  readonly categories: { value: ExpenseCategory; label: string }[] = [
    { value: 'belanja', label: 'Belanja' },
    { value: 'operasional', label: 'Operasional' },
    { value: 'lainnya', label: 'Lainnya' },
  ];

  description = '';
  amount: number | string = '';
  readonly selectedCategory = signal<ExpenseCategory | null>(null);
  expenseDate = todayIsoDate();

  readonly saving = signal(false);
  readonly errorMessage = signal<string | null>(null);

  toggleCategory(category: ExpenseCategory): void {
    this.selectedCategory.update((current) => (current === category ? null : category));
  }

  submit(): void {
    const desc = this.description.trim();
    const numericAmount = Math.floor(Number(this.amount));

    if (!desc) {
      this.errorMessage.set('Isi keterangan pengeluaran terlebih dahulu.');
      return;
    }

    if (!Number.isFinite(numericAmount) || numericAmount < 1) {
      this.errorMessage.set('Masukkan nominal pengeluaran yang benar (lebih dari Rp 0).');
      return;
    }

    this.saving.set(true);
    this.errorMessage.set(null);

    this.expenseService
      .createExpense({
        description: desc,
        amount: numericAmount,
        category: this.selectedCategory(),
        ...(this.showDateInput() && this.expenseDate ? { expense_date: this.expenseDate } : {}),
      })
      .subscribe({
        next: (created) => {
          this.saving.set(false);
          this.resetForm();
          this.saved.emit(created);
        },
        error: (err: unknown) => {
          this.saving.set(false);
          if (err instanceof HttpErrorResponse) {
            this.errorMessage.set(err.error?.message || 'Gagal menyimpan pengeluaran.');
            return;
          }
          this.errorMessage.set('Gagal menyimpan pengeluaran.');
        },
      });
  }

  private resetForm(): void {
    this.description = '';
    this.amount = '';
    this.selectedCategory.set(null);
    this.expenseDate = todayIsoDate();
  }
}
