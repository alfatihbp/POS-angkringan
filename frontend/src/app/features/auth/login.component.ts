import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  template: `
    <div class="min-h-dvh bg-slate-50 flex flex-col justify-center px-5 py-8">
      <div class="w-full max-w-sm mx-auto">
        <div class="text-center mb-7">
          <div
            class="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-blue-600 text-white shadow-md mb-4"
          >
            <svg class="w-9 h-9" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M13.5 21v-7.5a.75.75 0 0 1 .75-.75h3a.75.75 0 0 1 .75.75V21m-4.5 0H2.36m11.14 0H18m0 0h3.64m-1.39 0V9.349M3.75 21V9.349m0 0a3.001 3.001 0 0 0 3.75-.615A2.993 2.993 0 0 0 9.75 9.75c.896 0 1.7-.393 2.25-1.016a2.993 2.993 0 0 0 2.25 1.016c.896 0 1.7-.393 2.25-1.015a3.001 3.001 0 0 0 3.75.614m-16.5 0a3.004 3.004 0 0 1-.621-4.72l1.189-1.19A1.5 1.5 0 0 1 5.378 3h13.243a1.5 1.5 0 0 1 1.06.44l1.19 1.189a3 3 0 0 1-.621 4.72M6.75 18h3.75a.75.75 0 0 0 .75-.75V13.5a.75.75 0 0 0-.75-.75H6.75a.75.75 0 0 0-.75.75v3.75c0 .414.336.75.75.75Z"
              />
            </svg>
          </div>
          <h1 class="text-2xl font-bold text-slate-900">Angkringan POS</h1>
          <p class="text-sm text-slate-500 mt-1">Masuk untuk mulai melayani pelanggan</p>
        </div>

        <form
          (ngSubmit)="submit()"
          class="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4"
        >
          @if (errorMessage()) {
            <div
              class="rounded-xl bg-red-50 border border-red-200 px-3.5 py-3 text-sm text-red-700 font-medium"
            >
              {{ errorMessage() }}
            </div>
          }

          <div>
            <label for="username" class="block text-sm font-semibold text-slate-700 mb-1.5">
              Username
            </label>
            <input
              id="username"
              name="username"
              type="text"
              autocomplete="username"
              [(ngModel)]="username"
              placeholder="Contoh: kasir"
              required
              class="w-full h-12 px-4 rounded-xl border border-slate-300 bg-white text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <label for="password" class="block text-sm font-semibold text-slate-700 mb-1.5">
              Kata Sandi
            </label>
            <div class="relative">
              <input
                id="password"
                name="password"
                [type]="showPassword() ? 'text' : 'password'"
                autocomplete="current-password"
                [(ngModel)]="password"
                placeholder="Masukkan kata sandi"
                required
                class="w-full h-12 pl-4 pr-16 rounded-xl border border-slate-300 bg-white text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
              <button
                type="button"
                (click)="togglePassword()"
                class="absolute right-2 top-1/2 -translate-y-1/2 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-lg"
              >
                {{ showPassword() ? 'Tutup' : 'Lihat' }}
              </button>
            </div>
          </div>

          <button
            type="submit"
            [disabled]="loading()"
            class="w-full h-12 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 disabled:bg-blue-300 text-white font-semibold text-base transition-colors cursor-pointer"
          >
            {{ loading() ? 'Sedang masuk...' : 'Masuk' }}
          </button>
        </form>
      </div>
    </div>
  `,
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
