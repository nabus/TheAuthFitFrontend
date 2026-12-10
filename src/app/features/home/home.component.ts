import { Component, OnInit, OnDestroy, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ProductService } from '../../core/services/product.service';
import { ProductListItem } from '../../core/models/models';
import { ProductCardComponent, ProductCardSkeletonComponent } from '../../shared/components/product-card/product-card.component';
import { RecentlyViewedComponent } from '../../shared/components/recently-viewed/recently-viewed.component';

/**
 * A deliberately quieter home page than the stock Shofy demo: a left-aligned editorial
 * hero instead of a centered slider-with-cutout, a horizontal category strip instead of
 * boxed banner tiles, and a plain product grid with no shadows or badges beyond what's
 * functional (out-of-stock). Uses its own scoped styles rather than the theme's slider
 * and banner title classes, so this page can read as its own considered layout
 * rather than a reskinned template section.
 */
@Component({
  selector: 'tfa-home',
  standalone: true,
  imports: [CommonModule, RouterLink, ProductCardComponent, ProductCardSkeletonComponent, RecentlyViewedComponent],
  template: `
  <main>
    <section class="tfa-hero">
      @for (img of heroImages; track img; let i = $index) {
        <div class="tfa-hero-media" [class.is-active]="i === activeSlide()" [style.backgroundImage]="'url(' + img + ')'"></div>
      }
      <div class="tfa-hero-copy">
        <p class="tfa-hero-eyebrow">Train in it</p>
        <h1 class="tfa-hero-title">Built for how<br>you train.</h1>
        <p class="tfa-hero-sub">Gym wear, sportswear and gear with fabrics that hold their shape through every rep, squat and sprint. Sizing that doesn't lie.</p>
        <a routerLink="/shop" class="tfa-hero-cta">Shop the edit <span aria-hidden="true">&rarr;</span></a>
      </div>
      @if (heroImages.length > 1) {
        <div class="tfa-hero-dots">
          @for (img of heroImages; track img; let i = $index) {
            <button type="button" class="tfa-hero-dot" [class.is-active]="i === activeSlide()"
                    (click)="goToSlide(i)" [attr.aria-label]="'Go to slide ' + (i + 1)"></button>
          }
        </div>
      }
    </section>

    <section class="tfa-section tfa-section-tight">
      <h2 class="tfa-section-label">Shop by category<span class="tfa-section-rule"></span></h2>
      <div class="tfa-category-strip">
        @for (cat of categoryTiles; track cat.slug) {
          <a [routerLink]="['/shop']" [queryParams]="tileQueryParams(cat)" class="tfa-category-tile">
            <div class="tfa-category-img">
              <div class="tfa-category-img-bg" [style.backgroundImage]="'url(' + cat.img + ')'"></div>
              <span class="tfa-category-label">{{ cat.label }}</span>
            </div>
          </a>
        }
      </div>
    </section>

    <section class="tfa-section">
      <div class="tfa-section-head">
        <h2 class="tfa-section-label">New arrivals<span class="tfa-section-rule tfa-section-rule-left"></span></h2>
        <a routerLink="/shop" class="tfa-text-link">View all <span aria-hidden="true">&rarr;</span></a>
      </div>
      <div class="row g-3 g-sm-4">
        @if (loadingProducts()) {
          @for (i of skeletonSlots; track i) {
            <div class="col-xl-2 col-lg-3 col-md-4 col-sm-6 col-6">
              <tfa-product-card-skeleton></tfa-product-card-skeleton>
            </div>
          }
        } @else {
          @for (p of products(); track p.id) {
            <div class="col-xl-2 col-lg-3 col-md-4 col-sm-6 col-6">
              <tfa-product-card [product]="p"></tfa-product-card>
            </div>
          } @empty {
            <p class="text-muted">Products will appear here once added from the admin panel.</p>
          }
        }
      </div>
    </section>

    <section class="tfa-refer-banner">
      <div class="tfa-refer-inner">
        <i class="bi bi-gift tfa-refer-icon"></i>
        <div class="tfa-refer-copy">
          <h2>Earn 5% on every friend's order</h2>
          <p>Share your code. Once their order's delivered and the return window closes, the commission is yours.</p>
        </div>
        <a routerLink="/account/refer" class="tfa-refer-cta">Get your referral link <span aria-hidden="true">&rarr;</span></a>
      </div>
    </section>

    <section class="tfa-trust-strip">
      @for (f of features; track f.title) {
        <div class="tfa-trust-item">
          <i class="bi {{f.icon}}"></i>
          <div>
            <strong>{{ f.title }}</strong>
            <span>{{ f.subtitle }}</span>
          </div>
        </div>
      }
    </section>

    <section class="tfa-section">
      <tfa-recently-viewed></tfa-recently-viewed>
    </section>
  </main>
  `,
  styles: [`
    /* Short enough that "Shop by category" lands within the first screen on common desktop
       heights, rather than requiring a scroll just to see it. */
    .tfa-hero {
      position: relative;
      min-height: 46vh;
      display: flex;
      align-items: flex-end;
      padding: 2rem clamp(1.5rem, 5vw, 5rem);
      overflow: hidden;
    }
    /* Every slide is stacked in the same spot and crossfades via opacity - simpler and
       smoother than swapping backgroundImage on one element (which pops rather than
       fades), and needs no external carousel library. */
    .tfa-hero-media {
      position: absolute; inset: 0;
      background-size: cover;
      background-position: center 30%;
      opacity: 0;
      transition: opacity 1s ease;
    }
    .tfa-hero-media.is-active { opacity: 1; }
    .tfa-hero-media::after {
      content: '';
      position: absolute; inset: 0;
      background: linear-gradient(0deg, rgba(10,10,9,0.88) 0%, rgba(10,10,9,0.62) 45%, rgba(10,10,9,0.18) 78%, rgba(10,10,9,0) 100%);
    }
    .tfa-hero-copy { position: relative; z-index: 1; max-width: 32rem; color: #fff; }
    .tfa-hero-dots {
      position: absolute;
      right: clamp(1.5rem, 5vw, 5rem);
      bottom: 1.5rem;
      z-index: 1;
      display: flex;
      gap: 0.5rem;
    }
    .tfa-hero-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      border: 1.5px solid rgba(255, 255, 255, 0.7);
      background: transparent;
      padding: 0;
      cursor: pointer;
      transition: background 0.2s ease, transform 0.2s ease;
    }
    .tfa-hero-dot.is-active { background: #fff; transform: scale(1.15); }
    .tfa-hero-eyebrow {
      font-size: 0.875rem;
      color: #fff;
      opacity: 0.85;
      margin-bottom: 0.75rem;
      font-weight: 500;
      text-shadow: 0 1px 8px rgba(0,0,0,0.45);
    }
    .tfa-hero-title {
      font-size: clamp(2.2rem, 4.5vw, 3.4rem);
      line-height: 1.08;
      font-weight: 600;
      margin-bottom: 1rem;
      letter-spacing: -0.02em;
      text-shadow: 0 2px 16px rgba(0,0,0,0.4);
    }
    .tfa-hero-sub {
      font-size: 1.05rem;
      line-height: 1.5;
      color: rgba(255,255,255,0.9);
      margin-bottom: 1.75rem;
      max-width: 28rem;
      text-shadow: 0 1px 10px rgba(0,0,0,0.4);
    }
    .tfa-hero-cta {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      background: #fff;
      color: var(--tfa-ink, #1C1B17);
      padding: 0.85rem 1.5rem;
      font-weight: 600;
      text-decoration: none;
      transition: gap .2s ease;
    }
    .tfa-hero-cta:hover { gap: 0.8rem; color: var(--tfa-ink, #1C1B17); }

    .tfa-section { padding: 4rem clamp(1.5rem, 5vw, 5rem) 0; max-width: 1440px; margin: 0 auto; }
    /* Just the category section right under the hero - the hero's own bottom padding
       already provides separation, so this section doesn't need its own full 4rem on top
       of that; the gap above "New arrivals" further down is untouched. */
    .tfa-section-tight { padding-top: 1.5rem; }
    /* Center the heading and the (narrower, capped-width) tile strip within the full-width
       section, rather than them sitting flush left against the much wider page. */
    .tfa-section-tight .tfa-section-label { text-align: center; }
    .tfa-section-tight .tfa-category-strip { margin: 0 auto; }
    .tfa-section-head { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 2rem; }
    .tfa-section-head .tfa-text-link { margin-top: 0.3rem; }
    .tfa-section-label {
      font-size: 1.6rem;
      font-weight: 600;
      letter-spacing: -0.01em;
      margin-bottom: 2rem;
    }
    .tfa-section-head .tfa-section-label { margin-bottom: 0; }
    /* A small structural mark under the category heading - not decoration for its own
       sake, but a deliberate divider echoing the hero CTA's underline-on-hover motif,
       giving the section a settled, designed anchor rather than a bare heading. */
    .tfa-section-rule {
      display: block;
      width: 42px;
      height: 2px;
      background: var(--tfa-moss, #4A5A3F);
      margin: 0.65rem auto 0;
    }
    /* "New arrivals" sits in a left-aligned header row (not the centered category
       section), so its rule hugs the left edge under the text instead of centering. */
    .tfa-section-rule-left { margin: 0.65rem 0 0; }
    .tfa-text-link {
      font-size: 0.95rem;
      font-weight: 500;
      color: var(--tfa-moss, #4A5A3F);
      text-decoration: none;
      display: inline-flex; align-items: center; gap: 0.35rem;
    }
    .tfa-text-link:hover { gap: 0.55rem; color: var(--tfa-moss, #4A5A3F); }

    /* These are just category links, not a product showcase - a tall 3/4 portrait crop at
       full section width made them read as oversized hero images. Capping the strip's
       width and shrinking the crop to a square keeps 5 tiles across but noticeably
       smaller, so the section reads as quick navigation rather than a second gallery. */
    .tfa-category-strip {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 0.85rem;
      max-width: 760px;
    }
    .tfa-category-tile { text-decoration: none; color: var(--tfa-ink, #1C1B17); display: block; }
    /* Editorial overlay treatment instead of thumbnail-plus-caption: the label sits on the
       photo itself over a soft gradient, and the photo gets a slow, contained zoom on
       hover - reads as a considered boutique detail rather than a generic hover-card
       effect, and keeps the tile's footprint compact since there's no separate text row. */
    .tfa-category-img {
      position: relative;
      aspect-ratio: 1 / 1;
      border-radius: 8px;
      overflow: hidden;
    }
    .tfa-category-img-bg {
      position: absolute;
      inset: 0;
      background-size: cover;
      background-position: center;
      transition: transform 0.45s ease;
    }
    .tfa-category-tile:hover .tfa-category-img-bg { transform: scale(1.07); }
    .tfa-category-img::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(0deg, rgba(10, 10, 9, 0.62) 0%, rgba(10, 10, 9, 0.1) 42%, transparent 65%);
      pointer-events: none;
    }
    .tfa-category-label {
      position: absolute;
      left: 0.65rem;
      bottom: 0.55rem;
      z-index: 1;
      color: #fff;
      font-weight: 500;
      font-size: 0.82rem;
      text-shadow: 0 1px 6px rgba(0, 0, 0, 0.35);
    }

    /* Full-bleed ink band so it reads as a distinct, deliberate stop between browsing
       sections rather than another white card - the one place on this page that breaks
       from the paper background, which is exactly why it draws the eye here. */
    .tfa-refer-banner {
      background: var(--tfa-ink, #1C1B17);
      color: #fff;
      margin-top: 4rem;
    }
    .tfa-refer-inner {
      max-width: 1440px;
      margin: 0 auto;
      padding: 2.25rem clamp(1.5rem, 5vw, 5rem);
      display: flex;
      align-items: center;
      gap: 1.5rem;
    }
    .tfa-refer-icon {
      font-size: 1.6rem;
      color: var(--tfa-moss-light, #74876A);
      flex: 0 0 auto;
    }
    .tfa-refer-copy { flex: 1 1 auto; min-width: 0; }
    /* The theme sets an explicit color on every h1-h6 globally (main.css), which wins over
       this banner's own inherited white text since a direct declaration always beats
       inheritance, whatever the specificity - hence the heading needs its own color here. */
    .tfa-refer-copy h2 {
      color: #fff;
      font-size: 1.15rem;
      font-weight: 600;
      margin-bottom: 0.25rem;
    }
    .tfa-refer-copy p {
      font-size: 0.9rem;
      color: rgba(255, 255, 255, 0.72);
      margin-bottom: 0;
      max-width: 34rem;
    }
    .tfa-refer-cta {
      flex: 0 0 auto;
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      background: #fff;
      color: var(--tfa-ink, #1C1B17);
      padding: 0.75rem 1.35rem;
      font-weight: 600;
      font-size: 0.9rem;
      text-decoration: none;
      white-space: nowrap;
      transition: gap .2s ease;
    }
    .tfa-refer-cta:hover { gap: 0.7rem; color: var(--tfa-ink, #1C1B17); }

    .tfa-trust-strip {
      max-width: 1440px;
      margin: 4rem auto 0;
      padding: 2rem clamp(1.5rem, 5vw, 5rem);
      border-top: 1px solid var(--tfa-line, #D9D3C5);
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 1.5rem;
    }
    .tfa-trust-item { display: flex; align-items: center; gap: 0.85rem; }
    .tfa-trust-item i { font-size: 1.3rem; color: var(--tfa-moss, #4A5A3F); }
    .tfa-trust-item div { display: flex; flex-direction: column; font-size: 0.875rem; }
    .tfa-trust-item strong { font-weight: 600; }
    .tfa-trust-item span { color: #6b6a63; }

    @media (max-width: 991px) {
      .tfa-category-strip { grid-template-columns: repeat(3, 1fr); }
      .tfa-trust-strip { grid-template-columns: repeat(2, 1fr); }
    }
    @media (max-width: 575px) {
      .tfa-category-strip { grid-template-columns: repeat(2, 1fr); }
      .tfa-trust-strip { grid-template-columns: 1fr; }
      .tfa-refer-inner { flex-wrap: wrap; }
      .tfa-refer-cta { width: 100%; justify-content: center; }
      /* 60vh on a phone leaves a lot of mostly-plain sky/background showing above the
         subject before the text even starts - a shorter section plus a tighter crop
         (more of the image's vertical range cut off at the top) gets to the actual
         photo and copy sooner instead of a long quiet run-up. */
      .tfa-hero { min-height: 42vh; padding: 1.25rem 1.25rem 1.75rem; }
      .tfa-hero-media { background-position: center 15%; }
    }
  `]
})
export class HomeComponent implements OnInit, OnDestroy {
  private productService = inject(ProductService);

