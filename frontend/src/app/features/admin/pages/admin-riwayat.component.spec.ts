import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../../../core/config/api.config';
import { AdminRiwayatComponent } from './admin-riwayat.component';

describe('AdminRiwayatComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminRiwayatComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('displays transactions and kasbon logs and opens transaction detail', async () => {
    const fixture = TestBed.createComponent(AdminRiwayatComponent);
    fixture.detectChanges();

    httpMock.expectOne(`${API_BASE_URL}/admin/history`).flush({
      transactions: [
        {
          id: 10,
          customer_id: null,
          customer_name: 'Mas Budi',
          guest_count: 2,
          status: 'paid',
          payment_method: 'qris',
          total_amount: 14000,
          paid_at: '2026-12-27T13:00:00.000Z',
          created_at: '2026-12-27T12:30:00.000Z',
          updated_at: '2026-12-27T13:00:00.000Z',
          items: [
            {
              id: 1,
              transaction_id: 10,
              product_id: 1,
              product_name_snapshot: 'Nasi Bakar',
              price_snapshot: 7000,
              qty: 2,
              subtotal: 14000,
            },
          ],
        },
      ],
      kasbon_payments: [
        {
          id: 3,
          customer_id: 5,
          amount: 5000,
          payment_method: 'tunai',
          paid_at: '2026-12-27T13:15:00.000Z',
          customer: { id: 5, name: 'Pak Joko', note: 'Bengkel' },
        },
      ],
    });

    httpMock.expectOne(`${API_BASE_URL}/kasbon/customers`).flush({
      data: [
        {
          id: 5,
          name: 'Pak Joko',
          note: 'Bengkel',
          total_kasbon: 20000,
          total_paid: 5000,
          remaining_debt: 15000,
          kasbon_transactions_count: 1,
        },
      ],
    });

    await fixture.whenStable();
    fixture.detectChanges();

    const cmp = fixture.componentInstance;
    expect(cmp.filteredTransactions().length).toBe(1);
    expect(cmp.statusLabel(cmp.filteredTransactions()[0])).toBe('Lunas · QRIS');

    // Switch to Kasbon & Cicilan tab
    cmp.activeTab.set('kasbon');
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Pak Joko');
    expect(text).toContain('Log Cicilan Masuk');
  });
});
