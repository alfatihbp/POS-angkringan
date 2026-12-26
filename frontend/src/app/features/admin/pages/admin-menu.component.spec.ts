import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../../../core/config/api.config';
import { AdminMenuComponent } from './admin-menu.component';

describe('AdminMenuComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminMenuComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('shows last modified user and date on menu items', async () => {
    const fixture = TestBed.createComponent(AdminMenuComponent);
    fixture.detectChanges();

    httpMock.expectOne(`${API_BASE_URL}/products?all=true`).flush({
      data: [
        {
          id: 1,
          name: 'Gorengan',
          category: 'makanan',
          price: 1000,
          is_active: true,
          updated_by: 1,
          updated_by_name: 'Admin Utama',
          updated_at: '2026-12-27T13:00:00.000Z',
        },
      ],
    });

    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Terakhir diubah oleh Admin Utama pada');
  });
});
