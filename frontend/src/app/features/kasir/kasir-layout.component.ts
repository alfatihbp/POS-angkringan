import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-kasir-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="min-h-dvh bg-slate-50 flex flex-col">
      <!-- Compact Top Bar -->
      <header class="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div class="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-sm shrink-0">
              A
            </div>
            <div class="min-w-0">
              <p class="text-sm font-bold text-slate-900 truncate">Angkringan POS</p>
              <p class="text-[11px] text-slate-500 truncate">
                {{ authService.user()?.name }} · {{ authService.role() === 'admin' ? 'Admin' : 'Kasir' }}
              </p>
            </div>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            @if (authService.role() === 'admin') {
              <a
                routerLink="/admin"
                class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
              >
                Admin
              </a>
            }
            <button
              type="button"
              (click)="logout()"
              class="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Keluar
            </button>
          </div>
        </div>
      </header>

      <!-- Active Tab View -->
      <main class="flex-1 w-full max-w-2xl mx-auto pb-24">
        <router-outlet />
      </main>

      <!-- Bottom Navigation Bar: 3 Tabs (Kasir, Kasbon, Menu) -->
      <nav
        aria-label="Navigasi Kasir"
        class="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]"
      >
        <div class="max-w-2xl mx-auto grid grid-cols-3 h-[72px] px-2">
          <a
            routerLink="/kasir"
            routerLinkActive="text-blue-600"
            [routerLinkActiveOptions]="{ exact: true }"
            #kasirRla="routerLinkActive"
            class="flex flex-col items-center justify-center gap-1 rounded-xl my-1 transition-colors"
            [class.bg-blue-50]="kasirRla.isActive"
            [class.text-slate-500]="!kasirRla.isActive"
          >
            <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25Z"
              />
            </svg>
            <span class="text-xs font-bold">Kasir</span>
          </a>

          <a
            routerLink="/kasir/kasbon"
            routerLinkActive="text-orange-600"
            #kasbonRla="routerLinkActive"
            class="flex flex-col items-center justify-center gap-1 rounded-xl my-1 transition-colors"
            [class.bg-orange-50]="kasbonRla.isActive"
            [class.text-slate-500]="!kasbonRla.isActive"
          >
            <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25"
              />
            </svg>
            <span class="text-xs font-bold">Kasbon</span>
          </a>

          <a
            routerLink="/kasir/menu"
            routerLinkActive="text-blue-600"
            #menuRla="routerLinkActive"
            class="flex flex-col items-center justify-center gap-1 rounded-xl my-1 transition-colors"
            [class.bg-blue-50]="menuRla.isActive"
            [class.text-slate-500]="!menuRla.isActive"
          >
            <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25H12"
              />
            </svg>
            <span class="text-xs font-bold">Menu</span>
          </a>
        </div>
      </nav>
    </div>
  `,
})
export class KasirLayoutComponent {
  readonly authService = inject(AuthService);

  logout(): void {
    this.authService.logout().subscribe();
  }
}
