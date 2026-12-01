import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from './shared/components/navbar/navbar.component';
import { FooterComponent } from './shared/components/footer/footer.component';
import { ReferralService } from './core/services/referral.service';

@Component({
  selector: 'tfa-root',
  standalone: true,
  imports: [RouterOutlet, NavbarComponent, FooterComponent],
  template: `
    <tfa-navbar></tfa-navbar>
    <router-outlet></router-outlet>
    <tfa-footer></tfa-footer>
  `
})
export class AppComponent {
  // Injecting (not just importing) ReferralService forces Angular to construct it here,
  // so any ?ref= code in the URL is captured into localStorage as soon as the app loads -
  // before the shopper ever reaches checkout.
  private referral = inject(ReferralService);
}
