import { Component, ElementRef, effect, inject, input, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ProductCardComponent } from '../product-card/product-card.component';
import { ProductListItem } from '../../../core/models/models';
import { environment } from '../../../../environments/environment';

/**
 * "You may also like" strip: a horizontally scrolling row of product cards. Swipe/scroll
 * naturally on touch and trackpads, or use the arrow buttons on desktop. Hidden when the
 * API has nothing to recommend.
 */
@Component({
  selector: 'tfa-related-products',
  standalone: true,
  imports: [CommonModule, ProductCardComponent],
  template: `
  @if (items().length) {
    <section class="pb-60">
      <div class="container">
        <div class="d-flex justify-content-between align-items-center mb-3">
          <h2 class="fs-3 mb-0">You may also like</h2>
          <div class="d-flex gap-2">
            <button type="button" class="btn btn-sm rounded-circle" style="border:1px solid var(--tp-border-primary); width:36px; height:36px;"
                    (click)="scrollBy(-1)" aria-label="Scroll left"><i class="bi bi-chevron-left"></i></button>
            <button type="button" class="btn btn-sm rounded-circle" style="border:1px solid var(--tp-border-primary); width:36px; height:36px;"
                    (click)="scrollBy(1)" aria-label="Scroll right"><i class="bi bi-chevron-right"></i></button>
          </div>
        </div>

        <div #strip class="d-flex gap-3"
             style="overflow-x:auto; scroll-snap-type:x mandatory; scroll-behavior:smooth; padding-bottom:8px; -webkit-overflow-scrolling:touch;">
          @for (p of items(); track p.id) {
            <div style="flex:0 0 240px; max-width:240px; scroll-snap-align:start;">
              <tfa-product-card [product]="p"></tfa-product-card>
            </div>
          }
        </div>
      </div>
    </section>
  }
  `
})
export class RelatedProductsComponent {
  slug = input.required<string>();
  private http = inject(HttpClient);
  private strip = viewChild<ElementRef<HTMLElement>>('strip');
  items = signal<ProductListItem[]>([]);

  constructor() {
    effect(() => {
      const slug = this.slug();
      this.items.set([]);
      this.http.get<ProductListItem[]>(
        `${environment.apiBaseUrl}/products/${encodeURIComponent(slug)}/related`).subscribe({
        next: (r) => this.items.set(r),
        error: () => this.items.set([])
      });
    });
  }

  scrollBy(direction: 1 | -1): void {
    const el = this.strip()?.nativeElement;
    if (el) el.scrollBy({ left: direction * 520, behavior: 'smooth' });
  }
}
