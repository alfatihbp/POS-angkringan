import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Customer, PaymentMethod, Product, ProductCategory } from '../../../core/models/pos.models';
import { OrderItemInput, PosApiService } from '../../../core/services/pos-api.service';
import { categoryLabel, formatRupiah } from '../../../core/utils/format.util';

type FilterCategory = 'all' | ProductCategory;

export interface CartEntry {
  product: Product;
  qty: number;
  subtotal: number;
}

@Component({
  selector: 'app-kasir-pos',
  imports: [FormsModule, NgTemplateOutlet],
  templateUrl: './kasir-pos.component.html',
  styleUrl: './kasir-pos.component.scss',
})
export class KasirPosComponent implements OnInit {
  private readonly api = inject(PosApiService);

  readonly categories: { value: FilterCategory; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'makanan', label: 'Makanan' },
    { value: 'minuman', label: 'Minuman' },
    { value: 'snack', label: 'Snack' },
  ];

  readonly products = signal<Product[]>([]);
  readonly loadingProducts = signal(true);
  readonly searchTerm = signal('');
  readonly selectedCategory = signal<FilterCategory>('all');

  readonly cartQuantities = signal<Record<number, number>>({});
  readonly guestCount = signal(1);
  readonly showMobileDrawer = signal(false);

  readonly toastMessage = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly saving = signal(false);

  // Modal Bayar state
  readonly showPayModal = signal(false);
  readonly payMethod = signal<PaymentMethod>('tunai');
  readonly cashReceivedInput = signal('');
  payCustomerName = '';

  // Modal Kasbon state
  readonly showKasbonModal = signal(false);
  readonly kasbonCustomerMode = signal<'existing' | 'new'>('existing');
  readonly existingCustomers = signal<Customer[]>([]);
  readonly loadingCustomers = signal(false);
  readonly customerSearch = signal('');
  readonly selectedCustomerId = signal<number | null>(null);
  kasbonNewName = '';
  kasbonNewNote = '';

  readonly filteredProducts = computed(() => {
    const search = this.searchTerm().trim().toLowerCase();
    const category = this.selectedCategory();

    return this.products().filter((p) => {
      if (category !== 'all' && p.category !== category) {
        return false;
      }
      if (search && !p.name.toLowerCase().includes(search)) {
        return false;
      }
      return true;
    });
  });

  readonly cartItems = computed<CartEntry[]>(() => {
    const quantities = this.cartQuantities();
    const productMap = new Map(this.products().map((p) => [p.id, p]));
    const entries: CartEntry[] = [];

    for (const [idStr, qty] of Object.entries(quantities)) {
      if (qty <= 0) continue;
      const product = productMap.get(Number(idStr));
      if (!product) continue;
      entries.push({
        product,
        qty,
        subtotal: product.price * qty,
      });
    }
    return entries;
  });

  readonly totalQty = computed(() => {
    return this.cartItems().reduce((sum, entry) => sum + entry.qty, 0);
  });

  readonly totalAmount = computed(() => {
    return this.cartItems().reduce((sum, entry) => sum + entry.subtotal, 0);
  });

  readonly cashReceivedNumber = computed<number | null>(() => {
    const raw = this.cashReceivedInput().trim();
    if (!raw) return null;
    const digits = Number(raw.replace(/\D/g, ''));
    return Number.isFinite(digits) ? digits : null;
  });

  readonly changeAmount = computed<number | null>(() => {
    const received = this.cashReceivedNumber();
    if (received === null) return null;
    return received - this.totalAmount();
  });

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

  ngOnInit(): void {
    this.loadProducts();
  }

  loadProducts(): void {
    this.loadingProducts.set(true);
    this.api.getProducts({ all: false }).subscribe({
      next: (list) => {
        this.products.set(list);
        this.loadingProducts.set(false);
      },
      error: () => {
        this.loadingProducts.set(false);
      },
    });
  }

  qtyFor(productId: number): number {
    return this.cartQuantities()[productId] ?? 0;
  }

  increment(product: Product): void {
    this.cartQuantities.update((current) => ({
      ...current,
      [product.id]: (current[product.id] ?? 0) + 1,
    }));
  }

  decrement(productId: number, event?: Event): void {
    event?.stopPropagation();
    this.cartQuantities.update((current) => {
      const nextQty = Math.max(0, (current[productId] ?? 0) - 1);
      const updated = { ...current };
      if (nextQty === 0) {
        delete updated[productId];
      } else {
        updated[productId] = nextQty;
      }
      return updated;
    });
  }

  adjustGuestCount(delta: number): void {
    this.guestCount.update((count) => Math.max(1, count + delta));
  }

  clearCart(): void {
    this.cartQuantities.set({});
    this.guestCount.set(1);
    this.showMobileDrawer.set(false);
  }

  openMobileDrawer(): void {
    this.showMobileDrawer.set(true);
  }

  closeMobileDrawer(): void {
    this.showMobileDrawer.set(false);
  }

  // --- Modal Bayar ---
  openPayModal(): void {
    if (this.totalQty() === 0) return;
    this.payMethod.set('tunai');
    this.cashReceivedInput.set('');
    this.payCustomerName = '';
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
    if (this.totalQty() === 0 || this.saving()) return;

    const received = this.cashReceivedNumber();
    if (this.payMethod() === 'tunai' && received !== null && received < this.totalAmount()) {
      this.actionError.set('Uang diterima masih kurang dari total tagihan.');
      return;
    }

    this.saving.set(true);
    this.actionError.set(null);

    const optionalName = this.payCustomerName.trim();

    this.api
      .createTransaction({
        status: 'paid',
        payment_method: this.payMethod(),
        customer_name: optionalName || null,
        guest_count: this.guestCount(),
        items: this.orderPayload(),
      })
      .subscribe({
        next: (created) => {
          this.saving.set(false);
          this.showPayModal.set(false);
          this.clearCart();
          this.showToast(`Pembayaran ${formatRupiah(created.total_amount)} berhasil dicatat!`);
        },
        error: (err) => {
          this.saving.set(false);
          this.actionError.set(this.extractError(err, 'Gagal mencatat pembayaran.'));
        },
      });
  }

  // --- Modal Catat Kasbon ---
  openKasbonModal(): void {
    if (this.totalQty() === 0) return;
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
    if (this.totalQty() === 0 || this.saving()) return;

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
        ? {
            status: 'kasbon' as const,
            customer_id: this.selectedCustomerId()!,
            guest_count: this.guestCount(),
            items: this.orderPayload(),
          }
        : {
            status: 'kasbon' as const,
            new_customer_name: this.kasbonNewName.trim(),
            note: this.kasbonNewNote.trim() || null,
            guest_count: this.guestCount(),
            items: this.orderPayload(),
          };

    this.api.createTransaction(payload).subscribe({
      next: (created) => {
        this.saving.set(false);
        this.showKasbonModal.set(false);
        this.clearCart();
        this.showToast(`Kasbon "${created.customer_name}" (${formatRupiah(created.total_amount)}) tersimpan!`);
      },
      error: (err) => {
        this.saving.set(false);
        this.actionError.set(this.extractError(err, 'Gagal mencatat kasbon.'));
      },
    });
  }

  private orderPayload(): OrderItemInput[] {
    return this.cartItems().map((entry) => ({
      product_id: entry.product.id,
      qty: entry.qty,
    }));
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
  protected readonly categoryLabel = categoryLabel;
}
