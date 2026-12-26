import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ThemeToggleComponent } from '../../shared/components/theme-toggle/theme-toggle.component';

@Component({
  selector: 'app-login',
  imports: [FormsModule, ThemeToggleComponent],
  template: `
    <div class="login-shell">
      <div class="login-topbar">
        <app-theme-toggle />
      </div>

      <div class="login-card-wrap">
        <div class="login-brand">
          <div class="brand-badge">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M13.5 21v-7.5a.75.75 0 0 1 .75-.75h3a.75.75 0 0 1 .75.75V21m-4.5 0H2.36m11.14 0H18m0 0h3.64m-1.39 0V9.349M3.75 21V9.349m0 0a3.001 3.001 0 0 0 3.75-.615A2.993 2.993 0 0 0 9.75 9.75c.896 0 1.7-.393 2.25-1.016a2.993 2.993 0 0 0 2.25 1.016c.896 0 1.7-.393 2.25-1.015a3.001 3.001 0 0 0 3.75.614m-16.5 0a3.004 3.004 0 0 1-.621-4.72l1.189-1.19A1.5 1.5 0 0 1 5.378 3h13.243a1.5 1.5 0 0 1 1.06.44l1.19 1.189a3 3 0 0 1-.621 4.72M6.75 18h3.75a.75.75 0 0 0 .75-.75V13.5a.75.75 0 0 0-.75-.75H6.75a.75.75 0 0 0-.75.75v3.75c0 .414.336.75.75.75Z"
              />
            </svg>
          </div>
          <h1 class="brand-title">Kasir Angkringan</h1>
          <p class="brand-subtitle">Masuk untuk mulai melayani pelanggan</p>
        </div>

        <form class="card login-form" (ngSubmit)="submit()">
          @if (errorMessage()) {
            <div class="alert-error">{{ errorMessage() }}</div>
          }

          <div>
            <label for="username" class="field-label">Username</label>
            <input
              id="username"
              name="username"
              type="text"
              autocomplete="username"
              class="field-input"
              [(ngModel)]="username"
              placeholder="Contoh: kasir"
              required
            />
          </div>

          <div>
            <label for="password" class="field-label">Kata Sandi</label>
            <div class="password-field">
              <input
                id="password"
                name="password"
                [type]="showPassword() ? 'text' : 'password'"
                autocomplete="current-password"
                class="field-input password-input"
                [(ngModel)]="password"
                placeholder="Masukkan kata sandi"
                required
              />
              <button type="button" class="password-toggle" (click)="togglePassword()">
                {{ showPassword() ? 'Tutup' : 'Lihat' }}
              </button>
            </div>
          </div>

          <button type="submit" class="btn btn-primary submit-btn" [disabled]="loading()">
            {{ loading() ? 'Sedang masuk...' : 'Masuk' }}
          </button>
        </form>
      </div>
    </div>
  `,
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  username = '';
  password = '';

  readonly showPassword = signal(false);
  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);

  togglePassword(): void {
    this.showPassword.update((v) => !v);
  }

  submit(): void {
    const trimmedUsername = this.username.trim();
    if (!trimmedUsername || !this.password) {
      this.errorMessage.set('Isi username dan kata sandi terlebih dahulu.');
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);

    this.authService.login(trimmedUsername, this.password).subscribe({
      next: (res) => {
        this.loading.set(false);
        void this.router.navigate([this.authService.homeRouteForRole(res.user.role)]);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        if (err instanceof HttpErrorResponse) {
          if (err.status === 401 || err.status === 422) {
            this.errorMessage.set(err.error?.message || 'Username atau kata sandi salah.');
            return;
          }
          if (err.status === 0) {
            this.errorMessage.set('Tidak bisa terhubung ke server. Pastikan backend aktif.');
            return;
          }
        }
        this.errorMessage.set('Gagal masuk. Silakan coba lagi.');
      },
    });
  }
}
