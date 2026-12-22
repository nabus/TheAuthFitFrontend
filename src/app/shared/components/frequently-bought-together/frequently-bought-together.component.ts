import { Component, effect, inject, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { ProductCardComponent } from '../product-card/product-card.component';
import { ProductListItem } from '../../../core/models/models';
import { CartService } from '../../../core/services/cart.service';
import { environment } from '../../../../environments/environment';

interface PairingItem extends ProductListItem {
  /** Set only when the paired product has exactly one active variant (e.g. a one-size
   * accessory) - lets this block offer a one-click add instead of sending the shopper to
   * the product page to pick a size/color first. */
  soleVariantId?: string;
}

/**
 * Admin-curated "Frequently bought together" strip - see AdminProductsController's
 * pairings endpoints for how an admin picks these. Hidden when nothing's been picked for
 * this product. Each card reuses the normal product card (so it looks/behaves exactly like
 * every other card in the store - click to view), with a small "Quick add" button layered
 * on for the rare item that doesn't need a size/color choice first.
 */
@Component({
  selector: 'tfa-frequently-bought-together',
  standalone: true,
  imports: [CommonModule, RouterLink, ProductCardComponent],
  template: `
  @if (items().length) {
    <section class="pt-20 pb-60">
      <div class="container">
        <h2 class="fs-3 mb-3">Frequently bought together</h2>
        <div class="d-flex flex-wrap gap-3">
          @for (p of items(); track p.id) {
            <div class="tfa-fbt-card">
              <tfa-product-card [product]="p"></tfa-product-card>
              @if (p.soleVariantId) {
                <button type="button" class="tp-btn tp-btn-border py-1 px-3 w-100 mt-2"
                        [disabled]="addingId() === p.id" (click)="quickAdd(p)">
                  {{ addingId() === p.id ? 'Adding...' : '+ Quick add' }}
                </button>
              } @else {
                <a [routerLink]="['/product', p.slug]" class="tp-btn tp-btn-border py-1 px-3 w-100 mt-2 text-center d-block">
                  Choose options
                </a>
              }
            </div>
          }
        </div>
      </div>
    </section>
  }
  `,
  styles: [`
    .tfa-fbt-card { flex: 0 0 240px; max-width: 240px; }
    @media (max-width: 575.98px) {
      .tfa-fbt-card { flex: 0 0 44%; max-width: 44%; }
    }
  `]
})
export class FrequentlyBoughtTogetherComponent {
  slug = input.required<string>();
  private http = inject(HttpClient);
  private cart = inject(CartService);
  private toastr = inject(ToastrService);

  items = signal<PairingItem[]>([]);
  addingId = signal<string | null>(null);

  constructor() {
    // Same effect-on-slug-change pattern as RelatedProductsComponent, so navigating between
    // product pages (without this component being destroyed/recreated) still refetches -
    // except this endpoint is admin-curated rather than algorithmic, so there's no "top up
    // with newest" fallback: an empty list here just means nothing's been picked yet.
    effect(() => {
      const slug = this.slug();
      this.items.set([]);
      this.http.get<PairingItem[]>(
        `${environment.apiBaseUrl}/products/${encodeURIComponent(slug)}/frequently-bought-together`
      ).subscribe({
        next: (r) => this.items.set(r),
        error: () => this.items.set([])
      });
    });
  }

  quickAdd(p: PairingItem): void {
    if (!p.soleVariantId) return;
    this.addingId.set(p.id);
    this.cart.addItem(p.soleVariantId, 1).subscribe({
      next: () => {
        this.addingId.set(null);
        this.toastr.success('Added to your bag');
      },
      error: () => {
        this.addingId.set(null);
        this.toastr.error('Could not add to bag');
      }
    });
  }
}
