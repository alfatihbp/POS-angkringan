import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../../../core/config/api.config';
import { KasirPengeluaranComponent } from './kasir-pengeluaran.component';

describe('KasirPengeluaranComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [KasirPengeluaranComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads today expenses, appends new expense, and removes deleted entry', async () => {
    const fixture = TestBed.createComponent(KasirPengeluaranComponent);
    fixture.detectChanges();

    httpMock.expectOne(`${API_BASE_URL}/expenses?range=today`).flush({
      range: 'today',
      start_date: '2026-12-28',
      end_date: '2026-12-28',
      total_expenses: 10000,
      data: [
        {
          id: 1,
          description: 'Es Batu',
          amount: 10000,
          category: 'belanja',
          expense_date: '2026-12-28',
          created_by: 2,
          created_by_name: 'Kasir',
          created_at: '2026-12-28T13:00:00Z',
        },
      ],
    });

    await fixture.whenStable();
    fixture.detectChanges();

    const cmp = fixture.componentInstance;
    expect(cmp.totalToday()).toBe(10000);

    cmp.onExpenseSaved({
      id: 2,
      description: 'Gas LPG',
      amount: 22000,
      category: 'operasional',
      expense_date: '2026-12-28',
      created_by: 2,
      created_by_name: 'Kasir',
      created_at: '2026-12-28T14:00:00Z',
    });

    expect(cmp.totalToday()).toBe(32000);
    expect(cmp.expenses().length).toBe(2);

    cmp.confirmDelete(cmp.expenses()[0]);
    httpMock.expectOne(`${API_BASE_URL}/expenses/2`).flush({ message: 'Deleted' });

    expect(cmp.totalToday()).toBe(10000);
    expect(cmp.expenses().length).toBe(1);
  });
});
