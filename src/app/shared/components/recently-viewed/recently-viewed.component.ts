import { Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { RecentlyViewedService } from '../../../core/services/recently-viewed.service';

/**
 * A horizontal "Recently viewed" strip, backed entirely by RecentlyViewedService's localStorage
 * snapshot - no API call. Renders nothing (not even the heading) when there's nothing to show,
 * so it's safe to drop onto any page unconditionally.
 */
@Component({
  selector: 'tfa-recently-viewed',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
  @if (items().length > 0) {
    <section class="tfa-rv">
      <div class="container">
        <h2 class="tfa-rv-title">Recently viewed</h2>
        <div class="tfa-rv-row">
          @for (p of items(); track p.id) {
            <a [routerLink]="['/product', p.slug]" class="tfa-rv-card">
              <div class="tfa-rv-media">
                @if (p.primaryImageUrl) { <img [src]="p.primaryImageUrl" [alt]="p.name" /> }
              </div>
              <p class="tfa-rv-name">{{ p.name }}</p>
              <p class="tfa-rv-price">
                @if (p.discountPrice) {
                  <span class="tfa-rv-price-old">&#8377;{{ p.price }}</span>
                  <span>&#8377;{{ p.discountPrice }}</span>
                } @else {
                  <span>&#8377;{{ p.price }}</span>
                }
              </p>
            </a>
          }
        </div>
      </div>
    </section>
  }
  `,
  styles: [`
    .tfa-rv { margin-top: 2.5rem; }
    .tfa-rv-title { font-size: 1.1rem; font-weight: 600; margin-bottom: 1rem; }
    .tfa-rv-row {
      display: flex;
      gap: 1rem;
      overflow-x: auto;
      padding-bottom: 0.5rem;
      -webkit-overflow-scrolling: touch;
      scrollbar-width: thin;
    }
    .tfa-rv-card {
      flex: 0 0 150px;
      display: block;
      text-decoration: none;
      color: var(--tfa-ink, #1C1B17);
    }
    .tfa-rv-media {
      aspect-ratio: 3 / 4;
      background-color: var(--tfa-canvas, #EFEBE2);
      border: 1px solid var(--tfa-line, #D9D3C5);
      overflow: hidden;
      margin-bottom: 0.4rem;
    }
    .tfa-rv-media img { width: 100%; height: 100%; object-fit: cover; }
    .tfa-rv-name {
      font-size: 0.82rem;
      margin-bottom: 0.15rem;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .tfa-rv-price { font-size: 0.82rem; font-weight: 600; margin-bottom: 0; }
    .tfa-rv-price-old {
      font-weight: 400;
      color: #9b9a92;
      text-decoration: line-through;
      margin-right: 0.4rem;
    }
  `]
})
export class RecentlyViewedComponent {
  /** The product currently being viewed (if any) - excluded so a product page never shows
   * itself in its own "recently viewed" strip. Omit on pages with no single "current" product
   * (e.g. the homepage), which just shows everything tracked. */
  @Input() excludeId?: string;

  private recentlyViewed = inject(RecentlyViewedService);

  items() {
    return this.recentlyViewed.list(this.excludeId);
  }
}
