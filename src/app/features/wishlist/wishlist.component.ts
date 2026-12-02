import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { WishlistService } from '../../core/services/wishlist.service';
import { WishlistItem } from '../../core/models/models';

/** Customer's saved-items page, reached from My account - mirrors account.component's card
 * styling. Removing an item here calls the same WishlistService.remove() the heart toggle
 * uses, so the id set and this list stay in sync without a refetch. */
@Component({
  selector: 'tfa-wishlist',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
  <div class="container py-5" style="max-width: 900px;">
    <h1 class="fs-2 mb-4" style="font-family: var(--tp-ff-heading);">My wishlist</h1>

    @if (loading()) {
      <p class="text-muted">Loading...</p>
    } @else if (items().length === 0) {
      <div class="rounded-3 p-4 text-center" style="border:1px solid var(--tp-border-primary);">
        <p class="text-muted mb-3">Nothing saved yet - tap the heart on any product to add it here.</p>
        <a routerLink="/shop" class="tp-btn tp-btn-2 py-2 px-4">Browse products</a>
      </div>
    } @else {
      <div class="row g-3">
        @for (it of items(); track it.productId) {
          <div class="col-6 col-md-4 col-lg-3">
            <div class="rounded-3 overflow-hidden h-100 d-flex flex-column" style="border:1px solid var(--tp-border-primary);">
              <a [routerLink]="['/product', it.slug]" style="aspect-ratio: 3/4; background:#f3f4f6; overflow:hidden; display:block;">
                @if (it.primaryImageUrl) { <img [src]="it.primaryImageUrl" [alt]="it.name" style="width:100%; height:100%; object-fit:cover;" /> }
              </a>
              <div class="p-2 flex-fill d-flex flex-column">
                <a [routerLink]="['/product', it.slug]" class="small fw-semibold mb-1" style="color:inherit; text-decoration:none;">{{ it.name }}</a>
                <div class="small mb-2">
                  @if (it.discountPrice) {
                    <span class="text-muted text-decoration-line-through me-1">&#8377;{{ it.basePrice }}</span>
                    <span class="fw-semibold">&#8377;{{ it.discountPrice }}</span>
                  } @else {
                    <span class="fw-semibold">&#8377;{{ it.basePrice }}</span>
                  }
                </div>
                @if (!it.inStock) { <div class="small text-muted mb-2">Out of stock</div> }
                <button class="btn btn-sm btn-link text-danger p-0 mt-auto align-self-start" (click)="remove(it.productId)">
                  <i class="bi bi-trash"></i> Remove
                </button>
              </div>
            </div>
          </div>
        }
      </div>
    }
  </div>
  `
})
export class WishlistComponent implements OnInit {
  private wishlistSvc = inject(WishlistService);
  items = signal<WishlistItem[]>([]);
  loading = signal(true);

  ngOnInit(): void {
    this.wishlistSvc.list().subscribe({
      next: (r) => { this.items.set(r); this.loading.set(false); },
      error: () => { this.items.set([]); this.loading.set(false); }
    });
  }

  remove(productId: string): void {
    this.wishlistSvc.remove(productId).subscribe();
    this.items.update((list) => list.filter((i) => i.productId !== productId));
  }
}
