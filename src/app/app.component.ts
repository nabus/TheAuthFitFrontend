import { Component, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs/operators';
import { NavbarComponent } from './shared/components/navbar/navbar.component';
import { FooterComponent } from './shared/components/footer/footer.component';
import { BackButtonComponent } from './shared/components/back-button/back-button.component';
import { ScrollTopButtonComponent } from './shared/components/scroll-top-button/scroll-top-button.component';
import { ChatWidgetComponent } from './shared/components/chat-widget/chat-widget.component';
import { ReferralService } from './core/services/referral.service';
import { AuthService } from './core/services/auth.service';
import { WishlistService } from './core/services/wishlist.service';

@Component({
  selector: 'tfa-root',
  standalone: true,
  imports: [RouterOutlet, NavbarComponent, FooterComponent, BackButtonComponent, ScrollTopButtonComponent, ChatWidgetComponent],
  template: `
    @if (!isAdminRoute()) {
      <tfa-navbar></tfa-navbar>
    }
    <router-outlet></router-outlet>
    @if (!isAdminRoute()) {
      <tfa-footer></tfa-footer>
      <tfa-back-button></tfa-back-button>
      <tfa-scroll-top-button></tfa-scroll-top-button>
      <tfa-chat-widget></tfa-chat-widget>
    }
  `
})
export class AppComponent {
  // Injecting (not just importing) ReferralService forces Angular to construct it here,
  // so any ?ref= code in the URL is captured into localStorage as soon as the app loads -
  // before the shopper ever reaches checkout.
  private referral = inject(ReferralService);
  private auth = inject(AuthService);
  private wishlist = inject(WishlistService);
  private router = inject(Router);

  // The admin area (AdminShellComponent) has its own sidebar/header, so the public storefront
  // chrome (navbar, footer, back-to-top, back button) would just overlap it - hide all of that
  // on every /secure-admin/* route, admin login included.
  isAdminRoute = signal(this.router.url.startsWith('/secure-admin'));

  constructor() {
    // A page refresh (or opening the app with an existing session) doesn't go through
    // login.component/signup.component, so the id set needs warming here too.
    if (this.auth.isLoggedIn()) this.wishlist.loadIds();

    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe((e) => {
      this.isAdminRoute.set((e as NavigationEnd).urlAfterRedirects.startsWith('/secure-admin'));
    });
  }
}
