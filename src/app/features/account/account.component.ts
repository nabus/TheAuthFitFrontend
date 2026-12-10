import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { PagedResult } from '../../core/models/models';
import { statusBadgeClass, statusBadgeLabel } from '../../core/utils/status-badge';
import { SearchableSelectComponent } from '../../core/components/searchable-select.component';
import { INDIAN_STATES_AND_UTS } from '../../core/utils/indian-states';
import { environment } from '../../../environments/environment';

type DatePreset = 'thisMonth' | 'lastMonth' | 'last3Months' | 'custom';

declare const Razorpay: any;

interface OrderSummary { id: string; orderNumber: string; totalAmount: number; status: string; paymentStatus: string; placedAt: string; }
interface SavedAddress {
  id: string; label?: string; line1: string; line2?: string; landmark?: string;
  city: string; state: string; pincode: string; country: string; isDefault: boolean;
}

const ADDRESS_TYPES = ['Home', 'Work', 'Other'] as const;

@Component({
  selector: 'tfa-account',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, SearchableSelectComponent],
  template: `
  <div class="container tfa-account py-5">
    @if (message()) { <div class="alert alert-info py-2">{{ message() }}</div> }
    <div class="tfa-account-head">
      <div>
        <h1 class="fs-2 mb-1" style="font-family: var(--tp-ff-heading);">My account</h1>
        <p class="text-muted mb-0">{{ auth.currentUser()?.fullName || 'Welcome back' }} · {{ auth.currentUser()?.phone }}</p>
      </div>
      <button class="btn btn-sm tfa-account-btn tfa-signout-mobile" (click)="logout()">
        <i class="bi bi-box-arrow-right"></i> Sign out
      </button>
      <div class="tfa-account-actions">
        <a routerLink="/account/profile" class="btn btn-sm tfa-account-btn">Edit profile</a>
        <a routerLink="/account/wishlist" class="btn btn-sm tfa-account-btn">My wishlist</a>
        <a routerLink="/account/refer" class="btn btn-sm tfa-account-btn">Refer & earn</a>
        <a routerLink="/account/loyalty" class="btn btn-sm tfa-account-btn">My loyalty points</a>
        <a routerLink="/returns" class="btn btn-sm tfa-account-btn">Request a return</a>
        <button class="btn btn-sm tfa-account-btn tfa-signout-desktop" (click)="logout()">
          <i class="bi bi-box-arrow-right"></i> Sign out
        </button>
      </div>
    </div>

    <h2 class="fs-5 mb-3">Order history</h2>

    <div class="tfa-order-filters mb-3">
      <div class="btn-group btn-group-sm" role="group">
        <button type="button" class="btn tfa-preset-btn" [class.active]="datePreset()==='thisMonth'" (click)="setPreset('thisMonth')">This month</button>
        <button type="button" class="btn tfa-preset-btn" [class.active]="datePreset()==='lastMonth'" (click)="setPreset('lastMonth')">Last month</button>
        <button type="button" class="btn tfa-preset-btn" [class.active]="datePreset()==='last3Months'" (click)="setPreset('last3Months')">Last 3 months</button>
        <button type="button" class="btn tfa-preset-btn" [class.active]="datePreset()==='custom'" (click)="setPreset('custom')">Custom range</button>
      </div>
      @if (datePreset() === 'custom') {
        <div class="tfa-custom-range">
          <label class="tfa-date-field">
            <span>From</span>
            <input type="date" class="form-control form-control-sm" [(ngModel)]="customFrom" (change)="applyFilters()" />
          </label>
          <label class="tfa-date-field">
            <span>To</span>
            <input type="date" class="form-control form-control-sm" [(ngModel)]="customTo" (change)="applyFilters()" />
          </label>
        </div>
      }
      <input class="form-control form-control-sm" style="max-width:200px;" placeholder="Search order ID"
             [(ngModel)]="orderIdFilter" (ngModelChange)="scheduleFilterApply()" />
    </div>

    <div class="rounded-3 p-3 d-none d-md-block" style="border:1px solid var(--tp-border-primary);">
      <table class="table mb-0">
        <thead><tr><th>Order #</th><th>Total</th><th>Status</th><th>Payment</th><th>Placed</th><th></th></tr></thead>
        <tbody>
          @for (o of orders(); track o.id) {
            <tr>
              <td class="fw-semibold"><a [routerLink]="['/account/orders', o.id]">{{ o.orderNumber }}</a></td>
              <td>&#8377;{{ o.totalAmount }}</td>
              <td><span [class]="orderStatusClass(o.status)">{{ orderStatusLabel(o.status) }}</span></td>
              <td><span [class]="paymentStatusClass(o.paymentStatus)">{{ o.paymentStatus }}</span></td>
              <td>{{ o.placedAt | date:'mediumDate' }}</td>
              <td class="text-end text-nowrap">
                <a [routerLink]="['/account/orders', o.id]" class="tp-btn tp-btn-border py-1 px-3 me-2">Track order</a>
                @if (o.status === 'PENDING_PAYMENT') {
                  <button class="tp-btn tp-btn-2 py-1 px-3" [disabled]="payingId() === o.id" (click)="payNow(o)">
                    {{ payingId() === o.id ? 'Opening...' : 'Pay now' }}
                  </button>
                }
              </td>
            </tr>
          } @empty {
            <tr><td colspan="6" class="text-muted">No orders yet.</td></tr>
          }
        </tbody>
      </table>
    </div>

    <div class="d-md-none">
      @if (orders().length === 0) {
        <p class="text-muted">No orders yet.</p>
      } @else {
        <div class="tfa-order-list">
          @for (o of orders(); track o.id) {
            <div class="tfa-order-card">
              <div class="tfa-order-card-top">
                <a [routerLink]="['/account/orders', o.id]" class="tfa-order-number">{{ o.orderNumber }}</a>
                <span class="tfa-order-date">{{ o.placedAt | date:'mediumDate' }}</span>
              </div>
              <div class="tfa-order-card-rows">
                <div class="tfa-order-row"><span>Total</span><span class="fw-semibold">&#8377;{{ o.totalAmount }}</span></div>
                <div class="tfa-order-row"><span>Status</span><span [class]="orderStatusClass(o.status)">{{ orderStatusLabel(o.status) }}</span></div>
                <div class="tfa-order-row"><span>Payment</span><span [class]="paymentStatusClass(o.paymentStatus)">{{ o.paymentStatus }}</span></div>
              </div>
              <div class="tfa-order-card-actions">
                <a [routerLink]="['/account/orders', o.id]" class="tp-btn tp-btn-border py-1 px-3">Track order</a>
                @if (o.status === 'PENDING_PAYMENT') {
                  <button class="tp-btn tp-btn-2 py-1 px-3" [disabled]="payingId() === o.id" (click)="payNow(o)">
                    {{ payingId() === o.id ? 'Opening...' : 'Pay now' }}
                  </button>
                }
              </div>
            </div>
          }
        </div>
      }
    </div>

    @if (totalCount() > pageSize) {
      <div class="d-flex justify-content-between align-items-center mt-3">
        <span class="small text-muted">Page {{ page() }} of {{ totalPages() }} &middot; {{ totalCount() }} order{{ totalCount() === 1 ? '' : 's' }}</span>
        <div class="btn-group btn-group-sm">
          <button type="button" class="btn tfa-preset-btn" [disabled]="page() <= 1" (click)="goToPage(page() - 1)">Previous</button>
          <button type="button" class="btn tfa-preset-btn" [disabled]="page() >= totalPages()" (click)="goToPage(page() + 1)">Next</button>
        </div>
      </div>
    }

    <h2 class="fs-5 mb-3 mt-5">Saved addresses</h2>
    <div class="rounded-3 p-3" style="border:1px solid var(--tp-border-primary);">
      @if (showAddressForm() && !editingAddressId()) {
        <ng-container [ngTemplateOutlet]="addressFormTpl"></ng-container>
      }
      @if (addresses().length === 0 && !showAddressForm()) {
        <p class="text-muted mb-0">No saved addresses yet - these are added automatically the first time you check out, or you can add one below.</p>
      } @else {
        <div class="d-flex flex-column gap-2">
          @for (a of addresses(); track a.id) {
            @if (editingAddressId() === a.id) {
              <ng-container [ngTemplateOutlet]="addressFormTpl"></ng-container>
            } @else {
              <div class="p-2 rounded-3" style="border:1px solid var(--tp-border-primary);">
                @if (confirmDeleteId() === a.id) {
                  <p class="mb-2 small">Delete this address?</p>
                  <div class="d-flex gap-2">
                    <button type="button" class="btn btn-sm btn-danger" [disabled]="deletingId() === a.id" (click)="confirmDelete(a.id)">
                      {{ deletingId() === a.id ? 'Deleting...' : 'Yes, delete' }}
                    </button>
                    <button type="button" class="btn btn-sm btn-link" (click)="confirmDeleteId.set(null)">Cancel</button>
                  </div>
                } @else {
                  <div class="d-flex justify-content-between align-items-start gap-2">
                    <div>
                      @if (a.label) { <div class="fw-semibold">{{ a.label }} @if (a.isDefault) { <span class="text-muted small">(default)</span> }</div> }
                      <div class="small text-muted">
                        {{ a.line1 }}@if (a.line2) {, {{ a.line2 }}}, {{ a.city }}, {{ a.state }} {{ a.pincode }}
                        @if (a.landmark) { <br />Landmark: {{ a.landmark }} }
                      </div>
                    </div>
                    <div class="d-flex flex-column flex-sm-row gap-1 align-self-start">
                      <button type="button" class="btn btn-sm btn-link px-0" [disabled]="showAddressForm()" (click)="editAddress(a)">Edit</button>
                      <button type="button" class="btn btn-sm btn-link px-0 text-danger" (click)="confirmDeleteId.set(a.id)">Remove</button>
                    </div>
                  </div>
                }
              </div>
            }
          }
        </div>
      }

      @if (!showAddressForm()) {
        <div class="mt-2">
          @if (addresses().length < maxAddresses) {
            <button type="button" class="btn btn-sm" style="border:1px solid var(--tp-border-primary);" (click)="startNewAddress()">+ Add new address</button>
          } @else {
            <p class="small text-muted mb-0">You've saved the maximum of {{ maxAddresses }} addresses. Remove one to add another.</p>
          }
        </div>
      }
      <p class="small text-muted mt-2 mb-0">{{ addresses().length }} / {{ maxAddresses }} saved.</p>
    </div>
  </div>

  <ng-template #addressFormTpl>
    <div class="rounded-3 p-3 mb-2" style="border:1px solid var(--tp-border-primary); background: var(--tp-grey-7, #f8f8f8);">
      <h3 class="fs-6 fw-semibold mb-3">{{ editingAddressId() ? 'Edit address' : 'New address' }}</h3>
      <div class="row g-3">
        <div class="col-12">
          <label class="small text-muted mb-1 d-block">Address type</label>
          <div class="d-flex gap-2">
            @for (t of addressTypes; track t) {
              <button type="button" class="btn btn-sm" [class.active]="addressForm.label === t"
                      style="border:1px solid var(--tp-border-primary);"
                      [style.background]="addressForm.label === t ? 'var(--tfa-moss, #4A5A3F)' : 'transparent'"
                      [style.color]="addressForm.label === t ? '#fff' : 'inherit'"
                      [style.borderColor]="addressForm.label === t ? 'var(--tfa-moss, #4A5A3F)' : 'var(--tp-border-primary)'"
                      (click)="addressForm.label = t">{{ t }}</button>
            }
          </div>
        </div>
        <div class="col-12">
          <input class="form-control" [class.is-invalid]="addressFieldErrors().line1" placeholder="Address line 1 *" name="line1"
                 [ngModel]="addressForm.line1" (ngModelChange)="onAddressFieldChange('line1', $event)" />
          @if (addressFieldErrors().line1) { <p class="small text-danger mt-1 mb-0">{{ addressFieldErrors().line1 }}</p> }
        </div>
        <div class="col-12"><input class="form-control" placeholder="Address line 2 (optional)" name="line2" [(ngModel)]="addressForm.line2" /></div>
        <div class="col-12"><input class="form-control" placeholder="Landmark (optional) - e.g. Near City Mall" name="landmark" [(ngModel)]="addressForm.landmark" /></div>
        <div class="col-md-4">
          <input class="form-control" [class.is-invalid]="addressFieldErrors().city" placeholder="City *" name="city"
                 [ngModel]="addressForm.city" (ngModelChange)="onAddressFieldChange('city', $event)" />
          @if (addressFieldErrors().city) { <p class="small text-danger mt-1 mb-0">{{ addressFieldErrors().city }}</p> }
        </div>
        <div class="col-md-4">
          <tfa-searchable-select [options]="indianStates" [invalid]="!!addressFieldErrors().state" placeholder="State *"
                 [value]="addressForm.state" (valueChange)="onAddressFieldChange('state', $event)" />
          @if (addressFieldErrors().state) { <p class="small text-danger mt-1 mb-0">{{ addressFieldErrors().state }}</p> }
        </div>
        <div class="col-md-4">
          <input class="form-control" [class.is-invalid]="addressFieldErrors().pincode" placeholder="Pincode *" inputmode="numeric" maxlength="6" name="pincode"
                 [ngModel]="addressForm.pincode" (ngModelChange)="onPincodeChange($event)" />
          @if (addressFieldErrors().pincode) { <p class="small text-danger mt-1 mb-0">{{ addressFieldErrors().pincode }}</p> }
        </div>
      </div>

      @if (addressError()) { <p class="text-danger small mt-3 mb-0">{{ addressError() }}</p> }

      <div class="d-flex gap-2 mt-3">
        <button type="button" class="tp-btn tp-btn-2 py-2 px-4" [disabled]="addressSaving()" (click)="saveAddress()">
          {{ addressSaving() ? 'Saving...' : (editingAddressId() ? 'Save changes' : 'Add address') }}
        </button>
        <button type="button" class="btn btn-sm btn-link" (click)="cancelAddressForm()">Cancel</button>
      </div>
    </div>
  </ng-template>
  `,
  styles: [`
    .tfa-account-head {
      position: relative;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 1.5rem;
      margin-bottom: 2.5rem;
    }
    .tfa-account-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
    .tfa-account-btn { border: 1px solid var(--tp-border-primary); white-space: nowrap; }
    .tfa-account-btn i { margin-right: 0.3rem; font-size: 0.9em; }
    .tfa-signout-mobile { display: none; }

    .tfa-order-filters { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
    .tfa-preset-btn { border: 1px solid var(--tp-border-primary); }
    .tfa-preset-btn.active { background: var(--tfa-moss, #4A5A3F); border-color: var(--tfa-moss, #4A5A3F); color: #fff; }
    .tfa-custom-range {
      display: flex;
      align-items: flex-end;
      gap: 1rem;
      padding: 0.5rem 0.75rem;
      background: var(--tfa-bg, #F7F5EF);
      border-radius: 6px;
      flex-wrap: wrap;
    }
    .tfa-date-field { display: flex; flex-direction: column; gap: 0.25rem; margin: 0; }
    .tfa-date-field span { font-size: 0.75rem; color: #8a8980; }
    .tfa-date-field input { min-width: 150px; }
    @media (max-width: 576px) {
      .tfa-preset-btn { font-size: 0.8rem; padding: 0.25rem 0.5rem; }
    }

    .tfa-order-list { display: flex; flex-direction: column; gap: 0.75rem; }
    .tfa-order-card {
      border: 1px solid var(--tfa-line, #D9D3C5);
      border-radius: 6px;
      padding: 0.9rem 1rem;
    }
    .tfa-order-card-top {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: 0.6rem;
      padding-bottom: 0.6rem;
      border-bottom: 1px solid var(--tfa-line, #D9D3C5);
    }
    .tfa-order-number { font-weight: 600; font-size: 0.85rem; }
    .tfa-order-date { font-size: 0.72rem; color: #8a8980; }
    .tfa-order-card-rows { display: flex; flex-direction: column; gap: 0.35rem; margin-bottom: 0.8rem; }
    .tfa-order-row { display: flex; justify-content: space-between; align-items: center; font-size: 0.78rem; }
    .tfa-order-row .badge { font-size: 0.7rem; }
    .tfa-order-row span:first-child { color: #8a8980; }
    .tfa-order-card-actions { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    .tfa-order-card-actions > * { flex: 1; text-align: center; font-size: 0.8rem; }

    @media (max-width: 575px) {
      .tfa-account { padding-top: 1.75rem !important; }
      .tfa-account-head { flex-direction: column; gap: 1rem; margin-bottom: 2rem; padding-right: 95px; }
      .tfa-account-head h1 { font-size: 1.6rem; }
      .tfa-signout-mobile {
        display: inline-flex;
        position: absolute;
        top: 0;
        right: 0;
        font-size: 0.8rem;
        padding: 0.35rem 0.6rem;
      }
      .tfa-signout-desktop { display: none; }
      .tfa-account-actions {
        flex-wrap: nowrap;
        overflow-x: auto;
        padding-bottom: 0.25rem;
        margin: 0 -1px;
      }
      .tfa-account-btn { font-size: 0.8rem; padding: 0.35rem 0.6rem; }
      .tfa-account-btn i { font-size: 0.85em; }
    }
  `]
})
export class AccountComponent implements OnInit {
  auth = inject(AuthService);
  private http = inject(HttpClient);
  private cart = inject(CartService);
  private router = inject(Router);
  orders = signal<OrderSummary[]>([]);
  addresses = signal<SavedAddress[]>([]);
  readonly maxAddresses = 5;
  payingId = signal<string | null>(null);
  message = signal('');