  products = signal<ProductListItem[]>([]);
  loadingProducts = signal(true);
  // 12 matches the slice below, so the skeleton grid fills the same number of complete
  // rows as the real one across every breakpoint (6/4/3/2 columns).
  readonly skeletonSlots = Array.from({ length: 12 }, (_, i) => i);

  heroImages = [
    'https://images.unsplash.com/photo-1761946356399-8335dbdce394?w=1600&q=80',
    'https://images.unsplash.com/photo-1626444231642-6bd985bca16a?w=1600&q=80',
    'https://images.unsplash.com/photo-1623874106686-5be2b325c8f1?w=1600&q=80'
  ];
  activeSlide = signal(0);
  private slideTimer: ReturnType<typeof setInterval> | undefined;

  // Leads with the new product-TYPE categories (the gym/sportswear pivot's focus), then the
  // existing demographic ones - these are two independent filter dimensions, not a parent/child
  // hierarchy (a product can be tagged "Men" + "Gym Wear" at once), see
  // migration 028_gym_sportswear_categories.sql and ProductsController.FilterByCategoryAndSearch.
  // `param` picks which query param this tile links with - 'type' for the 4 product-type tiles,
  // 'category' for the demographic ones - see tileQueryParams() below, used by the [queryParams]
  // binding above (an Angular template expression can't use a computed property key like
  // {[cat.param]: cat.slug} directly - NG5002 "Parser Error" at build time - so that object is
  // built in real TypeScript here instead).
  categoryTiles = [
    { slug: 'gym-wear', label: 'Gym Wear', param: 'type', img: 'https://images.unsplash.com/photo-1761946356399-8335dbdce394?w=500&q=80' },
    { slug: 'sportswear', label: 'Sportswear', param: 'type', img: 'https://images.unsplash.com/photo-1597076545399-91a3ff0e71b3?w=500&q=80' },
    { slug: 'yoga', label: 'Yoga', param: 'type', img: 'https://images.unsplash.com/photo-1626444231642-6bd985bca16a?w=500&q=80' },
    { slug: 'gear-accessories', label: 'Gear & Accessories', param: 'type', img: 'https://images.unsplash.com/photo-1623874106686-5be2b325c8f1?w=500&q=80' },
    { slug: 'men', label: 'Men', param: 'category', img: 'https://images.unsplash.com/photo-1516257984-b1b4d707412e?w=500&q=80' },
    { slug: 'women', label: 'Women', param: 'category', img: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=500&q=80' },
    { slug: 'unisex', label: 'Unisex', param: 'category', img: 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=500&q=80' },
    { slug: 'accessories', label: 'Accessories', param: 'category', img: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=500&q=80' }
  ];

  tileQueryParams(cat: { slug: string; param: string }): Record<string, string> {
    return { [cat.param]: cat.slug };
  }

  features = [
    { icon: 'bi-truck', title: 'Free delivery', subtitle: 'On every order' },
    { icon: 'bi-arrow-repeat', title: 'Easy returns', subtitle: '7-day window' },
    { icon: 'bi-shield-check', title: 'Secure payment', subtitle: 'UPI, cards & more' },
    { icon: 'bi-headset', title: 'Here to help', subtitle: 'Support any time' }
  ];

  ngOnInit(): void {
    // 12 divides evenly across every breakpoint's column count (6/4/3/2 per row), so the
    // grid always fills complete rows instead of leaving a ragged partial one.
    this.productService.list({ page: 1 }).subscribe({
      next: (items) => { this.products.set(items.slice(0, 12)); this.loadingProducts.set(false); },
      error: () => this.loadingProducts.set(false)
    });
    this.startAutoAdvance();
  }

  ngOnDestroy(): void {
    clearInterval(this.slideTimer);
  }

  private startAutoAdvance(): void {
    clearInterval(this.slideTimer);
    if (this.heroImages.length <= 1) return;
    this.slideTimer = setInterval(() => {
      this.activeSlide.update((i) => (i + 1) % this.heroImages.length);
    }, 5000);
  }

  /// Manual selection also resets the auto-advance timer, so picking a slide doesn't get
  /// immediately overridden by the next scheduled tick a moment later.
  goToSlide(i: number): void {
    this.activeSlide.set(i);
    this.startAutoAdvance();
  }
}
