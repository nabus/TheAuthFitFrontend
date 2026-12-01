import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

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
                  <span class="fw-bold fs-4" style="font-family: var(--tp-ff-heading);">THE AUTH FIT</span>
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
            <div class="col-lg-3 col-md-6">
              <div class="tp-footer-widget mb-50">
                <h4 class="tp-footer-widget-title">My Account</h4>
                <div class="tp-footer-widget-content">
                  <ul class="list-unstyled">
                    <li><a routerLink="/account">Order history</a></li>
                    <li><a routerLink="/returns">Returns</a></li>
                    <li><a routerLink="/cart">Your bag</a></li>
                    <li><a routerLink="/login">Sign in</a></li>
                  </ul>
                </div>
              </div>
            </div>
            <div class="col-lg-3 col-md-6">
              <div class="tp-footer-widget mb-50">
                <h4 class="tp-footer-widget-title">Stay in touch</h4>
                <p class="small">Order confirmations are sent to your email and phone via SMS - no spam, just updates.</p>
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
    year = new Date().getFullYear();
}