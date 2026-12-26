import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Customer, PaymentMethod, Transaction, TransactionItem } from '../../../core/models/pos.models';
import { OrderItemInput, PosApiService } from '../../../core/services/pos-api.service';
import { formatRupiah, formatShortTime } from '../../../core/utils/format.util';
import { MenuPickerComponent, MenuPickerInitialItem } from '../components/menu-picker.component';

type KasirViewMode = 'list' | 'menu-picker' | 'detail';

@Component({
  selector: 'app-kasir-pesanan',
  imports: [FormsModule, MenuPickerComponent],
  templateUrl: './kasir-pesanan.component.html',
})
export class KasirPesananComponent implements OnInit {
  private readonly api = inject(PosApiService);

  readonly viewMode = signal<KasirViewMode>('list');
  readonly pickerMode = signal<'new' | 'add'>('new');

  readonly openBills = signal<Transaction[]>([]);
  readonly loadingList = signal(true);
  readonly selectedBill = signal<Transaction | null>(null);

  readonly toastMessage = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly saving = signal(false);

  // New order modal state
  readonly showNewOrderModal = signal(false);
  newCustomerName = '';
  readonly newGuestCount = signal(1);
  readonly pendingOrderName = signal('');
  readonly pendingOrderGuests = signal(1);

  // Pay modal state
  readonly showPayModal = signal(false);
  readonly payMethod = signal<PaymentMethod>('tunai');
  readonly cashReceivedInput = signal<string>('');

  // Kasbon modal state
  readonly showKasbonModal = signal(false);
  readonly kasbonCustomerMode = signal<'existing' | 'new'>('existing');
  readonly existingCustomers = signal<Customer[]>([]);
  readonly loadingCustomers = signal(false);
  readonly customerSearch = signal('');
  readonly selectedCustomerId = signal<number | null>(null);
  kasbonNewName = '';
  kasbonNewNote = '';

  readonly filteredCustomers = computed(() => {
    const search = this.customerSearch().trim().toLowerCase();
    if (!search) {
      return this.existingCustomers();
    }
    return this.existingCustomers().filter(
      (c) =>
        c.name.toLowerCase().includes(search) ||
        (c.note && c.note.toLowerCase().includes(search)),
    );
  });

  readonly cashReceivedNumber = computed<number | null>(() => {
    const raw = this.cashReceivedInput().trim();
    if (!raw) return null;
    const digits = Number(raw.replace(/\D/g, ''));
    return Number.isFinite(digits) ? digits : null;
  });

  readonly changeAmount = computed<number | null>(() => {
    const bill = this.selectedBill();
    const received = this.cashReceivedNumber();
    if (!bill || received === null) return null;
    return received - bill.total_amount;
  });

  readonly pickerInitialItems = computed<MenuPickerInitialItem[]>(() => {
    if (this.pickerMode() !== 'add') {
      return [];
    }
    const bill = this.selectedBill();
    if (!bill) return [];

    return bill.items.map((item) => ({
      product_id: item.product_id,
      name: item.product_name_snapshot,
      price: item.price_snapshot,
      qty: item.qty,
    }));
  });

  ngOnInit(): void {
    this.loadOpenBills();
  }

  loadOpenBills(): void {
    this.loadingList.set(true);
    this.api.getTransactions('open').subscribe({
      next: (bills) => {
        this.openBills.set(bills);
        this.loadingList.set(false);
      },
      error: () => {
        this.loadingList.set(false);
      },
    });
  }

  // --- New Order Modal ---
  openNewOrderModal(): void {
    this.newCustomerName = '';
    this.newGuestCount.set(1);
    this.actionError.set(null);
    this.showNewOrderModal.set(true);
  }

  closeNewOrderModal(): void {
    this.showNewOrderModal.set(false);
  }

  adjustGuestCount(delta: number): void {
    this.newGuestCount.update((count) => Math.max(1, count + delta));
  }