  // ---------- Saved addresses: add/edit form ----------
  // Editing opens the form in place of that address's own card (see the #addressFormTpl
  // template, reused for both "add new" and "edit" below) rather than in a separate block, so
  // there's no ambiguity about which address is being changed, and saving updates that same
  // card in place.
  showAddressForm = signal(false);
  // Set while the form holds an existing saved address rather than a brand-new one (via
  // editAddress() below) - saveAddress() checks this to PUT an update instead of POSTing a
  // duplicate. Null means "adding a new address".
  editingAddressId = signal<string | null>(null);
  addressForm = { label: 'Home' as string, line1: '', line2: '', landmark: '', city: '', state: '', pincode: '', country: 'India' };
  addressFieldErrors = signal<{ line1?: string; city?: string; state?: string; pincode?: string }>({});
  addressSaving = signal(false);
  addressError = signal('');
  confirmDeleteId = signal<string | null>(null);
  deletingId = signal<string | null>(null);
  readonly addressTypes = ADDRESS_TYPES;
  readonly indianStates = INDIAN_STATES_AND_UTS;

  // ---------- Order history: filters + pagination ----------
  // Defaults to "This month" so a shopper's whole order history doesn't load at once - see
  // resolveDateRange() for how each preset becomes a concrete from/to date sent to the server.
  datePreset = signal<DatePreset>('thisMonth');
  customFrom = '';
  customTo = '';
  orderIdFilter = '';
  page = signal(1);
  totalCount = signal(0);
  readonly pageSize = 10;
  totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize)));
  private filterDebounce?: ReturnType<typeof setTimeout>;

  ngOnInit(): void {
    this.loadOrders();
    this.loadAddresses();
    this.loadRazorpayScript();
  }

  setPreset(preset: DatePreset): void {
    this.datePreset.set(preset);
    if (preset !== 'custom') this.applyFilters();
  }

  /** Debounced so the order-ID box doesn't fire a request on every keystroke - same pattern
   * as the Shop page's price-range slider. */
  scheduleFilterApply(): void {
    clearTimeout(this.filterDebounce);
    this.filterDebounce = setTimeout(() => this.applyFilters(), 350);
  }

  applyFilters(): void {
    this.page.set(1);
    this.loadOrders();
  }

  goToPage(p: number): void {
    if (p < 1 || p > this.totalPages()) return;
    this.page.set(p);
    this.loadOrders();
  }

  private fmtDate(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  /** Resolves the active preset (or the custom pair) into concrete from/to calendar dates to
   * send to the server. Built from local date parts rather than toISOString(), which would
   * shift by the browser's UTC offset and silently drop/add a day for anyone not on UTC. */
  private resolveDateRange(): { from: string | null; to: string | null } {
    const now = new Date();
    switch (this.datePreset()) {
      case 'thisMonth': {
        const from = new Date(now.getFullYear(), now.getMonth(), 1);
        return { from: this.fmtDate(from), to: this.fmtDate(now) };
      }
      case 'lastMonth': {
        const from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const to = new Date(now.getFullYear(), now.getMonth(), 0);
        return { from: this.fmtDate(from), to: this.fmtDate(to) };
      }
      case 'last3Months': {
        const from = new Date(now.getFullYear(), now.getMonth() - 2, 1);
        return { from: this.fmtDate(from), to: this.fmtDate(now) };
      }
      case 'custom':
        return { from: this.customFrom || null, to: this.customTo || null };
    }
  }

  private loadAddresses(): void {
    this.http.get<SavedAddress[]>(`${environment.apiBaseUrl}/orders/addresses`).subscribe((r) => this.addresses.set(r));
  }

  startNewAddress(): void {
    this.editingAddressId.set(null);
    this.addressForm = { label: 'Home', line1: '', line2: '', landmark: '', city: '', state: '', pincode: '', country: 'India' };
    this.addressFieldErrors.set({});
    this.addressError.set('');
    this.showAddressForm.set(true);
  }

  editAddress(a: SavedAddress): void {
    this.editingAddressId.set(a.id);
    this.addressForm = {
      label: a.label || 'Home', line1: a.line1, line2: a.line2 || '', landmark: a.landmark || '',
      city: a.city, state: a.state, pincode: a.pincode, country: a.country || 'India'
    };
    this.addressFieldErrors.set({});
    this.addressError.set('');
    this.showAddressForm.set(true);
  }

  cancelAddressForm(): void {
    this.showAddressForm.set(false);
    this.editingAddressId.set(null);
    this.addressFieldErrors.set({});
    this.addressError.set('');
  }

  /** Re-run on every keystroke (see the template's (ngModelChange) handlers) so a red error
   * clears the instant it's actually fixed instead of staying stuck until the next Save click. */
  private validateAddressField(field: 'line1' | 'city' | 'state' | 'pincode'): void {
    const next = { ...this.addressFieldErrors() };
    switch (field) {
      case 'line1':
        if (this.addressForm.line1.trim()) delete next.line1; else next.line1 = 'Address line 1 is required.';
        break;
      case 'city':
        if (this.addressForm.city.trim()) delete next.city; else next.city = 'City is required.';
        break;
      case 'state':
        if (this.addressForm.state.trim()) delete next.state; else next.state = 'State is required.';
        break;
      case 'pincode':
        if (!this.addressForm.pincode.trim()) next.pincode = 'Pincode is required.';
        else if (this.addressForm.pincode.length !== 6) next.pincode = 'Enter a valid 6-digit pincode.';
        else delete next.pincode;
        break;
    }
    this.addressFieldErrors.set(next);
  }

  onAddressFieldChange(field: 'line1' | 'city' | 'state', value: string): void {
    this.addressForm[field] = value;
    this.validateAddressField(field);
  }

  onPincodeChange(value: string): void {
    this.addressForm.pincode = (value || '').replace(/\D/g, '').slice(0, 6);
    this.validateAddressField('pincode');
  }

  saveAddress(): void {
    this.addressError.set('');
    this.validateAddressField('line1');
    this.validateAddressField('city');
    this.validateAddressField('state');
    this.validateAddressField('pincode');
    if (Object.keys(this.addressFieldErrors()).length > 0) {
      this.addressError.set('Please fix the highlighted fields.');
      return;
    }

    this.addressSaving.set(true);
    const editingId = this.editingAddressId();
    const save$ = editingId
      ? this.http.put<SavedAddress>(`${environment.apiBaseUrl}/orders/addresses/${editingId}`, this.addressForm)
      : this.http.post<SavedAddress>(`${environment.apiBaseUrl}/orders/addresses`, this.addressForm);

    save$.subscribe({
      next: (savedAddress) => {
        // Same array position for an edit - so the card that had the edit form open is the
        // one that updates, exactly where it already was.
        this.addresses.update((list) => {
          const exists = list.some((a) => a.id === savedAddress.id);
          return exists ? list.map((a) => a.id === savedAddress.id ? savedAddress : a) : [...list, savedAddress];
        });
        this.addressSaving.set(false);
        this.showAddressForm.set(false);
        this.editingAddressId.set(null);
        this.message.set(editingId ? 'Address updated.' : 'Address added.');
      },
      error: (err) => {
        this.addressSaving.set(false);
        this.addressError.set(err?.error?.message ?? 'Could not save this address. Please try again.');
      }
    });
  }

  confirmDelete(id: string): void {
    this.deletingId.set(id);
    this.http.delete(`${environment.apiBaseUrl}/orders/addresses/${id}`).subscribe({
      next: () => {
        this.addresses.update((list) => list.filter((a) => a.id !== id));
        this.deletingId.set(null);
        this.confirmDeleteId.set(null);
        this.message.set('Address removed.');
      },
      error: () => {
        this.deletingId.set(null);
        this.message.set('Could not remove that address. Please try again.');
      }
    });
  }

  private loadOrders(): void {
    const { from, to } = this.resolveDateRange();
    const params: Record<string, string | number> = { page: this.page(), pageSize: this.pageSize };
    if (from) params['dateFrom'] = from;
    if (to) params['dateTo'] = to;
    const q = this.orderIdFilter.trim();
    if (q) params['orderNumber'] = q;

    this.http.get<PagedResult<OrderSummary>>(`${environment.apiBaseUrl}/orders/my`, { params }).subscribe((r) => {
      this.orders.set(r.items);
      this.totalCount.set(r.totalCount);
    });
  }

  /** PENDING_PAYMENT -> "PENDING PAYMENT" - same all-caps badge look as the Returns page, just
   * with the underscore swapped for a space so it reads cleanly inside a small badge. */
  // Delegates to the shared status-color system (core/utils/status-badge.ts) so a badge means
  // the same thing everywhere in the store, not just on this page.
  orderStatusLabel(status: string): string {
    return statusBadgeLabel(status);
  }

  orderStatusClass(status: string): string {
    return statusBadgeClass(status);
  }

  paymentStatusClass(status: string): string {
    return statusBadgeClass(status);
  }

  private loadRazorpayScript(): void {
    if (document.getElementById('razorpay-checkout-js')) return;
    const script = document.createElement('script');
    script.id = 'razorpay-checkout-js';
    script.src = environment.razorpayCheckoutScriptUrl;
    document.body.appendChild(script);
  }

  /** Retry payment for an unpaid order: get a fresh Razorpay order, then reopen the widget. */
  payNow(o: OrderSummary): void {
    this.payingId.set(o.id);
    this.message.set('');
    this.http.post<any>(`${environment.apiBaseUrl}/orders/${o.id}/pay`, {}).subscribe({
      next: (order) => {
        const rzp = new Razorpay({
          key: order.razorpayKeyId,
          amount: Math.round(order.totalAmount * 100),
          currency: 'INR',
          name: 'The Auth Fit',
          description: `Order ${order.orderNumber}`,
          order_id: order.razorpayOrderId,
          prefill: { contact: this.auth.currentUser()?.phone, email: this.auth.currentUser()?.email },
          theme: { color: '#B8863F' },
          handler: (response: any) => this.verify(order.orderId, response),
          modal: { ondismiss: () => this.payingId.set(null) }
        });
        rzp.open();
      },
      error: (err) => {
        this.payingId.set(null);
        this.message.set(typeof err?.error === 'string' ? err.error : 'Could not start payment. Please try again.');
      }
    });
  }

  private verify(orderId: string, response: any): void {
    this.http.post(`${environment.apiBaseUrl}/orders/verify-payment`, {
      orderId,
      razorpayOrderId: response.razorpay_order_id,
      razorpayPaymentId: response.razorpay_payment_id,
      razorpaySignature: response.razorpay_signature,
      sessionId: this.cart.sessionId
    }).subscribe({
      next: () => { this.cart.refresh().subscribe(); this.payingId.set(null); this.message.set('Payment successful - your order is confirmed.'); this.loadOrders(); },
      error: () => { this.payingId.set(null); this.message.set('Payment verification failed. Please contact support.'); }
    });
  }

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/']);
  }
}
