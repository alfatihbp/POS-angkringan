import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/guards/role.guard';
import { AdminLayoutComponent } from './features/admin/admin-layout.component';
import { AdminDashboardComponent } from './features/admin/pages/admin-dashboard.component';
import { AdminMenuComponent } from './features/admin/pages/admin-menu.component';
import { AdminRiwayatComponent } from './features/admin/pages/admin-riwayat.component';
import { LoginComponent } from './features/auth/login.component';
import { KasirLayoutComponent } from './features/kasir/kasir-layout.component';
import { KasirKasbonComponent } from './features/kasir/tabs/kasir-kasbon.component';
import { KasirMenuComponent } from './features/kasir/tabs/kasir-menu.component';
import { KasirPengeluaranComponent } from './features/kasir/tabs/kasir-pengeluaran.component';
import { KasirPosComponent } from './features/kasir/tabs/kasir-pos.component';

export const routes: Routes = [
  {
    path: 'login',
    component: LoginComponent,
    canActivate: [guestGuard],
  },
  {
    path: 'kasir',
    component: KasirLayoutComponent,
    canActivate: [authGuard, roleGuard('kasir', 'admin')],
    children: [
      {
        path: '',
        component: KasirPosComponent,
      },
      {
        path: 'kasbon',
        component: KasirKasbonComponent,
      },
      {
        path: 'pengeluaran',
        component: KasirPengeluaranComponent,
      },
      {
        path: 'menu',
        component: KasirMenuComponent,
      },
    ],
  },
  {
    path: 'admin',
    component: AdminLayoutComponent,
    canActivate: [authGuard, roleGuard('admin')],
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'dashboard',
      },
      {
        path: 'dashboard',
        component: AdminDashboardComponent,
      },
      {
        path: 'riwayat',
        component: AdminRiwayatComponent,
      },
      {
        path: 'menu',
        component: AdminMenuComponent,
      },
    ],
  },
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'login',
  },
  {
    path: '**',
    redirectTo: 'login',
  },
];
