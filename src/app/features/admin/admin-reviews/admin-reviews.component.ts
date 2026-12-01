import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';

interface AdminReview {
  id: string; productName: string; productSlug: string; reviewerName: string; reviewerPhone?: string;
  rating: number; comment?: string; isVisible: boolean; createdAt: string; images: { url: string; thumbUrl: string }[];
}

@Component({
  selector: 'tfa-admin-reviews',
  standalone: true,
  imports: [CommonModule],
  template: `
  <h1 class="tfa-display fs-3 mb-4">Reviews</h1>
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
          <tr><td colspan="7" class="text-muted">No reviews yet.</td></tr>
        }
      </tbody>
    </table>
  </div>
  `
})
export class AdminReviewsComponent implements OnInit {
  private http = inject(HttpClient);
  reviews = signal<AdminReview[]>([]);
  message = signal('');
  pendingDelete = signal<string | null>(null);

  ngOnInit(): void { this.load(); }

  load(): void {
    this.http.get<AdminReview[]>(`${environment.apiBaseUrl}/admin/reviews`).subscribe((r) => this.reviews.set(r));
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
