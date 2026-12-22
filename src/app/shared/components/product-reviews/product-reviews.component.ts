import { Component, effect, inject, input, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { finalize } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { environment } from '../../../../environments/environment';

interface ReviewImage { url: string; thumbUrl: string; }
interface Review { id: string; rating: number; comment?: string; createdAt: string; reviewerName: string; images: ReviewImage[]; }
interface ReviewSummary { average: number; count: number; distribution: number[]; }
interface ReviewList { summary: ReviewSummary; items: Review[]; }
interface MyReviewState { canReview: boolean; review?: Review | null; }

const PAGE_SIZE = 10;
const MAX_PHOTOS = 4;
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;

/**
 * Ratings & reviews for one product (embedded on the product page).
 * - Everyone sees the average, the star breakdown and the written reviews with photos.
 * - Only a signed-in customer who has bought the product (the API decides) sees the form to
 *   rate 1-5 stars, write a comment and attach up to 4 photos. They can edit or delete it later.
 */
@Component({
  selector: 'tfa-product-reviews',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
  <section id="reviews" class="pt-40 pb-20">
    <div class="container">
      <h2 class="fs-3 mb-4" style="font-family: var(--tp-ff-heading);">Customer reviews</h2>

      <div class="row g-4">
        <!-- summary -->
        <div class="col-lg-4">
          <div class="rounded-3 p-4" style="border:1px solid var(--tp-border-primary);">
            @if (data(); as d) {
              @if (d.summary.count > 0) {
                <div class="d-flex align-items-center gap-3 mb-3">
                  <div style="font-size:44px; font-weight:700; line-height:1;">{{ d.summary.average | number:'1.1-1' }}</div>
                  <div>
                    <div [style.color]="gold">
                      @for (i of five; track i) { <i [class]="'bi ' + starClass(d.summary.average, i)"></i> }
                    </div>
                    <div class="text-muted small">{{ d.summary.count }} {{ d.summary.count === 1 ? 'review' : 'reviews' }}</div>
                  </div>
                </div>
                @for (star of [5,4,3,2,1]; track star) {
                  <div class="d-flex align-items-center gap-2 mb-1 small">
                    <span style="width:14px;">{{ star }}</span><i class="bi bi-star-fill" [style.color]="gold"></i>
                    <div class="flex-fill rounded" style="height:8px; background:#eceff1; overflow:hidden;">
                      <div style="height:100%;" [style.background]="gold" [style.width.%]="percent(d.summary, star)"></div>
                    </div>
                    <span class="text-muted" style="width:28px; text-align:right;">{{ d.summary.distribution[star - 1] }}</span>
                  </div>
                }
              } @else {
                <p class="text-muted mb-0">No reviews yet. Be the first to share what you think.</p>
              }
            } @else {
              <p class="text-muted mb-0">Loading reviews...</p>
            }
          </div>
        </div>

        <div class="col-lg-8">
          <!-- write / edit form -->
          @if (!auth.isLoggedIn()) {
            <div class="rounded-3 p-4 mb-4" style="border:1px solid var(--tp-border-primary);">
              <a routerLink="/login">Sign in</a> to review this product if you've bought it.
            </div>
          } @else if (mine(); as m) {
            @if (m.canReview) {
              <div class="rounded-3 p-4 mb-4" style="border:1px solid var(--tp-border-primary);">
                <h3 class="fs-5 mb-3">{{ m.review ? 'Your review' : 'Rate this product' }}
                  <span class="badge text-bg-success fw-normal ms-2" style="font-size:11px;">Verified purchase</span></h3>

                <div class="mb-3" [style.color]="gold" style="font-size:30px; line-height:1;">
                  @for (i of five; track i) {
                    <i class="bi" style="cursor:pointer; margin-right:4px;"
                       [class.bi-star-fill]="(hoverRating() || rating()) > i"
                       [class.bi-star]="(hoverRating() || rating()) <= i"
                       (mouseenter)="hoverRating.set(i + 1)" (mouseleave)="hoverRating.set(0)"
                       (click)="rating.set(i + 1)"></i>
                  }
                  <span class="text-muted ms-2" style="font-size:14px;">{{ ratingLabel() }}</span>
                </div>

                <textarea class="form-control mb-3" rows="4" maxlength="2000"
                          placeholder="What did you like or dislike? How was the fit and quality?"
                          [(ngModel)]="comment"></textarea>

                <div class="d-flex flex-wrap gap-2 mb-2">
                  @for (ph of photos(); track ph.url) {
                    <div class="position-relative" style="width:80px; height:80px;">
                      <img [src]="ph.thumbUrl" alt="Review photo" class="rounded" style="width:100%; height:100%; object-fit:cover;" />
                      <button type="button" class="btn btn-sm btn-dark rounded-circle p-0 position-absolute"
                              style="top:-8px; right:-8px; width:22px; height:22px; line-height:1;"
                              (click)="removePhoto(ph)" aria-label="Remove photo">&times;</button>
                    </div>
                  }
                  @if (uploading() > 0) {
                    <div class="d-flex align-items-center justify-content-center rounded text-muted small"
                         style="width:80px; height:80px; border:1px dashed #b8c0c8;">Uploading...</div>
                  }
                  @if (photos().length + uploading() < maxPhotos) {
                    <label class="d-flex flex-column align-items-center justify-content-center rounded text-muted"
                           style="width:80px; height:80px; border:1px dashed #b8c0c8; cursor:pointer; font-size:12px;">
                      <i class="bi bi-camera fs-5"></i>Add photo
                      <input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden (change)="onFiles($event)" />
                    </label>
                  }
                </div>
                <div class="text-muted small mb-3">Up to {{ maxPhotos }} photos (JPG, PNG or WEBP, 8 MB each).</div>

                @if (error()) { <p class="text-danger small">{{ error() }}</p> }

                <div class="d-flex gap-2 align-items-center">
                  <button class="tp-btn tp-btn-2 py-2 px-4" [disabled]="submitting() || uploading() > 0" (click)="submit()">
                    {{ submitting() ? 'Saving...' : (m.review ? 'Update review' : 'Submit review') }}
                  </button>
                  @if (m.review) {
                    @if (!confirmDelete()) {
                      <button class="btn btn-link text-danger" (click)="confirmDelete.set(true)">Delete my review</button>
                    } @else {
                      <span class="small">Delete your review?</span>
                      <button class="btn btn-sm btn-danger" (click)="deleteMine()">Yes, delete</button>
                      <button class="btn btn-sm btn-light" (click)="confirmDelete.set(false)">Cancel</button>
                    }
                  }
                </div>
              </div>
            } @else if (m.review) {
              <p class="text-muted small">Your earlier review is shown below.</p>
            } @else {
              <div class="rounded-3 p-4 mb-4 text-muted" style="border:1px solid var(--tp-border-primary);">
                Only customers who have purchased this product can review it.
              </div>
            }
          }

          <!-- review list -->
          @for (r of reviews(); track r.id) {
            <div class="py-3 border-bottom">
              <div class="d-flex justify-content-between flex-wrap gap-1">
                <div>
                  <span [style.color]="gold">
                    @for (i of five; track i) { <i [class]="'bi ' + (r.rating > i ? 'bi-star-fill' : 'bi-star')"></i> }
                  </span>
                  <strong class="ms-2">{{ r.reviewerName }}</strong>
                  <span class="badge text-bg-light fw-normal ms-1" style="font-size:11px;"><i class="bi bi-patch-check-fill text-success"></i> Verified purchase</span>
                </div>
                <span class="text-muted small">{{ r.createdAt | date:'mediumDate' }}</span>
              </div>
              @if (r.comment) { <p class="mt-2 mb-2" style="white-space:pre-line;">{{ r.comment }}</p> }
              @if (r.images.length) {
                <div class="d-flex flex-wrap gap-2 mt-2">
                  @for (img of r.images; track img.url) {
                    <img [src]="img.thumbUrl" alt="Customer photo" class="rounded" style="width:84px; height:84px; object-fit:cover; cursor:zoom-in;"
                         (click)="lightbox.set(img.url)" />
                  }
                </div>
              }
            </div>
          }

          @if (hasMore()) {
            <button class="tp-btn tp-btn-border mt-3 py-2 px-4" [disabled]="loadingMore()" (click)="loadMore()">
              {{ loadingMore() ? 'Loading...' : 'Show more reviews' }}
            </button>
          }
        </div>
      </div>
    </div>

    @if (lightbox(); as src) {
      <div style="position:fixed; inset:0; z-index:1060; background:rgba(0,0,0,.88); display:flex; align-items:center; justify-content:center; cursor:zoom-out;"
           (click)="lightbox.set(null)">
        <img [src]="src" alt="Customer photo" style="max-width:92vw; max-height:90vh; border-radius:8px;" />
      </div>
    }
  </section>
  `
})
export class ProductReviewsComponent {
  slug = input.required<string>();

  auth = inject(AuthService);
  private http = inject(HttpClient);
  private toastr = inject(ToastrService);

  readonly gold = '#f5a623';
  readonly five = [0, 1, 2, 3, 4];
  readonly maxPhotos = MAX_PHOTOS;

  data = signal<ReviewList | null>(null);
  reviews = signal<Review[]>([]);
  mine = signal<MyReviewState | null>(null);
  page = signal(1);
  loadingMore = signal(false);

  rating = signal(0);
  hoverRating = signal(0);
  comment = '';
  photos = signal<ReviewImage[]>([]);
  uploading = signal(0);
  submitting = signal(false);
  error = signal('');
  confirmDelete = signal(false);
  lightbox = signal<string | null>(null);

  hasMore = computed(() => this.reviews().length < (this.data()?.summary.count ?? 0));
  ratingLabel = computed(() => ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'][this.hoverRating() || this.rating()] ?? '');

  private get api(): string { return `${environment.apiBaseUrl}/products/${this.slug()}/reviews`; }

  constructor() {
    // Reload whenever the product (slug) or the login state changes.
    effect(() => {
      this.slug();
      this.auth.isLoggedIn();
      this.reload();
    });
  }

  starClass(value: number, i: number): string {
    return value >= i + 1 ? 'bi-star-fill' : value >= i + 0.5 ? 'bi-star-half' : 'bi-star';
  }

  percent(s: ReviewSummary, star: number): number {
    return s.count ? (s.distribution[star - 1] / s.count) * 100 : 0;
  }

  private reload(): void {
    this.page.set(1);
    this.http.get<ReviewList>(`${this.api}?page=1&pageSize=${PAGE_SIZE}`).subscribe({
      next: (d) => { this.data.set(d); this.reviews.set(d.items); },
      error: () => { this.data.set({ summary: { average: 0, count: 0, distribution: [0, 0, 0, 0, 0] }, items: [] }); this.reviews.set([]); }
    });

    if (this.auth.isLoggedIn()) {
      this.http.get<MyReviewState>(`${this.api}/mine`).subscribe({
        next: (m) => {
          this.mine.set(m);
          this.rating.set(m.review?.rating ?? 0);
          this.comment = m.review?.comment ?? '';
          this.photos.set(m.review?.images ?? []);
        },
        error: () => this.mine.set({ canReview: false, review: null })
      });
    } else {
      this.mine.set(null);
    }
  }

  loadMore(): void {
    const next = this.page() + 1;
    this.loadingMore.set(true);
    this.http.get<ReviewList>(`${this.api}?page=${next}&pageSize=${PAGE_SIZE}`)
      .pipe(finalize(() => this.loadingMore.set(false)))
      .subscribe((d) => { this.page.set(next); this.reviews.update((l) => [...l, ...d.items]); });
  }

  onFiles(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    let files = Array.from(input.files ?? []);
    input.value = '';
    this.error.set('');

    const room = MAX_PHOTOS - this.photos().length - this.uploading();
    if (files.length > room) { this.toastr.warning(`You can attach up to ${MAX_PHOTOS} photos.`); files = files.slice(0, Math.max(room, 0)); }

    for (const file of files) {
      if (file.size > MAX_PHOTO_BYTES) { this.error.set(`"${file.name}" is larger than 8 MB.`); continue; }
      const form = new FormData();
      form.append('file', file);
      this.uploading.update((n) => n + 1);
      this.http.post<ReviewImage>(`${environment.apiBaseUrl}/reviews/upload`, form)
        .pipe(finalize(() => this.uploading.update((n) => n - 1)))
        .subscribe({
          next: (img) => this.photos.update((p) => [...p, img]),
          error: (err) => this.error.set(err?.error?.message ?? 'Could not upload that photo.')
        });
    }
  }

  removePhoto(ph: ReviewImage): void {
    this.photos.update((p) => p.filter((x) => x.url !== ph.url));
  }

  submit(): void {
    this.error.set('');
    if (this.rating() < 1) { this.error.set('Please choose a star rating.'); return; }
    this.submitting.set(true);
    this.http.put<Review>(`${this.api}/mine`, { rating: this.rating(), comment: this.comment, images: this.photos() })
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => { this.toastr.success('Thanks - your review is live.'); this.reload(); },
        error: (err) => this.error.set(err?.error?.message ?? 'Could not save your review. Please try again.')
      });
  }

  deleteMine(): void {
    this.http.delete(`${this.api}/mine`).subscribe({
      next: () => {
        this.confirmDelete.set(false);
        this.rating.set(0); this.comment = ''; this.photos.set([]);
        this.toastr.info('Your review was deleted.');
        this.reload();
      },
      error: () => this.error.set('Could not delete your review.')
    });
  }
}
