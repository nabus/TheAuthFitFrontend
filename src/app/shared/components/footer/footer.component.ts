import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
    selector: 'tfa-footer',
    standalone: true,
    imports: [RouterLink],
    template: `
  <footer>
    <div class="tp-footer-area tp-footer-style-2" data-bg-color="footer-bg-grey">
      <div class="tp-footer-top pt-95 pb-40">
        <div class="container">
          <div class="row">
            <div class="col-lg-4 col-md-6">
              <div class="tp-footer-widget mb-50">
                <div class="tp-footer-logo">
                  <img src="assets/brand/logo.svg" alt="The Auth Fit" style="height: 34px; width: auto;" />
                </div>
                <p class="tp-footer-desc">Authentic fits, considered pieces - quality basics with finishing that holds up.</p>
              </div>
            </div>
            <div class="col-lg-2 col-md-6">
              <div class="tp-footer-widget mb-50">
                <h4 class="tp-footer-widget-title">Shop</h4>
                <div class="tp-footer-widget-content">
                  <ul class="list-unstyled">
                    <li><a routerLink="/shop" [queryParams]="{category:'men'}">Men</a></li>
                    <li><a routerLink="/shop" [queryParams]="{category:'women'}">Women</a></li>
                    <li><a routerLink="/shop" [queryParams]="{category:'kids'}">Kids</a></li>
                    <li><a routerLink="/shop" [queryParams]="{category:'accessories'}">Accessories</a></li>
                  </ul>
                </div>
              </div>
            </div>
            <div class="col-lg-2 col-md-6">
              <div class="tp-footer-widget mb-50">
                <h4 class="tp-footer-widget-title">My Account</h4>
                <div class="tp-footer-widget-content">
                  <ul class="list-unstyled">
                    <li><a routerLink="/account">Order history</a></li>
                    <li><a routerLink="/returns">Returns</a></li>
                    <li><a routerLink="/cart">Cart</a></li>
                    @if (auth.isLoggedIn()) {
                      <li><a routerLink="/account">My account</a></li>
                    } @else {
                      <li><a routerLink="/login">Sign in</a></li>
                    }
                  </ul>
                </div>
              </div>
            </div>
            <div class="col-lg-2 col-md-6">
              <div class="tp-footer-widget mb-50">
                <h4 class="tp-footer-widget-title">Policies</h4>
                <div class="tp-footer-widget-content">
                  <ul class="list-unstyled">
                    <li><a routerLink="/shipping-policy">Shipping</a></li>
                    <li><a routerLink="/returns-policy">Returns &amp; refunds</a></li>
                    <li><a routerLink="/privacy-policy">Privacy</a></li>
                    <li><a routerLink="/terms">Terms &amp; conditions</a></li>
                    <li><a routerLink="/contact">Contact us</a></li>
                  </ul>
                </div>
              </div>
            </div>
            <div class="col-lg-2 col-md-6">
              <div class="tp-footer-widget mb-50">
                <h4 class="tp-footer-widget-title">Stay in touch</h4>
                <p class="small mb-1">Order confirmations are sent to your email and phone via SMS - no spam, just updates.</p>
                <p class="small mb-0">Need help? <a href="mailto:support&#64;theauthfit.com">support&#64;theauthfit.com</a></p>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="tp-footer-bottom">
        <div class="container">
          <div class="tp-footer-bottom-wrapper">
            <div class="row align-items-center">
              <div class="col-12 text-center">
                <p class="tp-footer-copyright mb-0">&copy; {{ year }} The Auth Fit (TFA). All rights reserved.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </footer>
  `
})
export class FooterComponent {
    auth = inject(AuthService);
    year = new Date().getFullYear();
}