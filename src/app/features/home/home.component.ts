import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ProductService } from '../../core/services/product.service';
import { ProductListItem } from '../../core/models/models';
import { ProductCardComponent } from '../../shared/components/product-card/product-card.component';

/**
 * Rebuilt from the theme's actual "Fashion" (clothing store) homepage - hero-banner-two,
 * fashion-category, and feature-two sections, using their real classes/structure so
 * fonts/sizes/colors match the Shofy demo exactly. The hero is a single static slide
 * (not a Swiper carousel - we didn't pull in the swiper dependency) using the theme's
 * own slider images (assets/img/slider/2/). Category tiles reuse the theme's real
 * tp-banner-item-2 card markup. The product grid below uses the theme's real
 * tp-product-item-2 card (see ProductCardComponent) wired to the live API instead of
 * demo JSON.
 */
@Component({
  selector: 'tfa-home',
  standalone: true,
  imports: [CommonModule, RouterLink, ProductCardComponent],
  template: `
  <main>
    <!-- hero banner (theme: hero-banner-two, single static slide) -->
    <section class="tp-slider-area p-relative z-index-1">
      <div class="tp-slider-item-2 tp-slider-height-2 p-relative grey-bg-5 d-flex align-items-end">
        <div class="tp-slider-2-shape">
          <img class="tp-slider-2-shape-1" src="assets/img/slider/2/shape/shape-1.png" alt="shape">
        </div>
        <div class="container">
          <div class="row align-items-center">
            <div class="col-xl-6 col-lg-6 col-md-6">
              <div class="tp-slider-content-2">
                <span>New Arrivals</span>
                <h3 class="tp-slider-title-2">The Clothing Collection</h3>
                <div class="tp-slider-btn-2">
                  <a routerLink="/shop" class="tp-btn tp-btn-border">Shop Collection</a>
                </div>
              </div>
            </div>
            <div class="col-xl-6 col-lg-6 col-md-6">
              <div class="tp-slider-thumb-2-wrapper p-relative">
                <div class="tp-slider-thumb-2-shape">
                  <img class="tp-slider-thumb-2-shape-1" src="assets/img/slider/2/shape/shape-2.png" alt="">
                  <img class="tp-slider-thumb-2-shape-2" src="assets/img/slider/2/shape/shape-3.png" alt="">
                </div>
                <div class="tp-slider-thumb-2 text-end">
                  <span class="tp-slider-thumb-2-gradient"></span>
                  <img src="assets/img/slider/2/slider-1.png" alt="slider-img">
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- category tiles (theme: fashion-category) -->
    <section class="tp-banner-area mt-20">
      <div class="container-fluid tp-gx-40">
        <div class="row tp-gx-20">
          @for (cat of categoryTiles; track cat.slug) {
            <div class="col-xxl col-lg-4 col-6">
              <div class="tp-banner-item-2 p-relative z-index-1 grey-bg-2 mb-20 fix">
                <div class="tp-banner-thumb-2 include-bg transition-3" [style.backgroundImage]="'url(' + cat.img + ')'"></div>
                <h3 class="tp-banner-title-2">
                  <a [routerLink]="['/shop']" [queryParams]="{category: cat.slug}">{{ cat.label }}</a>
                </h3>
                <div class="tp-banner-btn-2">
                  <a [routerLink]="['/shop']" [queryParams]="{category: cat.slug}" class="tp-btn tp-btn-border tp-btn-border-sm">
                    Shop Now
                    <svg width="17" height="15" viewBox="0 0 17 15" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M16 7.49988L1 7.49988" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                      <path d="M9.9502 1.47554L16.0002 7.49954L9.9502 13.5245" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                  </a>
                </div>
              </div>
            </div>
          }
        </div>
      </div>
    </section>

    <!-- product grid (theme: fashion-all-products section wrapper + product-item-two cards) -->
    <section class="tp-product-area pb-90 pt-95">
      <div class="container">
        <div class="row">
          <div class="col-xl-12">
            <div class="tp-section-title-wrapper-2 text-center mb-35">
              <span class="tp-section-title-pre-2">Fresh Arrivals</span>
              <h3 class="tp-section-title-2">Customer Favorite Style Product</h3>
            </div>
          </div>
        </div>
        <div class="row">
          @for (p of products(); track p.id) {
            <div class="col-xl-3 col-lg-4 col-md-6 col-sm-6">
              <tfa-product-card [product]="p"></tfa-product-card>
            </div>
          } @empty {
            <p class="text-muted text-center">Products will appear here once added from the admin panel.</p>
          }
        </div>
      </div>
    </section>

    <!-- trust badges (theme: feature-two, inline SVGs so no image assets needed) -->
    <section class="tp-feature-area tp-feature-border-2 pb-80">
      <div class="container">
        <div class="tp-feature-inner-2">
          <div class="row align-items-center">
            @for (f of features; track f.title) {
              <div class="col-xl-3 col-lg-3 col-md-6 col-sm-6">
                <div class="tp-feature-item-2 d-flex align-items-start">
                  <div class="tp-feature-icon-2 mr-10"><i class="bi {{f.icon}} fs-3"></i></div>
                  <div class="tp-feature-content-2">
                    <h3 class="tp-feature-title-2">{{ f.title }}</h3>
                    <p>{{ f.subtitle }}</p>
                  </div>
                </div>
              </div>
            }
          </div>
        </div>
      </div>
    </section>
  </main>
  `
})
export class HomeComponent implements OnInit {
  private productService = inject(ProductService);

  products = signal<ProductListItem[]>([]);
  placeholderImg = 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=600&q=80';

  categoryTiles = [
    { slug: 'men', label: 'Men', img: 'https://images.unsplash.com/photo-1516257984-b1b4d707412e?w=500&q=80' },
    { slug: 'women', label: 'Women', img: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=500&q=80' },
    { slug: 'kids', label: 'Kids', img: 'https://images.unsplash.com/photo-1522771930-78848d9293e8?w=500&q=80' },
    { slug: 'unisex', label: 'Unisex', img: 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=500&q=80' },
    { slug: 'accessories', label: 'Accessories', img: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=500&q=80' }
  ];

  features = [
    { icon: 'bi-truck', title: 'Free Delivery', subtitle: 'Orders from all item' },
    { icon: 'bi-arrow-repeat', title: 'Return & Refund', subtitle: 'Money back guarantee' },
    { icon: 'bi-shield-check', title: 'Secure Payment', subtitle: 'UPI, cards & more via Razorpay' },
    { icon: 'bi-headset', title: 'Support 24/7', subtitle: 'Contact us any time' }
  ];

  ngOnInit(): void {
    this.productService.list({ page: 1 }).subscribe((items) => this.products.set(items.slice(0, 8)));
  }
}
