import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Product, ProductCategory } from '../../../core/models/pos.models';
import { OrderItemInput, PosApiService } from '../../../core/services/pos-api.service';
import { categoryLabel, formatRupiah } from '../../../core/utils/format.util';

export interface MenuPickerInitialItem {
  product_id: number;
  name: string;
  price: number;
  qty: number;
}

type FilterCategory = 'all' | ProductCategory;

@Component({
  selector: 'app-menu-picker',
  imports: [FormsModule],
  template: `
    <div class="pb-24">
      <!-- Sticky Top Bar: Back + Customer Info + Search + Category Tabs -->
      <div class="sticky top-14 z-20 bg-slate-50/95 backdrop-blur border-b border-slate-200 px-4 pt-3 pb-3 space-y-3">
        <div class="flex items-center justify-between gap-3">
          <button
            type="button"
            (click)="cancel.emit()"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <span>&larr;</span>
            <span>Kembali</span>
          </button>

          <div class="text-right min-w-0">
            <p class="text-sm font-bold text-slate-900 truncate">{{ customerName() }}</p>
            <p class="text-xs text-slate-500">{{ guestCount() }} orang</p>
          </div>
        </div>

        <!-- Search Bar -->
        <div class="relative">
          <input
            type="search"
            [ngModel]="searchTerm()"
            (ngModelChange)="searchTerm.set($event)"
            placeholder="Cari menu (contoh: gorengan, jahe)..."
            class="w-full h-11 pl-10 pr-4 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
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

        <!-- Category Tabs -->
        <div class="flex gap-2 overflow-x-auto no-scrollbar">
          @for (tab of categories; track tab.value) {
            <button
              type="button"
              (click)="selectedCategory.set(tab.value)"
              class="px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer"
              [class.bg-blue-600]="selectedCategory() === tab.value"
              [class.text-white]="selectedCategory() === tab.value"
              [class.bg-white]="selectedCategory() !== tab.value"
              [class.text-slate-700]="selectedCategory() !== tab.value"
              [class.border]="selectedCategory() !== tab.value"
              [class.border-slate-200]="selectedCategory() !== tab.value"
            >
              {{ tab.label }}
            </button>
          }
        </div>
      </div>

      <!-- Error / Loading States -->
      <div class="px-4 pt-3 space-y-3">
        @if (errorMessage()) {
          <div class="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700 font-medium">
            {{ errorMessage() }}
          </div>
        }

        @if (loadingProducts()) {
          <div class="grid grid-cols-2 gap-3">
            @for (n of [1, 2, 3, 4, 5, 6]; track n) {
              <div class="h-28 rounded-2xl bg-slate-200/70 animate-pulse"></div>
            }
          </div>
        } @else if (filteredProducts().length === 0) {
          <div class="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
            Menu tidak ditemukan. Coba kata kunci lain.
          </div>
        } @else {
          <!-- 2-Column Product Grid -->
          <div class="grid grid-cols-2 gap-3">
            @for (product of filteredProducts(); track product.id) {
              @let qty = qtyFor(product.id);
              @let displayPrice = priceFor(product);
              <div
                role="button"
                tabindex="0"
                (click)="increment(product)"
                (keydown.enter)="increment(product)"
                (keydown.space)="increment(product); $event.preventDefault()"
                class="relative select-none rounded-2xl border p-3.5 text-left transition-all active:scale-[0.98] cursor-pointer flex flex-col justify-between min-h-[116px]"
                [class.bg-blue-50/70]="qty > 0"
                [class.border-blue-500]="qty > 0"
                [class.ring-2]="qty > 0"
                [class.ring-blue-100]="qty > 0"
                [class.bg-white]="qty === 0"
                [class.border-slate-200]="qty === 0"
              >
                <div class="flex items-start justify-between gap-2">
                  <span class="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                    {{ categoryLabel(product.category) }}
                  </span>

                  @if (qty > 0) {
                    <span class="inline-flex items-center justify-center min-w-7 h-7 px-2 rounded-full bg-blue-600 text-white text-xs font-extrabold tabular-nums">
                      {{ qty }}
                    </span>
                  }
                </div>

                <div class="mt-2">
                  <p class="text-sm font-bold text-slate-900 leading-snug line-clamp-2">
                    {{ product.name }}
                  </p>
                </div>

                <div class="mt-2.5 flex items-center justify-between gap-2">
                  <span class="text-sm font-extrabold text-blue-700 tabular-nums">
                    {{ formatRupiah(displayPrice) }}
                  </span>

                  @if (qty > 0) {
                    <button
                      type="button"
                      (click)="decrement(product.id, $event)"
                      aria-label="Kurangi jumlah"
                      class="w-8 h-8 rounded-full bg-white border border-slate-300 hover:bg-red-50 hover:border-red-300 text-slate-800 hover:text-red-700 font-extrabold text-base flex items-center justify-center shadow-xs cursor-pointer"
                    >
                      &minus;
                    </button>
                  }
                </div>
              </div>
            }
          </div>
        }
      </div>

      <!-- Sticky Bottom Blue Bar -->
      <div class="fixed bottom-[72px] inset-x-0 z-30 px-3 pb-2 pointer-events-none">
        <div class="max-w-2xl mx-auto pointer-events-auto rounded-2xl bg-blue-600 text-white shadow-lg px-4 py-3 flex items-center justify-between gap-3">
          <div class="min-w-0">
            <p class="text-xs text-blue-100 font-medium">
              {{ totalQty() }} porsi dipilih
            </p>
            <p class="text-lg font-extrabold tabular-nums truncate">
              {{ formatRupiah(totalAmount()) }}
            </p>
          </div>

          <button
            type="button"
            (click)="submit()"
            [disabled]="!canSave() || saving()"
            class="px-5 h-11 rounded-xl bg-white text-blue-700 hover:bg-blue-50 disabled:bg-blue-400 disabled:text-blue-100 font-bold text-sm shrink-0 transition-colors cursor-pointer"
          >
            {{ saving() ? 'Menyimpan...' : 'Simpan Pesanan' }}
          </button>
        </div>
      </div>
    </div>
  `,
})
export class MenuPickerComponent implements OnInit {
  private readonly api = inject(PosApiService);

