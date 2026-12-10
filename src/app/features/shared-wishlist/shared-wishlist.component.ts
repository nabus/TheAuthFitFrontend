import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { WishlistService } from '../../core/services/wishlist.service';
import { WishlistItem } from '../../core/models/models';

/**
 * Public, read-only view of someone else's wishlist reached via the link WishlistComponent's
 * "Share wishlist" button produces - no login, and there's deliberately no remove/add/heart
 * control here (WishlistController's /shared/{token} endpoint doesn't even accept them). A
 * missing/invalid/expired token 404s, which we treat the same as "nothing to show" rather
 * than surfacing a scary error - a dead shared link is an unremarkable thing to land on.
 */
@Component({
  selector: 'tfa-shared-wishlist',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
  <div class="container py-5" style="max-width: 900px;">
    <h1 class="fs-2 mb-1" style="font-family: var(--tp-ff-heading);">A shared wishlist</h1>
    <p class="text-muted mb-4">Someone shared these picks with you - tap any piece to view or buy it.</p>

    @if (loading()) {
      <p class="text-muted">Loading...</p>
    } @else if (notFound()) {
      <div class="rounded-3 p-4 text-center" style="border:1px solid var(--tp-border-primary);">
        <p class="text-muted mb-3">This link isn't valid, or the wishlist it pointed to is now empty.</p>
        <a routerLink="/shop" class="tp-btn tp-btn-2 py-2 px-4">Browse products</a>
      </div>
    } @else if (items().length === 0) {
      <div class="rounded-3 p-4 text-center" style="border:1px solid var(--tp-border-primary);">
        <p class="text-muted mb-3">Nothing saved here yet.</p>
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
                @if (!it.inStock) { <div class="small text-muted">Out of stock</div> }
              </div>
            </div>
          </div>
        }
      </div>
    }
  </div>
  `
})
export class SharedWishlistComponent implements OnInit {
  private wishlistSvc = inject(WishlistService);
  private route = inject(ActivatedRoute);

  items = signal<WishlistItem[]>([]);
  loading = signal(true);
  notFound = signal(false);

  ngOnInit(): void {
    const token = this.route.snapshot.paramMap.get('token');
    if (!token) {
      this.notFound.set(true);
      this.loading.set(false);
      return;
    }
    this.wishlistSvc.getShared(token).subscribe({
      next: (r) => { this.items.set(r); this.loading.set(false); },
      error: () => { this.notFound.set(true); this.loading.set(false); }
    });
  }
}
