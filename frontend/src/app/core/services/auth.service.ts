import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, of, tap } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { LoginResponse, User, UserRole } from '../models/pos.models';

const TOKEN_STORAGE_KEY = 'pos_angkringan_token';
const USER_STORAGE_KEY = 'pos_angkringan_user';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly tokenSignal = signal<string | null>(this.readStoredToken());
  private readonly userSignal = signal<User | null>(this.readStoredUser());

  readonly token = this.tokenSignal.asReadonly();
  readonly user = this.userSignal.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this.tokenSignal() && this.userSignal()));
  readonly role = computed<UserRole | null>(() => this.userSignal()?.role ?? null);

  login(username: string, password: string): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${API_BASE_URL}/login`, { username, password })
      .pipe(
        tap((response) => {
          this.saveSession(response.token, response.user);
        }),
      );
  }

  logout(): Observable<unknown> {
    const token = this.tokenSignal();

    if (!token) {
      this.clearSessionAndRedirect();
      return of(null);
    }

    return this.http.post(`${API_BASE_URL}/logout`, {}).pipe(
      catchError(() => of(null)),
      finalize(() => {
        this.clearSessionAndRedirect();
      }),
    );
  }

  clearSessionAndRedirect(): void {
    this.tokenSignal.set(null);
    this.userSignal.set(null);
    this.removeStorageItem(TOKEN_STORAGE_KEY);
    this.removeStorageItem(USER_STORAGE_KEY);
    void this.router.navigate(['/login']);
  }

  homeRouteForRole(role: UserRole | null = this.role()): string {
    return role === 'admin' ? '/admin' : '/kasir';
  }

  private saveSession(token: string, user: User): void {
    this.tokenSignal.set(token);
    this.userSignal.set(user);
    this.writeStorageItem(TOKEN_STORAGE_KEY, token);
    this.writeStorageItem(USER_STORAGE_KEY, JSON.stringify(user));
  }

  private readStoredToken(): string | null {
    return this.readStorageItem(TOKEN_STORAGE_KEY);
  }

  private readStoredUser(): User | null {
    try {
      const raw = this.readStorageItem(USER_STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as User;
    } catch {
      return null;
    }
  }

  private readStorageItem(key: string): string | null {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return null;
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private writeStorageItem(key: string, value: string): void {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return;
      localStorage.setItem(key, value);
    } catch {
      // Ignore storage write errors in restricted environments
    }
  }

  private removeStorageItem(key: string): void {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return;
      localStorage.removeItem(key);
    } catch {
      // Ignore storage removal errors in restricted environments
    }
  }
}
