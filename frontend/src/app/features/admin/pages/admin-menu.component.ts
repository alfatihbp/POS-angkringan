import { Component } from '@angular/core';
import { MenuManagerComponent } from '../../../shared/components/menu-manager/menu-manager.component';

@Component({
  selector: 'app-admin-menu',
  imports: [MenuManagerComponent],
  template: `<app-menu-manager [showUpdatedDate]="true" />`,
})
export class AdminMenuComponent {}
