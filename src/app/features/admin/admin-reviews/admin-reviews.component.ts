import { Component, OnInit, OnDestroy, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../../environments/environment';

interface AdminReview {
  id: string; productName: string; productSlug: string; reviewerName: string; reviewerPhone?: string;
  rating: number; comment?: string; isVisible: boolean; createdAt: string; images: { url: string; thumbUrl: string }[];
}

@Component({
  selector: 'tfa-admin-reviews',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <h1 class="tfa-display fs-3 mb-4">Reviews</h1>

  <div class="tfa-card rounded-3 p-3 mb-3">
    <div class="row g-2 align-items-end">
      <div class="col-md-4">
        <label class="form-label small mb-1">Search</label>
        <input class="form-control form-control-sm" placeholder="Product or customer name/phone"
               [ngModel]="searchTerm()" (ngModelChange)="onSearchChange($event)" />
      </div>
      <div class="col-md-2">
        <label class="form-label small mb-1">Rating</label>
        <select class="form-select form-select-sm" [ngModel]="ratingFilter()" (ngModelChange)="ratingFilter.set($event); goToPage(1)">
          <option [ngValue]="undefined">Any rating</option>
          <option [ngValue]="5">5 stars</option>
          <option [ngValue]="4">4 stars</option>
          <option [ngValue]="3">3 stars</option>
          <option [ngValue]="2">2 stars</option>
          <option [ngValue]="1">1 star</option>
        </select>
      </div>
      <div class="col-md-2">
        <label class="form-label small mb-1">Status</label>
        <select class="form-select form-select-sm" [ngModel]="visibleFilter()" (ngModelChange)="visibleFilter.set($event); goToPage(1)">
          <option [ngValue]="undefined">All</option>
          <option [ngValue]="true">Visible</option>
          <option [ngValue]="false">Hidden</option>
        </select>
      </div>
      <div class="col-md-2">
        <button class="btn btn-sm btn-outline-secondary w-100" (click)="clearFilters()">Clear</button>
      </div>
    </div>
  </div>

  @if (message()) { <div class="alert alert-info py-2">{{ message() }}</div> }
  <div class="tfa-card rounded-3 p-3">
    <table class="table mb-0 align-middle">
      <thead><tr><th>Product</th><th>Customer</th><th>Rating</th><th>Review</th><th>Date</th><th>Status</th><th></th></tr></thead>
      <tbody>
        @for (r of reviews(); track r.id) {
          <tr [class.text-muted]="!r.isVisible">
            <td>{{ r.productName }}</td>
            <td>{{ r.reviewerName }}<div class="small text-muted">{{ r.reviewerPhone }}</div></td>
            <td class="text-nowrap" style="color:#f5a623;">{{ stars(r.rating) }}</td>
            <td style="max-width:320px;">
              <div style="white-space:pre-line;">{{ r.comment }}</div>
              <div class="d-flex gap-1 mt-1">
                @for (i of r.images; track i.url) {
                  <a [href]="i.url" target="_blank" rel="noopener"><img [src]="i.thumbUrl" alt="" style="width:44px;height:44px;object-fit:cover;border-radius:4px;" /></a>
                }
              </div>
            </td>
            <td>{{ r.createdAt | date:'mediumDate' }}</td>
            <td>{{ r.isVisible ? 'Visible' : 'Hidden' }}</td>
            <td class="text-end text-nowrap">
              <button class="btn btn-sm btn-outline-secondary me-1" (click)="setVisible(r, !r.isVisible)">{{ r.isVisible ? 'Hide' : 'Show' }}</button>
              <button class="btn btn-sm btn-outline-danger" (click)="remove(r)">{{ pendingDelete() === r.id ? 'Confirm delete' : 'Delete' }}</button>
            </td>
          </tr>
        } @empty {
          <tr><td colspan="7" class="text-muted">No reviews match these filters.</td></tr>
        }
      </tbody>
    </table>

    @if (totalCount() > 0) {
      <div class="d-flex justify-content-between align-items-center pt-3 mt-2 border-top">
        <span class="small text-muted">Showing {{ rangeStart() }}&ndash;{{ rangeEnd() }} of {{ totalCount() }}</span>
        <div class="d-flex align-items-center gap-2">
          <button class="btn btn-sm btn-outline-secondary" [disabled]="page() <= 1" (click)="goToPage(page() - 1)">Previous</button>
          <span class="small">Page {{ page() }} of {{ totalPages() }}</span>
          <button class="btn btn-sm btn-outline-secondary" [disabled]="page() >= totalPages()" (click)="goToPage(page() + 1)">Next</button>
        </div>
      </div>
    }
  </div>
  `
})
export class AdminReviewsComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  reviews = signal<AdminReview[]>([]);
  message = signal('');
  pendingDelete = signal<string | null>(null);

  ratingFilter = signal<number | undefined>(undefined);
  visibleFilter = signal<boolean | undefined>(undefined);
  searchTerm = signal('');
  private searchDebounce: ReturnType<typeof setTimeout> | undefined;

  readonly pageSize = 50;
  page = signal(1);
  totalCount = signal(0);
  totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize)));
  rangeStart = computed(() => this.totalCount() === 0 ? 0 : (this.page() - 1) * this.pageSize + 1);
  rangeEnd = computed(() => Math.min(this.page() * this.pageSize, this.totalCount()));

  ngOnInit(): void { this.load(); }

  ngOnDestroy(): void { clearTimeout(this.searchDebounce); }

  onSearchChange(value: string): void {
    this.searchTerm.set(value);
    clearTimeout(this.searchDebounce);
    this.searchDebounce = setTimeout(() => this.goToPage(1), 350);
  }

  clearFilters(): void {
    this.ratingFilter.set(undefined);
    this.visibleFilter.set(undefined);
    this.searchTerm.set('');
    this.goToPage(1);
  }

  goToPage(p: number): void {
    this.page.set(Math.max(1, p));
    this.load();
  }

  load(): void {
    let params = new HttpParams().set('page', this.page()).set('pageSize', this.pageSize);
    if (this.ratingFilter() !== undefined) params = params.set('rating', this.ratingFilter()!);
    if (this.visibleFilter() !== undefined) params = params.set('isVisible', this.visibleFilter()!);
    if (this.searchTerm().trim()) params = params.set('search', this.searchTerm().trim());

    this.http.get<{ items: AdminReview[]; totalCount: number }>(`${environment.apiBaseUrl}/admin/reviews`, { params })
      .subscribe((r) => { this.reviews.set(r.items); this.totalCount.set(r.totalCount); });
  }

  stars(n: number): string { return '★'.repeat(n) + '☆'.repeat(5 - n); }

  setVisible(r: AdminReview, visible: boolean): void {
    this.http.patch(`${environment.apiBaseUrl}/admin/reviews/${r.id}/visible?isVisible=${visible}`, {}).subscribe(() => {
      this.message.set(visible ? 'Review is visible again.' : 'Review hidden from the store.');
      this.load();
    });
  }

  remove(r: AdminReview): void {
    if (this.pendingDelete() !== r.id) { this.pendingDelete.set(r.id); return; }   // second click confirms
    this.http.delete(`${environment.apiBaseUrl}/admin/reviews/${r.id}`).subscribe(() => {
      this.pendingDelete.set(null);
      this.message.set('Review deleted.');
      this.load();
    });
  }
}
