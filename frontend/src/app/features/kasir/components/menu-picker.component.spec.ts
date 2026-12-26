import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../../../core/config/api.config';
import { MenuPickerComponent } from './menu-picker.component';

describe('MenuPickerComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MenuPickerComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('increments on tap, decrements on minus, filters by search/category, and emits items', async () => {
    const fixture = TestBed.createComponent(MenuPickerComponent);
    fixture.componentRef.setInput('customerName', 'Mas Budi');
    fixture.componentRef.setInput('guestCount', 2);

    const emitted: { product_id: number; qty: number }[][] = [];
    fixture.componentInstance.saveOrder.subscribe((items) => emitted.push(items));

    fixture.detectChanges();

    httpMock.expectOne(`${API_BASE_URL}/products`).flush({
      data: [
        {
          id: 1,
          name: 'Gorengan',
          category: 'makanan',
          price: 1000,
          is_active: true,
          updated_by: null,
          updated_by_name: null,
        },
        {
          id: 2,
          name: 'Jahe',
          category: 'minuman',
          price: 4000,
          is_active: true,
          updated_by: null,
          updated_by_name: null,
        },
      ],
    });

    await fixture.whenStable();
    fixture.detectChanges();

    const cmp = fixture.componentInstance;
    expect(cmp.filteredProducts().length).toBe(2);

    // Tap Gorengan twice -> 2000, Jahe once -> +4000 = 6000
    cmp.increment(cmp.filteredProducts()[0]);
    cmp.increment(cmp.filteredProducts()[0]);
    cmp.increment(cmp.filteredProducts()[1]);
    expect(cmp.totalQty()).toBe(3);
    expect(cmp.totalAmount()).toBe(6000);

    // Decrement Gorengan once -> 1000 + 4000 = 5000
    cmp.decrement(1, new Event('click'));
    expect(cmp.totalQty()).toBe(2);
    expect(cmp.totalAmount()).toBe(5000);

    // Filter by category minuman
    cmp.selectedCategory.set('minuman');
    expect(cmp.filteredProducts().map((p) => p.name)).toEqual(['Jahe']);

    // Submit emits remaining items
    cmp.submit();
    expect(emitted.length).toBe(1);
    expect(emitted[0]).toEqual([
      { product_id: 1, qty: 1 },
      { product_id: 2, qty: 1 },
    ]);
  });
});
