import { Component, OnInit, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { CartService } from '../../../core/services/cart.service';
import { AuthService } from '../../../core/services/auth.service';

/**
 * Rebuilt from the theme's real header-two component markup/classes (tp-header-area,
 * tp-header-bottom-2, tp-header-action-*, etc.) so fonts/sizes/spacing match the Shofy
 * demo exactly - no custom classes invented here. Wishlist/compare icons are dropped
 * (those features were cut), and the mobile hamburger opens a plain Bootstrap collapse
 * instead of the theme's own offcanvas service, to avoid pulling in the theme's separate
 * mobile-menu JS module for one interaction. Deliberately has no link to /secure-admin.
 */
@Component({
  selector: 'tfa-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  template: `
  <header>
    <div class="tp-header-area tp-header-height tp-header-style-primary">
      <div id="header-sticky" class="tp-header-bottom-2 tp-header-sticky">
        <div class="container">
          <div class="tp-mega-menu-wrapper p-relative">
            <div class="row align-items-center">
              <div class="col-xl-2 col-lg-4 col-md-4 col-sm-4 col-6">
                <div class="logo">
                  <a routerLink="/">
                    <span class="fw-bold fs-4" style="font-family: var(--tp-ff-heading);">THE AUTH FIT</span>
                  </a>
                </div>
              </div>
              <div class="col-xl-6 d-none d-xl-block">
                <div class="main-menu menu-style-2">
                  <nav class="tp-main-menu-content">
                    <ul>
                      <li><a routerLink="/shop" routerLinkActive="active">Shop</a></li>
                      <li><a routerLink="/shop" [queryParams]="{category:'men'}">Men</a></li>
                      <li><a routerLink="/shop" [queryParams]="{category:'women'}">Women</a></li>
                      <li><a routerLink="/shop" [queryParams]="{category:'kids'}">Kids</a></li>
                      <li><a routerLink="/shop" [queryParams]="{category:'unisex'}">Unisex</a></li>
                      <li><a routerLink="/shop" [queryParams]="{category:'accessories'}">Accessories</a></li>
                    </ul>
                  </nav>
                </div>
              </div>
              <div class="col-xl-4 col-lg-8 col-md-8 col-sm-8 col-6">
                <div class="tp-header-bottom-right d-flex align-items-center justify-content-end pl-30">
                  <div class="tp-header-action d-flex align-items-center ml-30">
                    <div class="tp-header-action-item">
                      <a routerLink="/cart" class="tp-header-action-btn">
                        <svg width="21" height="22" viewBox="0 0 21 22" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <path fill-rule="evenodd" clip-rule="evenodd" d="M6.48626 20.5H14.8341C17.9004 20.5 20.2528 19.3924 19.5847 14.9348L18.8066 8.89359C18.3947 6.66934 16.976 5.81808 15.7311 5.81808H5.55262C4.28946 5.81808 2.95308 6.73341 2.4771 8.89359L1.69907 14.9348C1.13157 18.889 3.4199 20.5 6.48626 20.5Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                          <path d="M6.34902 5.5984C6.34902 3.21232 8.28331 1.27803 10.6694 1.27803V1.27803C11.8184 1.27316 12.922 1.72619 13.7362 2.53695C14.5504 3.3477 15.0081 4.44939 15.0081 5.5984V5.5984" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                        @if (cart.itemCount() > 0) {
                          <span class="tp-header-action-badge">{{ cart.itemCount() }}</span>
                        }
                      </a>
                    </div>
                    <div class="tp-header-action-item">
                      @if (auth.isLoggedIn()) {
                        <a routerLink="/account" class="tp-header-action-btn"><i class="bi bi-person-circle fs-5"></i></a>
                      } @else {
                        <a routerLink="/login" class="tp-btn tp-btn-2">Sign in</a>
                      }
                    </div>
                    <div class="tp-header-action-item tp-header-hamburger mr-20 d-xl-none">
                      <button type="button" class="tp-offcanvas-open-btn" data-bs-toggle="collapse" data-bs-target="#tfaMobileMenu">
                        <svg xmlns="http://www.w3.org/2000/svg" width="30" height="16" viewBox="0 0 30 16">
                          <rect x="10" width="20" height="2" fill="currentColor"/>
                          <rect x="5" y="7" width="25" height="2" fill="currentColor"/>
                          <rect x="10" y="14" width="20" height="2" fill="currentColor"/>
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div class="collapse d-xl-none mt-3" id="tfaMobileMenu">
              <ul class="list-unstyled">
                <li class="mb-2"><a routerLink="/shop">Shop</a></li>
                <li class="mb-2"><a routerLink="/shop" [queryParams]="{category:'men'}">Men</a></li>
                <li class="mb-2"><a routerLink="/shop" [queryParams]="{category:'women'}">Women</a></li>
                <li class="mb-2"><a routerLink="/shop" [queryParams]="{category:'kids'}">Kids</a></li>
                <li class="mb-2"><a routerLink="/shop" [queryParams]="{category:'unisex'}">Unisex</a></li>
                <li class="mb-2"><a routerLink="/shop" [queryParams]="{category:'accessories'}">Accessories</a></li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  </header>
  `
})
export class NavbarComponent implements OnInit {
  cart = inject(CartService);
  auth = inject(AuthService);

  ngOnInit(): void {
    this.cart.refresh().subscribe();
  }
}
