import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../../../core/config/api.config';
import { AdminDashboardComponent } from './admin-dashboard.component';

describe('AdminDashboardComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminDashboardComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads KPIs with expenses, net income, and daily recap table across filters', async () => {
    const fixture = TestBed.createComponent(AdminDashboardComponent);
    fixture.detectChanges();

    httpMock.expectOne(`${API_BASE_URL}/admin/dashboard?range=today`).flush({
      range: 'today',
      start_date: '2026-12-28',
      end_date: '2026-12-28',
      total_visitors: 12,
      real_income: 75000,
      cash_total: 45000,
      qris_total: 30000,
      new_kasbon: 15000,
      active_receivables: 42000,
      total_expenses: 20000,
      net_income: 55000,
      daily_recap: [
        {
          date: '2026-12-28',
          visitors: 12,
          real_income: 75000,
          total_expenses: 20000,
          net_income: 55000,
        },
      ],
    });

    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('12 orang');
    expect(text).toContain('Tunai:');
    expect(text).toContain('QRIS:');
    expect(text).toContain('Total Pengeluaran');
    expect(text).toContain('Penghasilan Bersih');
    expect(text).toContain('Rekapan Harian');
    expect(text).toContain('Total Keseluruhan');

    // Switch to 7 Hari preset
    fixture.componentInstance.selectPreset('7days');
    httpMock.expectOne(`${API_BASE_URL}/admin/dashboard?range=7days`).flush({
      range: '7days',
      start_date: '2026-12-22',
      end_date: '2026-12-28',
      total_visitors: 50,
      real_income: 310000,
      cash_total: 200000,
      qris_total: 110000,
      new_kasbon: 30000,
      active_receivables: 42000,
      total_expenses: 85000,
      net_income: 225000,
      daily_recap: [],
    });

    expect(fixture.componentInstance.dashboard()?.net_income).toBe(225000);

    // Apply custom date range
    fixture.componentInstance.startDate = '2026-12-01';
    fixture.componentInstance.endDate = '2026-12-10';
    fixture.componentInstance.applyCustomDates();

    httpMock
      .expectOne(`${API_BASE_URL}/admin/dashboard?start_date=2026-12-01&end_date=2026-12-10`)
      .flush({
        range: 'custom',
        start_date: '2026-12-01',
        end_date: '2026-12-10',
        total_visitors: 80,
        real_income: 500000,
        cash_total: 300000,
        qris_total: 200000,
        new_kasbon: 20000,
        active_receivables: 42000,
        total_expenses: 150000,
        net_income: 350000,
        daily_recap: [],
      });

    expect(fixture.componentInstance.dashboard()?.range).toBe('custom');
  });
});
