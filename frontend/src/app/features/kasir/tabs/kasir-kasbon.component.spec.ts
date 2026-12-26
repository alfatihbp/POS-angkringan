import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../../../core/config/api.config';
import { KasirKasbonComponent } from './kasir-kasbon.component';

describe('KasirKasbonComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [KasirKasbonComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('auto-fills pay amount with remaining debt and allows manual installment editing', async () => {
    const fixture = TestBed.createComponent(KasirKasbonComponent);
    fixture.detectChanges();

    httpMock.expectOne(`${API_BASE_URL}/kasbon/customers`).flush({
      data: [
        {
          id: 5,
          name: 'Pak Joko',
          note: 'Bengkel',
          total_kasbon: 25000,
          total_paid: 10000,
          remaining_debt: 15000,
          kasbon_transactions_count: 2,
        },
      ],
    });

    await fixture.whenStable();
    fixture.detectChanges();

    const cmp = fixture.componentInstance;
    cmp.openCustomer(5);

    httpMock.expectOne(`${API_BASE_URL}/kasbon/customers/5`).flush({
      customer: { id: 5, name: 'Pak Joko', note: 'Bengkel' },
      total_kasbon: 25000,
      total_paid: 10000,
      remaining_debt: 15000,
      transactions: [],
      payments: [],
    });

    await fixture.whenStable();
    fixture.detectChanges();

    const detail = cmp.selectedDetail()!;
    cmp.openPayModal(detail);

    // Auto-filled with exact remaining debt
    expect(cmp.parsedAmount()).toBe(15000);
    expect(cmp.remainingAfterPay()).toBe(0);

    // Cashier edits manually to pay partial installment 5000
    cmp.payAmountInput.set(5000);
    expect(cmp.remainingAfterPay()).toBe(10000);
  });
});
