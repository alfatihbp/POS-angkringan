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

  it('displays transactions, kasbon logs, and expense logs with creator and delete action', async () => {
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

    httpMock.expectOne(`${API_BASE_URL}/expenses?range=month`).flush({
      range: 'month',
      start_date: '2026-12-01',
      end_date: '2026-12-31',
      total_expenses: 22000,
      data: [
        {
          id: 7,
          description: 'Beli Gas LPG',
          amount: 22000,
          category: 'operasional',
          expense_date: '2026-12-28',
          created_by: 2,
          created_by_name: 'Kasir Malam',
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

    let text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Pak Joko');
    expect(text).toContain('Log Cicilan Masuk');

    // Switch to Pengeluaran tab
    cmp.activeTab.set('pengeluaran');
    fixture.detectChanges();

    text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Beli Gas LPG');
    expect(text).toContain('Dicatat oleh: Kasir Malam');

    // Delete expense
    cmp.confirmDeleteExpense(cmp.expenses()[0]);
    const delReq = httpMock.expectOne(`${API_BASE_URL}/expenses/7`);
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush({ message: 'Pengeluaran berhasil dihapus.' });

    expect(cmp.expenses().length).toBe(0);
    expect(cmp.expensesTotal()).toBe(0);
  });
});
