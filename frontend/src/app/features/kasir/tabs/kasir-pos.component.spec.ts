import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../../../core/config/api.config';
import { KasirPosComponent } from './kasir-pos.component';

describe('KasirPosComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [KasirPosComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('adds items on tap, computes change, and submits direct paid checkout with optional customer name', async () => {
    const fixture = TestBed.createComponent(KasirPosComponent);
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
    const products = cmp.filteredProducts();

    cmp.increment(products[0]); // 1000
    cmp.increment(products[0]); // 2000
    cmp.increment(products[1]); // +4000 = 6000
    cmp.adjustGuestCount(1); // 2 orang

    expect(cmp.totalQty()).toBe(3);
    expect(cmp.totalAmount()).toBe(6000);
    expect(cmp.guestCount()).toBe(2);

    // Decrement Gorengan -> 5000
    cmp.decrement(1);
    expect(cmp.totalAmount()).toBe(5000);

    // Open Bayar Modal without entering customer name (optional)
    cmp.openPayModal();
    cmp.payMethod.set('tunai');
    cmp.cashReceivedInput.set('10000');
    expect(cmp.changeAmount()).toBe(5000);

    cmp.confirmPay();

    const req = httpMock.expectOne(`${API_BASE_URL}/transactions`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      status: 'paid',
      payment_method: 'tunai',
      customer_name: null,
      guest_count: 2,
      items: [
        { product_id: 1, qty: 1 },
        { product_id: 2, qty: 1 },
      ],
    });

    req.flush({
      message: 'Transaksi berhasil dibayar.',
      data: {
        id: 99,
        customer_id: null,
        customer_name: 'Pelanggan Umum',
        guest_count: 2,
        status: 'paid',
        payment_method: 'tunai',
        total_amount: 5000,
        paid_at: '2026-12-27T13:00:00Z',
        created_at: '2026-12-27T13:00:00Z',
        updated_at: '2026-12-27T13:00:00Z',
        items: [],
      },
    });

    // Cart reset after payment
    expect(cmp.totalQty()).toBe(0);
    expect(cmp.guestCount()).toBe(1);
    expect(cmp.showPayModal()).toBe(false);
  });

  it('submits direct kasbon transaction with new customer', async () => {
    const fixture = TestBed.createComponent(KasirPosComponent);
    fixture.detectChanges();

    httpMock.expectOne(`${API_BASE_URL}/products`).flush({
      data: [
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
    cmp.increment(cmp.filteredProducts()[0]);

    cmp.openKasbonModal();
    httpMock.expectOne(`${API_BASE_URL}/customers`).flush({ data: [] });

    cmp.switchToNewCustomer();
    cmp.kasbonNewName = 'Pak Joko';
    cmp.kasbonNewNote = 'Bengkel';
    cmp.confirmKasbon();

    const req = httpMock.expectOne(`${API_BASE_URL}/transactions`);
    expect(req.request.body).toEqual({
      status: 'kasbon',
      new_customer_name: 'Pak Joko',
      note: 'Bengkel',
      guest_count: 1,
      items: [{ product_id: 2, qty: 1 }],
    });

    req.flush({
      message: 'Transaksi berhasil dicatat ke kasbon.',
      data: {
        id: 100,
        customer_id: 10,
        customer_name: 'Pak Joko',
        guest_count: 1,
        status: 'kasbon',
        payment_method: null,
        total_amount: 4000,
        paid_at: null,
        created_at: '2026-12-27T13:05:00Z',
        updated_at: '2026-12-27T13:05:00Z',
        items: [],
      },
    });

    expect(cmp.totalQty()).toBe(0);
    expect(cmp.showKasbonModal()).toBe(false);
  });
});
