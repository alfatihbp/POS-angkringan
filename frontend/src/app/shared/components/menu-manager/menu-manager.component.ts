import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Product, ProductCategory } from '../../../core/models/pos.models';
import { PosApiService } from '../../../core/services/pos-api.service';
import { categoryLabel, formatDateTime, formatRupiah } from '../../../core/utils/format.util';

type FilterCategory = 'all' | ProductCategory;

@Component({
  selector: 'app-menu-manager',
  imports: [FormsModule],
  templateUrl: './menu-manager.component.html',
  styleUrl: './menu-manager.component.scss',
})
export class MenuManagerComponent implements OnInit {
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
