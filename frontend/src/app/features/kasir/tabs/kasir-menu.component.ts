import { Component } from '@angular/core';
import { MenuManagerComponent } from '../../../shared/components/menu-manager/menu-manager.component';

@Component({
  selector: 'app-kasir-menu',
  imports: [MenuManagerComponent],
  template: `<app-menu-manager [showUpdatedDate]="false" />`,
})
export class KasirMenuComponent {}
