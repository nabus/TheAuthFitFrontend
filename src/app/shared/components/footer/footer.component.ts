import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { NewsletterService } from '../../../core/services/newsletter.service';

@Component({
    selector: 'tfa-footer',
    standalone: true,
    imports: [RouterLink, CommonModule, FormsModule],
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
                <p class="tp-footer-desc">Gym wear, sportswear and gear built for how you actually train - fits that hold up, rep after rep.</p>
              </div>
            </div>
            <div class="col-lg-2 col-md-6">
              <div class="tp-footer-widget mb-50">
                <h4 class="tp-footer-widget-title">Shop</h4>
                <div class="tp-footer-widget-content">
                  <ul class="list-unstyled">
                    <li><a routerLink="/shop" [queryParams]="{category:'men'}">Men</a></li>
                    <li><a routerLink="/shop" [queryParams]="{category:'women'}">Women</a></li>
                    <li><a routerLink="/shop" [queryParams]="{category:'unisex'}">Unisex</a></li>
                    <li><a routerLink="/shop" [queryParams]="{category:'accessories'}">Accessories</a></li>
                    <li><a routerLink="/blog">Journal</a></li>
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
                    <li><a routerLink="/gift-cards">Gift cards</a></li>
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
                <p class="small mb-2">Get early access to new drops and offers.</p>
                @if (subscribeMessage()) {
                  <p class="small" [class.text-success]="!subscribeError()" [class.text-danger]="subscribeError()">{{ subscribeMessage() }}</p>
                } @else {
                  <form class="tfa-newsletter-form d-flex gap-2 mb-2" (ngSubmit)="subscribe()">
                    <input type="email" class="form-control form-control-sm" placeholder="Email address" required
                           [(ngModel)]="subscribeEmail" name="subscribeEmail" />
                    <button type="submit" class="btn btn-sm btn-dark text-nowrap" [disabled]="subscribing()">
                      {{ subscribing() ? '...' : 'Join' }}
                    </button>
                  </form>
                }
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
                <p class="tfa-origin-badge mb-2">
                  <svg class="tfa-origin-flag" width="18" height="12" viewBox="0 0 18 12" aria-hidden="true">
                    <rect width="18" height="4" fill="#FF9933" />
                    <rect width="18" height="4" y="4" fill="#FFFFFF" />
                    <rect width="18" height="4" y="8" fill="#138808" />
                    <circle cx="9" cy="6" r="1.4" fill="none" stroke="#000080" stroke-width="0.3" />
                  </svg>
                  Proudly Made in India
                </p>
                <p class="tp-footer-copyright mb-0">&copy; {{ year }} The Auth Fit (TFA). All rights reserved.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </footer>
  `,
  styles: [`
    /* Bootstrap's form-control-sm/btn-sm classes alone don't shrink this - the theme's own
       global .form-control/.btn CSS (sized for the larger checkout/account fields elsewhere
       on the site) wins on specificity, so this stayed as tall as a full-size field despite
       the "-sm" classes. !important here is deliberate, to guarantee this one footer form
       stays compact regardless of what the theme's own stylesheet does elsewhere. */
    .tfa-newsletter-form input,
    .tfa-newsletter-form button {
      height: 36px !important;
      min-height: 36px !important;
      padding-top: 0 !important;
      padding-bottom: 0 !important;
      font-size: 0.85rem !important;
      line-height: 1 !important;
    }
    /* Small origin badge above the copyright line, not a full-width banner like a top-of-page
       announcement bar would be - this sits inside the existing footer-bottom row instead of
       adding a new full-bleed strip, so it reads as a footer credential rather than a promo. */
    /* A real SVG flag instead of the 🇮🇳 emoji - the emoji's two-letter Unicode fallback
       ("IN") is what actually renders on Windows (and some other platforms/fonts that don't
       ship flag glyphs), which this uppercase badge was turning into a stray "IN" before the
       rest of the text - an SVG renders identically everywhere. */
    .tfa-origin-flag {
      vertical-align: -1px;
      margin-right: 6px;
      border-radius: 1px;
    }
    .tfa-origin-badge {
      color: var(--tfa-moss, #4A5A3F);
      font-size: 0.78rem;
      font-weight: 600;
      letter-spacing: 1.5px;
      text-transform: uppercase;
    }
  `]
})
export class FooterComponent {
    auth = inject(AuthService);
    private newsletter = inject(NewsletterService);
    year = new Date().getFullYear();

    subscribeEmail = '';
    subscribing = signal(false);
    subscribeMessage = signal('');
    subscribeError = signal(false);

    subscribe(): void {
        if (!this.subscribeEmail.trim()) return;
        this.subscribing.set(true);
        this.newsletter.subscribe(this.subscribeEmail.trim()).subscribe({
            next: (r) => { this.subscribing.set(false); this.subscribeError.set(false); this.subscribeMessage.set(r.message); },
            error: (err) => { this.subscribing.set(false); this.subscribeError.set(true); this.subscribeMessage.set(err?.error?.message ?? 'Could not subscribe right now.'); }
        });
    }
}