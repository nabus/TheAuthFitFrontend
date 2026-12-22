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
    <div class="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-4">
      <h1 class="fs-2 mb-0" style="font-family: var(--tp-ff-heading);">My wishlist</h1>
      @if (items().length > 0) {
        <button class="btn btn-sm" style="border:1px solid var(--tp-border-primary);" (click)="share()">
          <i class="bi bi-share"></i> {{ shareCopied() ? 'Link copied!' : 'Share wishlist' }}
        </button>
      }
    </div>
    @if (shareUrl()) {
      <div class="rounded-3 p-3 mb-4 small d-flex align-items-center gap-2 flex-wrap" style="border:1px solid var(--tp-border-primary); background:#f8f7f4;">
        <span class="text-muted">Anyone with this link can view (not edit) your wishlist:</span>
        <a [href]="shareUrl()" target="_blank" rel="noopener" class="fw-semibold text-truncate" style="max-width: 320px;">{{ shareUrl() }}</a>
      </div>
    }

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
  shareUrl = signal<string | null>(null);
  shareCopied = signal(false);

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

  /** Fetches the share link once, shows it inline, and hands off to the OS's native share
   * sheet (the thing that lists WhatsApp, Messages, etc. as installed apps) via the Web Share
   * API - same pattern as product-detail's share button. Browsers without Web Share support
   * (most desktop browsers) fall back to copying the link to the clipboard instead. A second
   * click (once shareUrl is already set) re-uses the cached link rather than re-fetching,
   * since the link is deterministic and won't have changed. */
  share(): void {
    if (this.shareUrl()) {
      this.shareVia(this.shareUrl()!);
      return;
    }
    this.wishlistSvc.getShareLink().subscribe({
      next: (link) => { this.shareUrl.set(link.url); this.shareVia(link.url); }
    });
  }

  private shareVia(url: string): void {
    if (navigator.share) {
      navigator.share({ title: 'My wishlist on The Auth Fit', text: "Take a look at what I've saved", url }).catch(() => {
        // User backed out of the native share sheet, or the browser blocked it - nothing to do.
      });
      return;
    }
    this.copyToClipboard(url);
  }

  private copyToClipboard(url: string): void {
    navigator.clipboard?.writeText(url).then(() => {
      this.shareCopied.set(true);
      setTimeout(() => this.shareCopied.set(false), 2000);
    });
  }
}
