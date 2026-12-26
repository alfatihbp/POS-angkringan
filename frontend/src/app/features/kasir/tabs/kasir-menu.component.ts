import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Product, ProductCategory } from '../../../core/models/pos.models';
import { PosApiService } from '../../../core/services/pos-api.service';
import { categoryLabel, formatDateTime, formatRupiah } from '../../../core/utils/format.util';

type FilterCategory = 'all' | ProductCategory;

@Component({
  selector: 'app-kasir-menu',
  imports: [FormsModule],
  template: `
    <div class="px-4 pt-4 pb-8 space-y-4">
      @if (toastMessage()) {
        <div class="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-sm font-semibold text-emerald-800">
          {{ toastMessage() }}
        </div>
      }

      <div class="flex items-center justify-between gap-3">
        <div>
          <h1 class="text-xl font-bold text-slate-900">Kelola Menu</h1>
          <p class="text-xs text-slate-500 mt-0.5">Ubah harga atau matikan menu yang sedang habis</p>
        </div>
        <button
          type="button"
          (click)="openCreateModal()"
          class="px-4 h-10 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shrink-0 cursor-pointer"
        >
          + Tambah Menu
        </button>
      </div>

      <!-- Search + Category Filter -->
      <div class="space-y-2.5">
        <div class="relative">
          <input
            type="search"
            [ngModel]="searchTerm()"
            (ngModelChange)="searchTerm.set($event)"
            placeholder="Cari nama menu..."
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

      <!-- Product List -->
      @if (loading()) {
        <div class="space-y-2.5">
          @for (n of [1, 2, 3, 4]; track n) {
            <div class="h-20 rounded-2xl bg-slate-200/70 animate-pulse"></div>
          }
        </div>
      } @else if (filteredProducts().length === 0) {
        <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          Menu tidak ditemukan.
        </div>
      } @else {
        <div class="space-y-2.5 md:space-y-0 md:grid md:grid-cols-2 md:gap-3">
          @for (product of filteredProducts(); track product.id) {
            <div
              class="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex items-center justify-between gap-3"
              [class.opacity-65]="!product.is_active"
            >
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2 flex-wrap">
                  <h2 class="text-base font-bold text-slate-900 truncate">{{ product.name }}</h2>
                  <span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-semibold">
                    {{ categoryLabel(product.category) }}
                  </span>
                </div>

                <p class="text-sm font-extrabold text-blue-700 tabular-nums mt-1">
                  {{ formatRupiah(product.price) }}
                </p>

                @if (product.updated_by_name) {
                  <p class="text-[11px] text-slate-400 mt-0.5">
                    @if (showUpdatedDate() && product.updated_at) {
                      Terakhir diubah oleh {{ product.updated_by_name }} pada {{ formatDateTime(product.updated_at) }}
                    } @else {
                      Diubah oleh {{ product.updated_by_name }}
                    }
                  </p>
                }
              </div>

              <div class="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  (click)="toggleActive(product)"
                  [disabled]="togglingId() === product.id"
                  class="px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer"
                  [class.bg-emerald-50]="product.is_active"
                  [class.border-emerald-200]="product.is_active"
                  [class.text-emerald-700]="product.is_active"
                  [class.bg-slate-100]="!product.is_active"
                  [class.border-slate-300]="!product.is_active"
                  [class.text-slate-600]="!product.is_active"
                >
                  {{ product.is_active ? 'Aktif' : 'Nonaktif' }}
                </button>

                <button
                  type="button"
                  (click)="openEditModal(product)"
                  class="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold cursor-pointer"
                >
                  Edit
                </button>
              </div>
            </div>
          }
        </div>
      }
    </div>

    <!-- MODAL TAMBAH / EDIT MENU -->
    @if (showFormModal()) {
      <div class="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
        <div class="w-full max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-5 space-y-4 shadow-xl">
          <div class="flex items-center justify-between">
            <h2 class="text-lg font-bold text-slate-900">
              {{ editingProduct() ? 'Ubah Menu' : 'Tambah Menu Baru' }}
            </h2>
            <button
              type="button"
              (click)="closeFormModal()"
              class="px-2.5 py-1 rounded-lg text-sm font-semibold text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              Tutup
            </button>
          </div>

          @if (formError()) {
            <div class="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700 font-medium">
              {{ formError() }}
            </div>
          }

          <div>
            <label for="menuName" class="block text-sm font-semibold text-slate-700 mb-1.5">
              Nama Menu
            </label>
            <input
              id="menuName"
              type="text"
              [(ngModel)]="formName"
              placeholder="Contoh: Sate Telur Puyuh"
              class="w-full h-12 px-4 rounded-xl border border-slate-300 text-base text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <span class="block text-sm font-semibold text-slate-700 mb-1.5">Kategori</span>
            <div class="grid grid-cols-3 gap-2">
              @for (cat of productCategories; track cat.value) {
                <button
                  type="button"
                  (click)="formCategory.set(cat.value)"
                  class="h-11 rounded-xl border text-sm font-bold transition-colors cursor-pointer"
                  [class.bg-blue-600]="formCategory() === cat.value"
                  [class.border-blue-600]="formCategory() === cat.value"
                  [class.text-white]="formCategory() === cat.value"
                  [class.bg-white]="formCategory() !== cat.value"
                  [class.border-slate-300]="formCategory() !== cat.value"
                  [class.text-slate-700]="formCategory() !== cat.value"
                >
                  {{ cat.label }}
                </button>
              }
            </div>
          </div>

          <div>
            <label for="menuPrice" class="block text-sm font-semibold text-slate-700 mb-1.5">
              Harga (Rp)
            </label>
            <input
              id="menuPrice"
              type="number"
              inputmode="numeric"
              min="0"
              [(ngModel)]="formPrice"
              placeholder="Contoh: 3000"
              class="w-full h-12 px-4 rounded-xl border border-slate-300 text-base font-bold text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div class="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              (click)="closeFormModal()"
              class="h-12 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-slate-700 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              (click)="saveProduct()"
              [disabled]="saving()"
              class="h-12 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-bold cursor-pointer"
            >
              {{ saving() ? 'Menyimpan...' : 'Simpan Menu' }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class KasirMenuComponent implements OnInit {
  private readonly api = inject(PosApiService);

  readonly showUpdatedDate = input(false);

  readonly categories: { value: FilterCategory; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'makanan', label: 'Makanan' },
    { value: 'minuman', label: 'Minuman' },
    { value: 'snack', label: 'Snack' },
  ];

  readonly productCategories: { value: ProductCategory; label: string }[] = [
    { value: 'makanan', label: 'Makanan' },
    { value: 'minuman', label: 'Minuman' },
    { value: 'snack', label: 'Snack' },
  ];

  readonly products = signal<Product[]>([]);
  readonly loading = signal(true);
  readonly searchTerm = signal('');
  readonly selectedCategory = signal<FilterCategory>('all');
  readonly togglingId = signal<number | null>(null);
  readonly toastMessage = signal<string | null>(null);

  // Modal state
  readonly showFormModal = signal(false);
  readonly editingProduct = signal<Product | null>(null);
  formName = '';
  readonly formCategory = signal<ProductCategory>('makanan');
  formPrice: number | string = '';
  readonly saving = signal(false);
  readonly formError = signal<string | null>(null);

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

  ngOnInit(): void {
    this.loadProducts();
  }

  loadProducts(): void {
    this.loading.set(true);
    this.api.getProducts({ all: true }).subscribe({
      next: (list) => {
        this.products.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      },
    });
  }

  toggleActive(product: Product): void {
    this.togglingId.set(product.id);
    this.api.updateProduct(product.id, { is_active: !product.is_active }).subscribe({
      next: (updated) => {
        this.togglingId.set(null);
        this.products.update((list) => list.map((p) => (p.id === updated.id ? updated : p)));
      },
      error: () => {
        this.togglingId.set(null);
      },
    });
  }

  openCreateModal(): void {
    this.editingProduct.set(null);
    this.formName = '';
    this.formCategory.set('makanan');
    this.formPrice = '';
    this.formError.set(null);
    this.showFormModal.set(true);
  }

  openEditModal(product: Product): void {
    this.editingProduct.set(product);
    this.formName = product.name;
    this.formCategory.set(product.category);
    this.formPrice = product.price;
    this.formError.set(null);
    this.showFormModal.set(true);
  }

  closeFormModal(): void {
    this.showFormModal.set(false);
  }

  saveProduct(): void {
    const name = this.formName.trim();
    const price = Number(this.formPrice);

    if (!name) {
      this.formError.set('Isi nama menu terlebih dahulu.');
      return;
    }
    if (!Number.isFinite(price) || price < 0 || String(this.formPrice).trim() === '') {
      this.formError.set('Masukkan harga menu yang benar.');
      return;
    }

    this.saving.set(true);
    this.formError.set(null);

    const editing = this.editingProduct();
    const roundedPrice = Math.floor(price);

    if (editing) {
      this.api
        .updateProduct(editing.id, {
          name,
          category: this.formCategory(),
          price: roundedPrice,
        })
        .subscribe({
          next: (updated) => {
            this.saving.set(false);
            this.showFormModal.set(false);
            this.products.update((list) => list.map((p) => (p.id === updated.id ? updated : p)));
            this.showToast(`Menu "${updated.name}" berhasil diperbarui.`);
          },
          error: (err) => {
            this.saving.set(false);
            this.formError.set(this.extractError(err, 'Gagal mengubah menu.'));
          },
        });
      return;
    }

    this.api
      .createProduct({
        name,
        category: this.formCategory(),
        price: roundedPrice,
      })
      .subscribe({
        next: (created) => {
          this.saving.set(false);
          this.showFormModal.set(false);
          this.products.update((list) => [created, ...list]);
          this.showToast(`Menu "${created.name}" berhasil ditambahkan.`);
        },
        error: (err) => {
          this.saving.set(false);
          this.formError.set(this.extractError(err, 'Gagal menambahkan menu.'));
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

  private extractError(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      return err.error?.message || fallback;
    }
    return fallback;
  }

  protected readonly formatRupiah = formatRupiah;
  protected readonly formatDateTime = formatDateTime;
  protected readonly categoryLabel = categoryLabel;
}
