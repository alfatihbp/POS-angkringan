import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { vi } from 'vitest';
import { API_BASE_URL } from '../config/api.config';
import { roleGuard } from '../guards/role.guard';
import { authInterceptor } from '../interceptors/auth.interceptor';
import { AuthService } from './auth.service';

describe('AuthService, authInterceptor, and roleGuard', () => {
  let authService: AuthService;
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let router: Router;
  let storageMap: Map<string, string>;

  beforeEach(() => {
    storageMap = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storageMap.get(key) ?? null,
      setItem: (key: string, value: string) => storageMap.set(key, String(value)),
      removeItem: (key: string) => storageMap.delete(key),
      clear: () => storageMap.clear(),
    });

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    authService = TestBed.inject(AuthService);
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
    vi.unstubAllGlobals();
  });

  it('stores token and user on login and attaches Bearer header via interceptor', () => {
    authService.login('kasir', 'kasir123').subscribe();

    const loginReq = httpMock.expectOne(`${API_BASE_URL}/login`);
    expect(loginReq.request.method).toBe('POST');
    loginReq.flush({
      token: 'secret-token-123',
      token_type: 'Bearer',
      user: { id: 2, name: 'Kasir', username: 'kasir', role: 'kasir' },
    });

    expect(authService.isAuthenticated()).toBe(true);
    expect(authService.role()).toBe('kasir');
    expect(authService.homeRouteForRole()).toBe('/kasir');

    http.get(`${API_BASE_URL}/products`).subscribe();
    const productsReq = httpMock.expectOne(`${API_BASE_URL}/products`);
    expect(productsReq.request.headers.get('Authorization')).toBe('Bearer secret-token-123');
    productsReq.flush({ data: [] });
  });

  it('redirects kasir away from admin routes via roleGuard', () => {
    authService.login('kasir', 'kasir123').subscribe();
    httpMock.expectOne(`${API_BASE_URL}/login`).flush({
      token: 'tok',
      token_type: 'Bearer',
      user: { id: 2, name: 'Kasir', username: 'kasir', role: 'kasir' },
    });

    const result = TestBed.runInInjectionContext(() =>
      roleGuard('admin')({} as never, {} as never),
    );

    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/kasir');
  });

  it('allows admin on admin routes and sets homeRouteForRole to /admin', () => {
    authService.login('admin', 'admin123').subscribe();
    httpMock.expectOne(`${API_BASE_URL}/login`).flush({
      token: 'tok-admin',
      token_type: 'Bearer',
      user: { id: 1, name: 'Admin', username: 'admin', role: 'admin' },
    });

    expect(authService.homeRouteForRole()).toBe('/admin');

    const result = TestBed.runInInjectionContext(() =>
      roleGuard('admin')({} as never, {} as never),
    );
    expect(result).toBe(true);
  });
});
