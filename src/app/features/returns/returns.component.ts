import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { ReturnsService } from '../../core/services/returns.service';
import { ReturnableOrderItem, ReturnReason, ReturnRequestSummary } from '../../core/models/models';

const REASONS: { value: ReturnReason; label: string }[] = [
  { value: 'FAULTY', label: 'Faulty or damaged item' },
  { value: 'WRONG_ITEM', label: 'Wrong item received' },
  { value: 'WRONG_SIZE', label: "Doesn't fit / wrong size" },
  { value: 'NOT_AS_DESCRIBED', label: 'Not as described' },
  { value: 'CHANGED_MIND', label: 'Changed my mind' },
  { value: 'OTHER', label: 'Other / general query' }
];

/**
 * Lets a signed-in shopper file a return/refund request against a specific past order
 * line, or ask a general question about it - covers both "this arrived faulty" and
 * looser queries via the "Other" reason. Reached from the account page. Submits to
 * ReturnsService, which the admin panel's Returns queue then picks up.
 */
@Component({
  selector: 'tfa-returns',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <div class="container py-5" style="max-width: 720px;">
    <h1 class="fs-2 mb-1" style="font-family: var(--tp-ff-heading);">Request a return</h1>
    <p class="text-muted mb-4">Faulty item, wrong size, or just a general question about an order - let us know below.</p>

    @if (!selectedItem()) {
      <h2 class="fs-6 mb-3">Choose an item</h2>
      @if (loading()) {
        <p class="text-muted">Loading your orders...</p>
      } @else if (returnableItems().length === 0) {
        <p class="text-muted">No eligible orders found yet.</p>
      } @else {
        <div class="d-flex flex-column gap-2">
          @for (item of returnableItems(); track item.orderItemId) {
            <button type="button" class="text-start p-3 rounded-3 bg-white"
                    style="border:1px solid var(--tp-border-primary);"
                    [disabled]="item.alreadyRequested"
                    (click)="selectItem(item)">
              <div class="d-flex justify-content-between align-items-center">
                <div>
                  <div class="fw-semibold">{{ item.productName }}</div>
                  <div class="small text-muted">
                    {{ item.size }} {{ item.color ? '· ' + item.color : '' }} &middot; Order {{ item.orderNumber }}
                  </div>
                </div>
                @if (item.alreadyRequested) {
                  <span class="badge bg-secondary">Already requested</span>
                } @else {
                  <span class="text-muted">&#8377;{{ item.lineTotal }}</span>
                }
              </div>
            </button>
          }
        </div>
      }
    } @else {
      <div class="rounded-3 p-4 mb-4" style="border:1px solid var(--tp-border-primary);">
        <div class="d-flex justify-content-between align-items-start mb-3">
          <div>
            <div class="fw-semibold">{{ selectedItem()!.productName }}</div>
            <div class="small text-muted">
              {{ selectedItem()!.size }} {{ selectedItem()!.color ? '· ' + selectedItem()!.color : '' }}
              &middot; Order {{ selectedItem()!.orderNumber }}
            </div>
          </div>
          <button class="btn btn-sm" style="border:1px solid var(--tp-border-primary);" (click)="selectedItem.set(null)">Change item</button>
        </div>

        <label class="form-label small mb-1">Reason</label>
        <select class="form-select mb-3" [(ngModel)]="reason">
          @for (r of reasons; track r.value) { <option [value]="r.value">{{ r.label }}</option> }
        </select>

        <label class="form-label small mb-1">Tell us more</label>
        <textarea class="form-control mb-3" rows="4" placeholder="Describe the issue or your question..."
                  [(ngModel)]="description"></textarea>

        @if (submitError()) { <p class="text-danger small">{{ submitError() }}</p> }

        <button class="tp-btn tp-btn-2 w-100" [disabled]="submitting()" (click)="submit()">
          {{ submitting() ? 'Submitting...' : 'Submit request' }}
        </button>
      </div>
    }

    <hr class="tfa-stitch-divider" />

    <h2 class="fs-6 mb-3">Your return requests</h2>
    @if (myReturns().length === 0) {
      <p class="text-muted small">No return requests yet.</p>
    } @else {
      <div class="d-flex flex-column gap-2">
        @for (r of myReturns(); track r.id) {
          <div class="rounded-3 p-3" style="border:1px solid var(--tp-border-primary);">
            <div class="d-flex justify-content-between align-items-center">
              <div>
                <div class="fw-semibold">{{ r.productName }}</div>
                <div class="small text-muted">
                  {{ r.size }} {{ r.color ? '· ' + r.color : '' }} &middot; Order {{ r.orderNumber }} &middot; {{ r.createdAt | date:'mediumDate' }}
                </div>
              </div>
              <span class="badge"
                    [class.bg-warning]="r.status === 'PENDING'"
                    [class.bg-success]="r.status === 'APPROVED' || r.status === 'COMPLETED'"
                    [class.bg-danger]="r.status === 'REJECTED'">
                {{ r.status }}
              </span>
            </div>
          </div>
        }
      </div>
    }
  </div>
  `
})
export class ReturnsComponent implements OnInit {
  private returnsService = inject(ReturnsService);
  private toastr = inject(ToastrService);

  reasons = REASONS;
  returnableItems = signal<ReturnableOrderItem[]>([]);
  myReturns = signal<ReturnRequestSummary[]>([]);
  selectedItem = signal<ReturnableOrderItem | null>(null);
  loading = signal(true);
  submitting = signal(false);
  submitError = signal('');

  reason: ReturnReason = 'FAULTY';
  description = '';

  ngOnInit(): void {
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.returnsService.returnableItems().subscribe({
      next: (items) => { this.returnableItems.set(items); this.loading.set(false); },
      error: () => this.loading.set(false)
    });
    this.returnsService.myReturns().subscribe((r) => this.myReturns.set(r));
  }

  selectItem(item: ReturnableOrderItem): void {
    if (item.alreadyRequested) return;
    this.selectedItem.set(item);
    this.reason = 'FAULTY';
    this.description = '';
    this.submitError.set('');
  }

  submit(): void {
    const item = this.selectedItem();
    if (!item) return;
    this.submitting.set(true);
    this.submitError.set('');

    this.returnsService.create(item.orderId, item.orderItemId, this.reason, this.description || undefined).subscribe({
      next: () => {
        this.submitting.set(false);
        this.toastr.success('Return request submitted');
        this.selectedItem.set(null);
        this.load();
      },
      error: (err) => {
        this.submitting.set(false);
        this.submitError.set(err?.error?.message || 'Could not submit request. Please try again.');
      }
    });
  }
}
