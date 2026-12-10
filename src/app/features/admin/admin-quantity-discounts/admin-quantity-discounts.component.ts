import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { AdminAuthService } from '../../../core/services/admin-auth.service';

interface QuantityDiscountTier {
  id: number;
  minQty: number;
  discountPercent: number;
  isActive: boolean;
}

@Component({
  selector: 'tfa-admin-quantity-discounts',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <div class="d-flex justify-content-between align-items-center mb-4">
    <div>
      <h1 class="tfa-display fs-3 mb-1">Bundle / quantity discounts</h1>
      <p class="small text-muted mb-0">Cart-wide "buy more, save more" tiers. The single highest qualifying tier applies and stacks with any coupon or first-order offer.</p>
    </div>
    @if (isManager()) {
      <button class="btn tfa-btn-accent text-nowrap" (click)="showForm = !showForm; editingId = null; resetForm()">
        {{ showForm ? 'Close' : '+ New tier' }}
      </button>
    }
  </div>

  @if (showForm) {
    <div class="tfa-card rounded-3 p-4 mb-4">
      <div class="row g-3">
        <div class="col-md-4">
          <label class="form-label small">Minimum quantity (items in cart)</label>
          <input class="form-control" type="number" min="1" [(ngModel)]="form.minQty" />
        </div>
        <div class="col-md-4">
          <label class="form-label small">Discount percent</label>
          <input class="form-control" type="number" min="0.01" max="100" step="0.01" [(ngModel)]="form.discountPercent" />
        </div>
        <div class="col-md-4 d-flex align-items-end">
          <div class="form-check">
            <input class="form-check-input" type="checkbox" id="tierActive" [(ngModel)]="form.isActive" />
            <label class="form-check-label" for="tierActive">Active</label>
          </div>
        </div>
      </div>
      @if (error()) { <p class="text-danger small mt-2 mb-0">{{ error() }}</p> }
      <button class="btn tfa-btn-accent mt-3" (click)="save()">{{ editingId === null ? 'Create tier' : 'Save changes' }}</button>
    </div>
  }

  <div class="tfa-card rounded-3 p-3">
    <table class="table mb-0 align-middle">
      <thead><tr><th>Buy at least</th><th>Discount</th><th>Status</th><th class="text-end">Actions</th></tr></thead>
      <tbody>
        @for (t of tiers(); track t.id) {
          <tr>
            <td class="fw-semibold">{{ t.minQty }}+ items</td>
            <td>{{ t.discountPercent }}% off subtotal</td>
            <td><span class="badge" [class.bg-success]="t.isActive" [class.bg-secondary]="!t.isActive">
              {{ t.isActive ? 'Active' : 'Inactive' }}
            </span></td>
            <td class="text-end">
              @if (isManager()) {
                <button class="btn btn-sm btn-outline-secondary me-2" (click)="edit(t)">Edit</button>
                <button class="btn btn-sm btn-outline-danger" (click)="remove(t)">Delete</button>
              }
            </td>
          </tr>
        } @empty {
          <tr><td colspan="4" class="text-muted">No quantity discount tiers yet - add one to show a "buy more, save more" promotion at checkout.</td></tr>
        }
      </tbody>
    </table>
  </div>
  `
})
export class AdminQuantityDiscountsComponent implements OnInit {
  private http = inject(HttpClient);
  private adminAuth = inject(AdminAuthService);
  isManager = this.adminAuth.isManager;

  tiers = signal<QuantityDiscountTier[]>([]);
  showForm = false;
  editingId: number | null = null;
  error = signal('');

  form = { minQty: 3, discountPercent: 5, isActive: true };

  ngOnInit(): void { this.load(); }

  resetForm(): void {
    this.form = { minQty: 3, discountPercent: 5, isActive: true };
    this.error.set('');
  }

  load(): void {
    this.http.get<QuantityDiscountTier[]>(`${environment.apiBaseUrl}/admin/quantity-discounts`)
      .subscribe((r) => this.tiers.set(r));
  }

  edit(t: QuantityDiscountTier): void {
    this.editingId = t.id;
    this.form = { minQty: t.minQty, discountPercent: t.discountPercent, isActive: t.isActive };
    this.showForm = true;
    this.error.set('');
  }

  save(): void {
    if (!this.form.minQty || this.form.minQty < 1) {
      this.error.set('Minimum quantity must be at least 1.');
      return;
    }
    if (!this.form.discountPercent || this.form.discountPercent <= 0 || this.form.discountPercent > 100) {
      this.error.set('Discount percent must be between 0 and 100.');
      return;
    }

    const payload = { minQty: this.form.minQty, discountPercent: this.form.discountPercent, isActive: this.form.isActive };
    const req$ = this.editingId === null
      ? this.http.post(`${environment.apiBaseUrl}/admin/quantity-discounts`, payload)
      : this.http.put(`${environment.apiBaseUrl}/admin/quantity-discounts/${this.editingId}`, payload);

    req$.subscribe({
      next: () => { this.showForm = false; this.editingId = null; this.error.set(''); this.load(); },
      error: () => this.error.set('Could not save this tier - check the values and try again.')
    });
  }

  remove(t: QuantityDiscountTier): void {
    if (!confirm(`Delete the ${t.minQty}+ items tier?`)) return;
    this.http.delete(`${environment.apiBaseUrl}/admin/quantity-discounts/${t.id}`).subscribe(() => this.load());
  }
}