  proceedToMenuPicker(): void {
    const name = this.newCustomerName.trim();
    if (!name) {
      this.actionError.set('Isi nama atau ciri pelanggan terlebih dahulu.');
      return;
    }
    this.actionError.set(null);
    this.pendingOrderName.set(name);
    this.pendingOrderGuests.set(this.newGuestCount());
    this.pickerMode.set('new');
    this.showNewOrderModal.set(false);
    this.viewMode.set('menu-picker');
  }

  // --- Bill Detail & Menu Picker ---
  openBillDetail(bill: Transaction): void {
    this.selectedBill.set(bill);
    this.actionError.set(null);
    this.viewMode.set('detail');
  }

  backToList(): void {
    this.selectedBill.set(null);
    this.actionError.set(null);
    this.viewMode.set('list');
  }

  openAddMenuPicker(): void {
    const bill = this.selectedBill();
    if (!bill) return;

    this.actionError.set(null);
    this.pendingOrderName.set(bill.customer_name);
    this.pendingOrderGuests.set(bill.guest_count);
    this.pickerMode.set('add');
    this.viewMode.set('menu-picker');
  }

  cancelMenuPicker(): void {
    this.actionError.set(null);
    if (this.pickerMode() === 'add' && this.selectedBill()) {
      this.viewMode.set('detail');
    } else {
      this.viewMode.set('list');
    }
  }

  handleSaveOrder(items: OrderItemInput[]): void {
    this.saving.set(true);
    this.actionError.set(null);

    if (this.pickerMode() === 'new') {
      this.api
        .createTransaction({
          customer_name: this.pendingOrderName(),
          guest_count: this.pendingOrderGuests(),
          items,
        })
        .subscribe({
          next: (created) => {
            this.saving.set(false);
            this.openBills.update((list) => [created, ...list]);
            this.viewMode.set('list');
            this.showToast(`Pesanan "${created.customer_name}" berhasil disimpan.`);
          },
          error: (err) => {
            this.saving.set(false);
            this.actionError.set(this.extractError(err, 'Gagal menyimpan pesanan baru.'));
          },
        });
      return;
    }

    const bill = this.selectedBill();
    if (!bill) {
      this.saving.set(false);
      return;
    }

    this.api.updateTransactionItems(bill.id, items).subscribe({
      next: (updated) => {
        this.saving.set(false);
        this.syncUpdatedBill(updated);
        this.viewMode.set('detail');
        this.showToast('Pesanan berhasil diperbarui.');
      },
      error: (err) => {
        this.saving.set(false);
        this.actionError.set(this.extractError(err, 'Gagal memperbarui item pesanan.'));
      },
    });
  }

  quickAdjustItemQty(item: TransactionItem, delta: number): void {
    const bill = this.selectedBill();
    if (!bill || this.saving()) return;

    const nextQty = Math.max(0, item.qty + delta);
    this.saving.set(true);
    this.actionError.set(null);

    this.api
      .updateTransactionItems(bill.id, [{ product_id: item.product_id, qty: nextQty }])
      .subscribe({
        next: (updated) => {
          this.saving.set(false);
          this.syncUpdatedBill(updated);
        },
        error: (err) => {
          this.saving.set(false);
          this.actionError.set(this.extractError(err, 'Gagal mengubah jumlah pesanan.'));
        },
      });
  }

  // --- Modal Bayar ---
  openPayModal(): void {
    if (!this.selectedBill()) return;
    this.payMethod.set('tunai');
    this.cashReceivedInput.set('');
    this.actionError.set(null);
    this.showPayModal.set(true);
  }

  closePayModal(): void {
    this.showPayModal.set(false);
  }

  setQuickCash(amount: number): void {
    this.cashReceivedInput.set(String(amount));
  }

  confirmPay(): void {
    const bill = this.selectedBill();
    if (!bill || this.saving()) return;

    if (bill.items.length === 0) {
      this.actionError.set('Nota masih kosong. Tambahkan menu terlebih dahulu.');
      return;
    }

    const received = this.cashReceivedNumber();
    if (this.payMethod() === 'tunai' && received !== null && received < bill.total_amount) {
      this.actionError.set('Uang diterima masih kurang dari total tagihan.');
      return;
    }

    this.saving.set(true);
    this.actionError.set(null);

    this.api.payTransaction(bill.id, this.payMethod()).subscribe({
      next: () => {
        this.saving.set(false);
        this.showPayModal.set(false);
        this.openBills.update((list) => list.filter((b) => b.id !== bill.id));
        this.selectedBill.set(null);
        this.viewMode.set('list');
        this.showToast(`Pembayaran "${bill.customer_name}" lunas.`);
      },
      error: (err) => {
        this.saving.set(false);
        this.actionError.set(this.extractError(err, 'Gagal mencatat pembayaran.'));
      },
    });
  }

