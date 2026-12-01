import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ProductService } from '../../core/services/product.service';
import { ProductListItem } from '../../core/models/models';
import { ProductCardComponent } from '../../shared/components/product-card/product-card.component';

const CATEGORIES = [
  { slug: 'men', label: 'Men' },
  { slug: 'women', label: 'Women' },
  { slug: 'kids', label: 'Kids' },
  { slug: 'unisex', label: 'Unisex' },
  { slug: 'accessories', label: 'Accessories' }
];

/**
 * Rebuilt from the theme's real shop-area component (tp-shop-area, tp-shop-sidebar,
 * tp-shop-widget, tp-shop-main-wrapper, tp-shop-top, etc.) so fonts/spacing match the
 * Shofy demo. Price-range and popular-brands widgets from the original demo are left out
 * of this pass (they need brand data / a range-slider dependency we haven't wired up
 * yet) - category and in-stock filters use the real widget classes and are fully live
 * against the API.
 */
@Component({
  selector: 'tfa-shop',
  standalone: true,
  imports: [CommonModule, FormsModule, ProductCardComponent],
  template: `
  <section class="tp-shop-area pb-120 pt-95">
    <div class="container">
      <div class="row">
        <div class="col-xl-3 col-lg-4">
          <div class="tp-shop-sidebar mr-10">
            <div class="tp-shop-widget mb-50">
              <h3 class="tp-shop-widget-title no-border">Categories</h3>
              <div class="tp-shop-widget-content">
                <div class="tp-shop-widget-categories">
                  <ul>
                    <li>
                      <a class="cursor-pointer" style="cursor: pointer;" [class.active]="!category()" (click)="setCategory(undefined)">
                        All
                      </a>
                    </li>
                    @for (c of categories; track c.slug) {
                      <li>
                        <a class="cursor-pointer" style="cursor: pointer;" [class.active]="category() === c.slug" (click)="setCategory(c.slug)">
                          {{ c.label }}
                        </a>
                      </li>
                    }
                  </ul>
                </div>
              </div>
            </div>

            <div class="tp-shop-widget mb-50">
              <h3 class="tp-shop-widget-title">Product Status</h3>
              <div class="tp-shop-widget-content">
                <div class="tp-shop-widget-checkbox">
                  <ul class="filter-items filter-checkbox">
                    <li class="filter-item checkbox">
                      <input type="checkbox" id="in-stock-only" [(ngModel)]="inStockOnly" (ngModelChange)="fetch()" />
                      <label for="in-stock-only" [class.active]="inStockOnly">In stock only</label>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="col-xl-9 col-lg-8">
          <div class="tp-shop-main-wrapper">
            <div class="tp-shop-top mb-45">
              <div class="row">
                <div class="col-xl-6">
                  <div class="tp-shop-top-result">
                    <p>{{ loading() ? 'Loading...' : products().length + ' results' }}</p>
                  </div>
                </div>
                <div class="col-xl-6">
                  <div class="tp-shop-top-right d-sm-flex align-items-center justify-content-xl-end">
                    <div class="tp-header-search-2">
                      <input type="text" placeholder="Search for products..." [ngModel]="search()"
                             (ngModelChange)="onSearch($event)" style="border:1px solid var(--tp-border-primary, #eaebed); padding:8px 16px; border-radius:4px;" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div class="tp-shop-items-wrapper tp-shop-item-primary">
              @if (!loading() && products().length === 0) {
                <div class="cartmini__empty text-center">
                  <h4>Sorry! Couldn't find what you were looking for.</h4>
                  <p>Try a different search or category.</p>
                </div>
              } @else {
                <div class="row infinite-container">
                  @for (p of products(); track p.id) {
                    <div class="col-xl-4 col-md-6 col-sm-6 infinite-item">
                      <tfa-product-card [product]="p"></tfa-product-card>
                    </div>
                  }
                </div>
              }
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
  `
})
export class ShopComponent implements OnInit {
  private productService = inject(ProductService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  categories = CATEGORIES;
  products = signal<ProductListItem[]>([]);
  loading = signal(true);
  search = signal('');
  category = signal<string | undefined>(undefined);
  inStockOnly = false;

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) => {
      this.category.set(params.get('category') ?? undefined);
      this.fetch();
    });
  }

  setCategory(slug: string | undefined): void {
    this.router.navigate(['/shop'], { queryParams: slug ? { category: slug } : {} });
  }

  onSearch(value: string): void {
    this.search.set(value);
    this.fetch();
  }

  fetch(): void {
    this.loading.set(true);
    this.productService.list({ category: this.category(), search: this.search() }).subscribe({
      next: (items) => {
        this.products.set(this.inStockOnly ? items.filter((i) => i.inStock) : items);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }
}
