import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="min-h-dvh bg-slate-50">
      <!-- Desktop / Laptop Fixed Left Sidebar -->
      <aside
        aria-label="Navigasi Admin Desktop"
        class="hidden lg:flex lg:fixed lg:inset-y-0 lg:left-0 lg:w-64 lg:flex-col bg-white border-r border-slate-200 z-30"
      >
        <div class="p-5 border-b border-slate-200 flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-extrabold text-base shrink-0">
            A
          </div>
          <div class="min-w-0">
            <p class="text-base font-bold text-slate-900 truncate">Angkringan POS</p>
            <p class="text-xs text-slate-500 truncate">{{ authService.user()?.name }} · Pemilik</p>
          </div>
        </div>

        <nav class="flex-1 p-3 space-y-1.5 overflow-y-auto">
          <a
            routerLink="/admin/dashboard"
            routerLinkActive="bg-blue-50 text-blue-700"
            #dashDesk="routerLinkActive"
            class="flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-bold transition-colors"
            [class.text-slate-600]="!dashDesk.isActive"
            [class.hover:bg-slate-100]="!dashDesk.isActive"
          >
            <svg class="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75ZM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V8.625ZM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V4.125Z"
              />
            </svg>
            <span>Dashboard</span>
          </a>

          <a
            routerLink="/admin/riwayat"
            routerLinkActive="bg-blue-50 text-blue-700"
            #histDesk="routerLinkActive"
            class="flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-bold transition-colors"
            [class.text-slate-600]="!histDesk.isActive"
            [class.hover:bg-slate-100]="!histDesk.isActive"
          >
            <svg class="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
              />
            </svg>
            <span>Riwayat</span>
          </a>

          <a
            routerLink="/admin/menu"
            routerLinkActive="bg-blue-50 text-blue-700"
            #menuDesk="routerLinkActive"
            class="flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-bold transition-colors"
            [class.text-slate-600]="!menuDesk.isActive"
            [class.hover:bg-slate-100]="!menuDesk.isActive"
          >
            <svg class="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25H12"
              />
            </svg>
            <span>Menu</span>
          </a>
        </nav>

        <div class="p-3 border-t border-slate-200 space-y-2">
          <a
            routerLink="/kasir"
            class="flex items-center justify-center gap-2 w-full h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 transition-colors"
          >
            Buka Mode Kasir
          </a>
          <button
            type="button"
            (click)="logout()"
            class="flex items-center justify-center gap-2 w-full h-10 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-sm font-bold text-red-700 transition-colors cursor-pointer"
          >
            Keluar
          </button>
        </div>
      </aside>

      <!-- Mobile / Tablet Sticky Header -->
      <header class="lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div class="px-4 h-14 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-sm shrink-0">
              A
            </div>
            <div class="min-w-0">
              <p class="text-sm font-bold text-slate-900 truncate">Angkringan POS</p>
              <p class="text-[11px] text-slate-500 truncate">{{ authService.user()?.name }} · Pemilik</p>
            </div>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <a
              routerLink="/kasir"
              class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
            >
              Kasir
            </a>
            <button
              type="button"
              (click)="logout()"
              class="px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 cursor-pointer"
            >
              Keluar
            </button>
          </div>
        </div>
      </header>

      <!-- Main Scrollable Content -->
      <main class="lg:pl-64 pb-24 lg:pb-10">
        <div class="max-w-5xl mx-auto">
          <router-outlet />
        </div>
      </main>

      <!-- Mobile / Tablet Bottom Navigation Bar -->
      <nav
        aria-label="Navigasi Admin Mobile"
        class="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]"
      >
        <div class="max-w-2xl mx-auto grid grid-cols-3 h-[72px] px-2">
          <a
            routerLink="/admin/dashboard"
            routerLinkActive="text-blue-600"
            #dashMob="routerLinkActive"
            class="flex flex-col items-center justify-center gap-1 rounded-xl my-1 transition-colors"
            [class.bg-blue-50]="dashMob.isActive"
            [class.text-slate-500]="!dashMob.isActive"
          >
            <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75ZM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V8.625ZM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V4.125Z"
              />
            </svg>
            <span class="text-xs font-bold">Dashboard</span>
          </a>

          <a
            routerLink="/admin/riwayat"
            routerLinkActive="text-blue-600"
            #histMob="routerLinkActive"
            class="flex flex-col items-center justify-center gap-1 rounded-xl my-1 transition-colors"
            [class.bg-blue-50]="histMob.isActive"
            [class.text-slate-500]="!histMob.isActive"
          >
            <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
              />
            </svg>
            <span class="text-xs font-bold">Riwayat</span>
          </a>

          <a
            routerLink="/admin/menu"
            routerLinkActive="text-blue-600"
            #menuMob="routerLinkActive"
            class="flex flex-col items-center justify-center gap-1 rounded-xl my-1 transition-colors"
            [class.bg-blue-50]="menuMob.isActive"
            [class.text-slate-500]="!menuMob.isActive"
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
export class AdminLayoutComponent {
  readonly authService = inject(AuthService);

  logout(): void {
    this.authService.logout().subscribe();
  }
}