  // --- Modal Catat Kasbon ---
  openKasbonModal(): void {
    if (!this.selectedBill()) return;
    this.kasbonCustomerMode.set('existing');
    this.customerSearch.set('');
    this.selectedCustomerId.set(null);
    this.kasbonNewName = '';
    this.kasbonNewNote = '';
    this.actionError.set(null);
    this.showKasbonModal.set(true);

    this.loadingCustomers.set(true);
    this.api.getAllCustomers().subscribe({
      next: (customers) => {
        this.existingCustomers.set(customers);
        this.loadingCustomers.set(false);
      },
      error: () => {
        this.loadingCustomers.set(false);
      },
    });
  }

  closeKasbonModal(): void {
    this.showKasbonModal.set(false);
  }

  switchToNewCustomer(): void {
    const search = this.customerSearch().trim();
    if (search && !this.kasbonNewName) {
      this.kasbonNewName = search;
    }
    this.selectedCustomerId.set(null);
    this.kasbonCustomerMode.set('new');
    this.actionError.set(null);
  }

  confirmKasbon(): void {
    const bill = this.selectedBill();
    if (!bill || this.saving()) return;

    if (bill.items.length === 0) {
      this.actionError.set('Nota masih kosong. Tambahkan menu terlebih dahulu.');
      return;
    }

    const mode = this.kasbonCustomerMode();
    if (mode === 'existing' && !this.selectedCustomerId()) {
      this.actionError.set('Pilih nama pelanggan atau klik "+ Pelanggan Baru".');
      return;
    }

    if (mode === 'new' && !this.kasbonNewName.trim()) {
      this.actionError.set('Isi nama pelanggan baru terlebih dahulu.');
      return;
    }

    this.saving.set(true);
    this.actionError.set(null);

    const payload =
      mode === 'existing'
        ? { customer_id: this.selectedCustomerId()! }
        : {
            new_customer_name: this.kasbonNewName.trim(),
            note: this.kasbonNewNote.trim() || null,
          };

    this.api.assignTransactionToKasbon(bill.id, payload).subscribe({
      next: (updated) => {
        this.saving.set(false);
        this.showKasbonModal.set(false);
        this.openBills.update((list) => list.filter((b) => b.id !== bill.id));
        this.selectedBill.set(null);
        this.viewMode.set('list');
        const customerName = updated.customer?.name ?? bill.customer_name;
        this.showToast(`Nota "${customerName}" berhasil dicatat ke kasbon.`);
      },
      error: (err) => {
        this.saving.set(false);
        this.actionError.set(this.extractError(err, 'Gagal mencatat kasbon.'));
      },
    });
  }

  itemSummary(bill: Transaction): string {
    if (!bill.items || bill.items.length === 0) {
      return 'Belum ada menu';
    }
    const preview = bill.items.slice(0, 3).map((i) => `${i.product_name_snapshot} ×${i.qty}`);
    const extra = bill.items.length > 3 ? ` (+${bill.items.length - 3} lainnya)` : '';
    return preview.join(', ') + extra;
  }

  private syncUpdatedBill(updated: Transaction): void {
    this.selectedBill.set(updated);
    this.openBills.update((list) => list.map((b) => (b.id === updated.id ? updated : b)));
  }

  private showToast(message: string): void {
    this.toastMessage.set(message);
    setTimeout(() => {
      if (this.toastMessage() === message) {
        this.toastMessage.set(null);
      }
    }, 3500);
  }

  private extractError(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      return err.error?.message || fallback;
    }
    return fallback;
  }

  protected readonly formatRupiah = formatRupiah;
  protected readonly formatShortTime = formatShortTime;
}
