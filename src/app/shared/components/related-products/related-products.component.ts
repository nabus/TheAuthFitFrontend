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
    <section class="pt-60 pb-60">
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

        <div #strip class="d-flex gap-3 tfa-related-strip"
             style="overflow-x:auto; scroll-snap-type:x mandatory; scroll-behavior:smooth; padding-bottom:8px; -webkit-overflow-scrolling:touch;">
          @for (p of items(); track p.id) {
            <div class="tfa-related-card" style="scroll-snap-align:start;">
              <tfa-product-card [product]="p"></tfa-product-card>
            </div>
          }
        </div>
      </div>
    </section>
  }
  `,
  styles: [`
    /* Matches "New arrivals" on the home page, which uses a 2-per-row Bootstrap grid
       (col-6) on mobile rather than this strip's fixed desktop card width - without this,
       every card here rendered at the same 240px width on phones too, making each one
       look oversized next to the smaller home page cards. */
    .tfa-related-card {
      flex: 0 0 240px;
      max-width: 240px;
    }
    @media (max-width: 575.98px) {
      .tfa-related-card {
        flex: 0 0 44%;
        max-width: 44%;
      }
      .tfa-related-strip {
        gap: 0.75rem !important;
      }
    }
  `]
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
