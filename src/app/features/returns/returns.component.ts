import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { ReturnsService } from '../../core/services/returns.service';
import { UploadService } from '../../core/services/upload.service';
import { ExchangeVariantOption, ReturnableOrderItem, ReturnReason, ReturnRequestSummary } from '../../core/models/models';
import { statusBadgeClass } from '../../core/utils/status-badge';

const MAX_RETURN_PHOTOS = 4;

const REASONS: { value: ReturnReason; label: string }[] = [
  { value: 'FAULTY', label: 'Faulty or damaged item' },
  { value: 'WRONG_ITEM', label: 'Wrong item received' },
  { value: 'WRONG_SIZE', label: "Doesn't fit / wrong size" },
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
        <p class="text-muted small">Loading your orders...</p>
      } @else if (returnableItems().length === 0) {
        <p class="text-muted small">No eligible orders found yet.</p>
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

        <label class="form-label small mb-1">What would you like?</label>
        <div class="d-flex gap-2 mb-3">
          <button type="button" class="btn btn-sm flex-fill" [class.tfa-btn-accent]="requestType() === 'RETURN'"
                  [class.btn-outline-secondary]="requestType() !== 'RETURN'" (click)="setRequestType('RETURN')">
            Return &amp; refund
          </button>
          <button type="button" class="btn btn-sm flex-fill" [class.tfa-btn-accent]="requestType() === 'EXCHANGE'"
                  [class.btn-outline-secondary]="requestType() !== 'EXCHANGE'" (click)="setRequestType('EXCHANGE')">
            Exchange for a different size/color
          </button>
        </div>

        @if (requestType() === 'EXCHANGE') {
          <label class="form-label small mb-1">Exchange for</label>
          @if (loadingExchangeOptions()) {
            <p class="small text-muted mb-3">Loading available sizes/colors...</p>
          } @else if (exchangeOptions().length === 0) {
            <p class="small text-muted mb-3">No other size/color is currently available for this product.</p>
          } @else {
            <select class="form-select mb-3" [(ngModel)]="exchangeToVariantId">
              <option [ngValue]="null" disabled>Choose a size/color...</option>
              @for (opt of exchangeOptions(); track opt.variantId) {
                <option [value]="opt.variantId" [disabled]="opt.stockQty <= 0 && !opt.allowPreorder">
                  {{ opt.size }} {{ opt.color ? '· ' + opt.color : '' }}
                  {{ opt.stockQty <= 0 && !opt.allowPreorder ? '(out of stock)' : (opt.stockQty <= 0 && opt.allowPreorder ? '(pre-order)' : '') }}
                </option>
              }
            </select>
          }
        }

        <label class="form-label small mb-1">Reason</label>
        <select class="form-select mb-3" [(ngModel)]="reason">
          @for (r of reasons; track r.value) { <option [value]="r.value">{{ r.label }}</option> }
        </select>

        <label class="form-label small mb-1">Tell us more</label>
        <textarea class="form-control mb-3" rows="4" placeholder="Describe the issue or your question..."
                  [(ngModel)]="description"></textarea>

        <label class="form-label small mb-1">Photos (optional)</label>
        <p class="small text-muted mb-2">Add up to {{ maxPhotos }} photos to help us verify a faulty or incorrect item.</p>
        @if (photoPreviews().length > 0) {
          <div class="d-flex flex-wrap gap-2 mb-2">
            @for (preview of photoPreviews(); track preview; let i = $index) {
              <div class="position-relative">
                <img [src]="preview" alt="Selected photo" class="rounded-2"
                     style="width:72px; height:72px; object-fit:cover; border:1px solid var(--tp-border-primary);" />
                <button type="button" class="btn-close position-absolute"
                        style="top:4px; right:4px; background-color:#fff; border-radius:50%; width:16px; height:16px; padding:0;"
                        aria-label="Remove photo" (click)="removePhoto(i)"></button>
              </div>
            }
          </div>
        }
        @if (photoFiles().length < maxPhotos) {
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple class="form-control form-control-sm mb-3"
                 (change)="onPhotosSelected($event)" />
        }

        @if (submitError()) { <p class="text-danger small">{{ submitError() }}</p> }

        <button class="tp-btn tp-btn-2 w-100" [disabled]="submitting()" (click)="submit()">
          {{ submitting() ? (uploadingPhotos() ? 'Uploading photos...' : 'Submitting...') : 'Submit request' }}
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
                <div class="fw-semibold">
                  {{ r.productName }}
                  @if (r.type === 'EXCHANGE') { <span class="badge bg-info text-dark ms-1">Exchange</span> }
                </div>
                <div class="small text-muted">
                  {{ r.size }} {{ r.color ? '· ' + r.color : '' }} &middot; Order {{ r.orderNumber }} &middot; {{ r.createdAt | date:'mediumDate' }}
                </div>
                @if (r.type === 'EXCHANGE' && (r.exchangeToSize || r.exchangeToColor)) {
                  <div class="small text-muted">Exchanging for: {{ r.exchangeToSize }} {{ r.exchangeToColor ? '· ' + r.exchangeToColor : '' }}</div>
                }
                @if (r.photoUrls && r.photoUrls.length > 0) {
                  <div class="d-flex flex-wrap gap-2 mt-2">
                    @for (url of r.photoUrls; track url) {
                      <a [href]="url" target="_blank" rel="noopener">
                        <img [src]="url" alt="Return evidence photo" class="rounded-2"
                             style="width:56px; height:56px; object-fit:cover; border:1px solid var(--tp-border-primary);" />
                      </a>
                    }
                  </div>
                }
                @if (r.status === 'APPROVED' && r.pickupStatus && r.pickupStatus !== 'NOT_SCHEDULED') {
                  <div class="small text-muted mt-2">
                    @if (r.pickupStatus === 'SCHEDULED') {
                      <span class="text-success">Pickup scheduled</span>
                      @if (r.pickupCourierName) { &middot; {{ r.pickupCourierName }} }
                      @if (r.pickupAwbCode) { &middot; AWB {{ r.pickupAwbCode }} }
                    } @else if (r.pickupStatus === 'PICKED_UP') {
                      <span class="text-success">Item picked up</span>
                    } @else if (r.pickupStatus === 'FAILED') {
                      <span>We're arranging your pickup - you'll be updated shortly.</span>
                    }
                  </div>
                }
              </div>
              <span [class]="statusClass(r.status)">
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
  private uploadService = inject(UploadService);
  private toastr = inject(ToastrService);

  reasons = REASONS;
  maxPhotos = MAX_RETURN_PHOTOS;
  returnableItems = signal<ReturnableOrderItem[]>([]);
  myReturns = signal<ReturnRequestSummary[]>([]);
  selectedItem = signal<ReturnableOrderItem | null>(null);
  loading = signal(true);
  submitting = signal(false);
  uploadingPhotos = signal(false);
  submitError = signal('');

  photoFiles = signal<File[]>([]);
  photoPreviews = signal<string[]>([]);

  reason: ReturnReason = 'FAULTY';
  description = '';

  requestType = signal<'RETURN' | 'EXCHANGE'>('RETURN');
  exchangeOptions = signal<ExchangeVariantOption[]>([]);
  loadingExchangeOptions = signal(false);
  exchangeToVariantId: string | null = null;

  ngOnInit(): void {
    this.load();
  }

  // Delegates to the shared status-color system (core/utils/status-badge.ts) so a badge means
  // the same thing everywhere in the store, not just on this page.
  statusClass(status: string): string {
    return statusBadgeClass(status);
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
    this.requestType.set('RETURN');
    this.exchangeOptions.set([]);
    this.exchangeToVariantId = null;
    this.clearPhotos();
  }

  setRequestType(type: 'RETURN' | 'EXCHANGE'): void {
    this.requestType.set(type);
    const item = this.selectedItem();
    if (type === 'EXCHANGE' && item && this.exchangeOptions().length === 0) {
      this.loadingExchangeOptions.set(true);
      this.returnsService.exchangeOptions(item.orderItemId).subscribe({
        next: (options) => { this.exchangeOptions.set(options); this.loadingExchangeOptions.set(false); },
        error: () => this.loadingExchangeOptions.set(false)
      });
    }
  }

  onPhotosSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const picked = Array.from(input.files ?? []);
    input.value = ''; // allow re-picking the same file name later

    const remainingSlots = this.maxPhotos - this.photoFiles().length;
    const accepted = picked.slice(0, remainingSlots);
    if (picked.length > accepted.length) {
      this.toastr.warning(`Only ${this.maxPhotos} photos can be attached.`);
    }

    this.photoFiles.update((files) => [...files, ...accepted]);
    this.photoPreviews.update((previews) => [...previews, ...accepted.map((f) => URL.createObjectURL(f))]);
  }

  removePhoto(index: number): void {
    URL.revokeObjectURL(this.photoPreviews()[index]);
    this.photoFiles.update((files) => files.filter((_, i) => i !== index));
    this.photoPreviews.update((previews) => previews.filter((_, i) => i !== index));
  }

  private clearPhotos(): void {
    this.photoPreviews().forEach((url) => URL.revokeObjectURL(url));
    this.photoFiles.set([]);
    this.photoPreviews.set([]);
  }

  submit(): void {
    const item = this.selectedItem();
    if (!item) return;

    if (this.requestType() === 'EXCHANGE' && !this.exchangeToVariantId) {
      this.submitError.set('Choose a size/color to exchange into.');
      return;
    }

    this.submitting.set(true);
    this.submitError.set('');

    this.returnsService.create(item.orderId, item.orderItemId, this.reason, this.description || undefined,
      this.requestType(), this.requestType() === 'EXCHANGE' ? this.exchangeToVariantId! : undefined).subscribe({
      next: (res) => this.uploadPhotosThenFinish(res.id),
      error: (err) => {
        this.submitting.set(false);
        this.submitError.set(err?.error?.message || 'Could not submit request. Please try again.');
      }
    });
  }

  private uploadPhotosThenFinish(returnRequestId: string): void {
    const files = this.photoFiles();
    if (files.length === 0) {
      this.finishSubmit();
      return;
    }

    this.uploadingPhotos.set(true);
    let remaining = files.length;
    let failures = 0;

    files.forEach((file) => {
      this.uploadService.uploadReturnPhoto(returnRequestId, file).subscribe({
        next: () => { remaining--; if (remaining === 0) this.finishSubmit(failures); },
        error: () => { failures++; remaining--; if (remaining === 0) this.finishSubmit(failures); }
      });
    });
  }

  private finishSubmit(photoFailures = 0): void {
    this.submitting.set(false);
    this.uploadingPhotos.set(false);
    this.toastr.success('Return request submitted');
    if (photoFailures > 0) {
      this.toastr.warning(`${photoFailures} photo(s) could not be uploaded.`);
    }
    this.selectedItem.set(null);
    this.clearPhotos();
    this.load();
  }
}
