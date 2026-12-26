import { Component } from '@angular/core';
import { KasirMenuComponent } from '../../kasir/tabs/kasir-menu.component';

@Component({
  selector: 'app-admin-menu',
  imports: [KasirMenuComponent],
  template: `
    <div class="lg:px-2">
      <app-kasir-menu [showUpdatedDate]="true" />
    </div>
  `,
})
export class AdminMenuComponent {}