  readonly customerName = input.required<string>();
  readonly guestCount = input.required<number>();
  readonly initialItems = input<MenuPickerInitialItem[]>([]);
  readonly saving = input(false);
  readonly errorMessage = input<string | null>(null);

  readonly cancel = output<void>();
  readonly saveOrder = output<OrderItemInput[]>();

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

  readonly initialItemsByProductId = computed<Record<number, MenuPickerInitialItem>>(() => {
    const map: Record<number, MenuPickerInitialItem> = {};
    for (const item of this.initialItems()) {
      map[item.product_id] = item;
    }
    return map;
  });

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

  readonly totalQty = computed(() => {
    return Object.values(this.cartQuantities()).reduce((sum, qty) => sum + qty, 0);
  });

  readonly totalAmount = computed(() => {
    const quantities = this.cartQuantities();
    const productMap = new Map(this.products().map((p) => [p.id, p]));
    const initialMap = this.initialItemsByProductId();

    let total = 0;
    for (const [productIdStr, qty] of Object.entries(quantities)) {
      if (qty <= 0) continue;
      const productId = Number(productIdStr);
      const initial = initialMap[productId];
      const price = initial ? initial.price : (productMap.get(productId)?.price ?? 0);
      total += price * qty;
    }
    return total;
  });

  readonly canSave = computed(() => {
    const isEditing = this.initialItems().length > 0;
    return isEditing ? true : this.totalQty() > 0;
  });

  ngOnInit(): void {
    const initialMap: Record<number, number> = {};
    for (const item of this.initialItems()) {
      initialMap[item.product_id] = item.qty;
    }
    this.cartQuantities.set(initialMap);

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

  priceFor(product: Product): number {
    return this.initialItemsByProductId()[product.id]?.price ?? product.price;
  }

  increment(product: Product): void {
    this.cartQuantities.update((current) => ({
      ...current,
      [product.id]: (current[product.id] ?? 0) + 1,
    }));
  }

  decrement(productId: number, event: Event): void {
    event.stopPropagation();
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

  submit(): void {
    const quantities = this.cartQuantities();
    const initialIds = new Set(this.initialItems().map((item) => item.product_id));
    const payload: OrderItemInput[] = [];

    for (const [productIdStr, qty] of Object.entries(quantities)) {
      if (qty > 0) {
        payload.push({ product_id: Number(productIdStr), qty });
      }
    }

    // Include qty: 0 for previously ordered items that were removed
    for (const initialId of initialIds) {
      if (!quantities[initialId]) {
        payload.push({ product_id: initialId, qty: 0 });
      }
    }

    if (payload.length === 0) {
      return;
    }

    this.saveOrder.emit(payload);
  }

  protected readonly formatRupiah = formatRupiah;
  protected readonly categoryLabel = categoryLabel;
}
