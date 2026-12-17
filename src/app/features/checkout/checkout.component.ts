import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { CartService } from '../../core/services/cart.service';
import { AuthService } from '../../core/services/auth.service';
import { ReferralService } from '../../core/services/referral.service';
import { LoyaltyService } from '../../core/services/loyalty.service';
import { LoyaltyBalance } from '../../core/models/models';
import { environment } from '../../../environments/environment';
import { SearchableSelectComponent } from '../../core/components/searchable-select.component';
import { INDIAN_STATES_AND_UTS } from '../../core/utils/indian-states';

declare const Razorpay: any;

interface CreateOrderResponse {
  orderId: string; orderNumber: string; totalAmount: number;
  razorpayOrderId: string; razorpayKeyId: string;
}

interface SavedAddress {
  id: string; label?: string; line1: string; line2?: string; landmark?: string;
  city: string; state: string; pincode: string; country: string; isDefault: boolean;
}

const ADDRESS_TYPES = ['Home', 'Work', 'Other'] as const;

/**
 * Reached only once customerAuthGuard confirms the shopper is logged in (phone
 * OTP-verified). Collects/creates a shipping address, calls /orders/checkout to get a
 * Razorpay order, then launches Razorpay's checkout widget - which itself offers UPI,
 * cards, netbanking and wallets without any extra integration work here.
 */
@Component({
  selector: 'tfa-checkout',
  standalone: true,
  imports: [CommonModule, FormsModule, SearchableSelectComponent],
  template: `
  <div class="container py-5" style="max-width: 1040px;">
    <h1 class="fs-2 mb-4" style="font-family: var(--tp-ff-heading);">Checkout</h1>

    <form (ngSubmit)="placeOrder()">
    <div class="row g-4">
    <div class="col-lg-7">

    <div class="rounded-3 p-4 mb-4" style="border:1px solid var(--tp-border-primary);">
      <h2 class="fs-5 mb-3">Shipping address</h2>

      @if (showNewAddressForm() || editingAddressId()) {
        <ng-container [ngTemplateOutlet]="addressFormTpl"></ng-container>
      } @else {
        @if (selectedAddress(); as sel) {
          <!-- Collapsed: only the chosen address is shown, so it never gets mistaken for a
               list to re-pick from on every visit - "Select a different address" opens the
               full list below instead. -->
          <div class="d-flex gap-2 p-3 rounded-3 mb-2" style="border:1px solid var(--tp-border-primary);">
            <i class="bi bi-geo-alt-fill mt-1 text-muted"></i>
            <div class="flex-grow-1">
              @if (sel.label) { <div class="fw-semibold">{{ sel.label }} @if (sel.isDefault) { <span class="text-muted small">(default)</span> }</div> }
              <div class="small text-muted">
                {{ sel.line1 }}@if (sel.line2) {, {{ sel.line2 }}}, {{ sel.city }}, {{ sel.state }} {{ sel.pincode }}
                @if (sel.landmark) { <br />Landmark: {{ sel.landmark }} }
              </div>
            </div>
            <button type="button" class="btn btn-sm btn-link align-self-start px-0" (click)="editAddress(sel)">Edit</button>
          </div>
          <div class="d-flex flex-wrap gap-3 mb-3">
            @if (savedAddresses().length > 1) {
              <button type="button" class="btn btn-sm btn-link px-0" (click)="showAddressChooser.set(true)">Select a different address</button>
            }
            @if (savedAddresses().length < maxAddresses) {
              <button type="button" class="btn btn-sm btn-link px-0" (click)="startNewAddress()">+ Add new address</button>
            }
          </div>
        } @else if (savedAddresses().length === 0) {
          <!-- No saved addresses at all yet - loadSavedAddresses() already falls back to
               showNewAddressForm() in this case, so this branch is effectively unreached, kept
               only as a safe default rather than showing nothing. -->
          <button type="button" class="btn btn-sm" style="border:1px solid var(--tp-border-primary);" (click)="startNewAddress()">+ Add new address</button>
        }

        @if (showAddressChooser()) {
          <div class="d-flex flex-column gap-2 mb-2 pt-2 border-top">
            @for (a of savedAddresses(); track a.id) {
              <label class="d-flex gap-2 p-3 rounded-3"
                     style="border:1px solid var(--tp-border-primary); cursor:pointer;"
                     [style.borderColor]="selectedAddressId() === a.id ? 'var(--tp-theme-primary, #0989FF)' : 'var(--tp-border-primary)'">
                <input type="radio" name="savedAddress" class="mt-1" [checked]="selectedAddressId() === a.id"
                       (change)="selectSavedAddress(a.id)" />
                <div class="flex-grow-1">
                  @if (a.label) { <div class="fw-semibold">{{ a.label }} @if (a.isDefault) { <span class="text-muted small">(default)</span> }</div> }
                  <div class="small text-muted">
                    {{ a.line1 }}@if (a.line2) {, {{ a.line2 }}}, {{ a.city }}, {{ a.state }} {{ a.pincode }}
                    @if (a.landmark) { <br />Landmark: {{ a.landmark }} }
                  </div>
                </div>
                <div class="d-flex flex-column align-items-end gap-1">
                  <button type="button" class="btn btn-sm btn-link px-0" (click)="editAddress(a); $event.preventDefault()">Edit</button>
                  @if (confirmingDeleteAddressId() === a.id) {
                    <div class="d-flex align-items-center gap-1">
                      <span class="small text-muted">Remove?</span>
                      <button type="button" class="btn btn-sm btn-link text-danger px-1" [disabled]="deletingAddressId() === a.id"
                              (click)="deleteAddress(a); $event.preventDefault()">{{ deletingAddressId() === a.id ? '...' : 'Yes' }}</button>
                      <button type="button" class="btn btn-sm btn-link px-1" (click)="confirmingDeleteAddressId.set(null); $event.preventDefault()">No</button>
                    </div>
                  } @else {
                    <button type="button" class="btn btn-sm btn-link text-danger px-0"
                            (click)="confirmingDeleteAddressId.set(a.id); $event.preventDefault()" title="Remove this address">
                      <i class="bi bi-trash"></i>
                    </button>
                  }
                </div>
              </label>
            }
          </div>
          <div class="d-flex flex-wrap gap-3 mb-3">
            @if (savedAddresses().length < maxAddresses) {
              <button type="button" class="btn btn-sm" style="border:1px solid var(--tp-border-primary);" (click)="startNewAddress()">+ Add new address</button>
            } @else {
              <p class="small text-muted mb-0 align-self-center">You've saved the maximum of {{ maxAddresses }} addresses.</p>
            }
            <button type="button" class="btn btn-sm btn-link px-0" (click)="showAddressChooser.set(false)">Cancel</button>
          </div>
        }
      }
    </div>

    <ng-template #addressFormTpl>
      <div class="rounded-3 p-3" style="border:1px solid var(--tp-border-primary); background: var(--tp-grey-7, #f8f8f8);">
        <div class="row g-3">
          <div class="col-12">
            <label class="small text-muted mb-1 d-block">Address type</label>
            <div class="d-flex gap-2">
              @for (t of addressTypes; track t) {
                <button type="button" class="btn btn-sm" [class.active]="address.label === t"
                        style="border:1px solid var(--tp-border-primary);"
                        [style.background]="address.label === t ? 'var(--tfa-moss, #4A5A3F)' : 'transparent'"
                        [style.color]="address.label === t ? '#fff' : 'inherit'"
                        [style.borderColor]="address.label === t ? 'var(--tfa-moss, #4A5A3F)' : 'var(--tp-border-primary)'"
                        (click)="address.label = t">{{ t }}</button>
              }
            </div>
          </div>
          <div class="col-12">
            <input class="form-control" [class.is-invalid]="fieldErrors().line1" placeholder="Address line 1 *" name="line1"
                   [ngModel]="address.line1" (ngModelChange)="onAddressFieldChange('line1', $event)" />
            @if (fieldErrors().line1) { <p class="small text-danger mt-1 mb-0">{{ fieldErrors().line1 }}</p> }
          </div>
          <div class="col-12"><input class="form-control" placeholder="Address line 2 (optional)" name="line2" [(ngModel)]="address.line2" /></div>
          <div class="col-12"><input class="form-control" placeholder="Landmark (optional) - e.g. Near City Mall" name="landmark" [(ngModel)]="address.landmark" /></div>
          <div class="col-md-4">
            <input class="form-control" [class.is-invalid]="fieldErrors().city" placeholder="City *" name="city"
                   [ngModel]="address.city" (ngModelChange)="onAddressFieldChange('city', $event)" />
            @if (fieldErrors().city) { <p class="small text-danger mt-1 mb-0">{{ fieldErrors().city }}</p> }
          </div>
          <div class="col-md-4">
            <tfa-searchable-select [options]="indianStates" [invalid]="!!fieldErrors().state" placeholder="State *"
                   [value]="address.state" (valueChange)="onAddressFieldChange('state', $event)" />
            @if (fieldErrors().state) { <p class="small text-danger mt-1 mb-0">{{ fieldErrors().state }}</p> }
          </div>
          <div class="col-md-4">
            <input class="form-control" [class.is-invalid]="fieldErrors().pincode" placeholder="Pincode *" inputmode="numeric" maxlength="6" name="pincode"
                   [ngModel]="address.pincode" (ngModelChange)="onPincodeChange($event)" />
            @if (fieldErrors().pincode) { <p class="small text-danger mt-1 mb-0">{{ fieldErrors().pincode }}</p> }
            @if (pincodeChecking()) {
              <p class="small text-muted mt-1 mb-0">Checking delivery...</p>
            }
            @if (pincodeError(); as err) {
              <p class="small text-danger mt-1 mb-0">{{ err }}</p>
            }
            @if (pincodeResult(); as r) {
              @if (r.pincode === address.pincode) {
                @if (r.serviceable) {
                  <p class="small text-success mt-1 mb-0">
                    <i class="bi bi-check-circle-fill"></i> Deliverable
                    @if (locationLabel(r); as loc) { ({{ loc }}) }
                    @if (r.estimatedDelivery) { &middot; {{ r.estimatedDelivery }} }
                  </p>
                } @else {
                  <p class="small text-danger mt-1 mb-0">
                    <i class="bi bi-x-circle-fill"></i> Sorry, we don't deliver here yet.
                  </p>
                }
              }
            }
          </div>
        </div>
        @if (savedAddresses().length > 0) {
          <button type="button" class="btn btn-sm btn-link px-0 mt-2" (click)="cancelNewAddress()">Cancel - choose a saved address instead</button>
        }
      </div>
    </ng-template>

    <div class="rounded-3 p-4 mb-4" style="border:1px solid var(--tp-border-primary);">
      <h2 class="fs-5 mb-3">Referral code <span class="small text-muted fw-normal">(optional)</span></h2>
      <input class="form-control" placeholder="Enter a referral code" name="referralCode" [(ngModel)]="referralCode" style="text-transform: uppercase; max-width: 280px;" />
    </div>

    <div class="rounded-3 p-4 mb-4" style="border:1px solid var(--tp-border-primary);">
      <h2 class="fs-5 mb-3">Gift card <span class="small text-muted fw-normal">(optional)</span></h2>
      <div class="d-flex align-items-center gap-2" style="max-width: 320px;">
        <input class="form-control" placeholder="Gift card code" name="giftCardCode" [(ngModel)]="giftCardCode"
               style="text-transform: uppercase;" />
        <button type="button" class="btn btn-sm btn-outline-secondary text-nowrap" (click)="applyGiftCard()">Apply</button>
      </div>
      @if (quote(); as q) {
        @if ((q.giftCardAmountRedeemed ?? 0) > 0) {
          <p class="small text-success mt-2 mb-0">
            Applied &#8377;{{ q.giftCardAmountRedeemed | number:'1.2-2' }} from this gift card
            (remaining balance: &#8377;{{ ((q.giftCardBalance ?? 0) - (q.giftCardAmountRedeemed ?? 0)) | number:'1.2-2' }}).
          </p>
        }
      }
    </div>

    @if (loyaltyBalance(); as lb) {
      @if (lb.balance >= lb.minRedeem) {
        <div class="rounded-3 p-4 mb-4" style="border:1px solid var(--tp-border-primary);">
          <h2 class="fs-5 mb-3">Use your loyalty points <span class="small text-muted fw-normal">(optional)</span></h2>
          <p class="small text-muted mb-2">You have {{ lb.balance }} points, worth &#8377;{{ (lb.balance * lb.pointValue) | number:'1.2-2' }}.</p>
          <div class="d-flex align-items-center gap-2" style="max-width: 320px;">
            <input type="number" class="form-control" [min]="0" [max]="lb.balance" [step]="lb.minRedeem"
                   [ngModel]="pointsToRedeem" (ngModelChange)="onPointsToRedeemChange($event)" placeholder="0" />
            <button type="button" class="btn btn-sm btn-outline-secondary text-nowrap" (click)="onPointsToRedeemChange(lb.balance)">Use max</button>
          </div>
          @if (quote(); as q) {
            @if ((q.pointsRedeemed ?? 0) > 0 && (q.pointsRedeemed ?? 0) !== (pointsToRedeem ?? 0)) {
              <p class="small text-muted mt-2 mb-0">Only {{ q.pointsRedeemed }} points were applied (redemption is capped per order).</p>
            }
          }
        </div>
      } @else {
        <p class="small text-muted mb-4">You have {{ lb.balance }} loyalty points - earn {{ lb.minRedeem - lb.balance }} more to redeem them at checkout.</p>
      }
    }

    <div class="rounded-3 p-4 mb-4" style="border:1px solid var(--tp-border-primary);">
      <h2 class="fs-5 mb-3">Payment method</h2>
      <p class="text-muted small mb-0">You'll choose UPI, card, netbanking, or wallet on the next screen via Razorpay's secure checkout.</p>
    </div>

    </div>
    <div class="col-lg-5">
    <div class="position-sticky" style="top: 1.5rem;">

    @if (quote(); as q) {
      <div class="rounded-3 p-4 mb-4" style="border:1px solid var(--tp-border-primary);">
        <h2 class="fs-5 mb-3">Order summary</h2>
        @if (buyNowSessionId) {
          <p class="small text-muted mb-3">Buying this item now - the rest of your cart isn't included and stays untouched.</p>
        }
        <div style="display:grid; grid-template-columns: 1fr auto; row-gap: 0.4rem; column-gap: 1rem;">
          <span>Subtotal</span><span class="text-end">&#8377;{{ q.subtotal | number:'1.2-2' }}</span>
          <span class="small text-muted" style="grid-column: 1 / -1;">(Inclusive of GST: &#8377;{{ q.tax | number:'1.2-2' }})</span>
          @if ((q.discount - (q.bundleDiscountAmount ?? 0) - (q.pointsDiscountAmount ?? 0) - (q.giftCardAmountRedeemed ?? 0)) > 0) {
            <span class="text-success">{{ q.firstOrderApplied ? 'First order offer (' + q.firstOrderPercent + '%)' : 'Discount' }}</span>
            <span class="text-end text-success">-&#8377;{{ (q.discount - (q.bundleDiscountAmount ?? 0) - (q.pointsDiscountAmount ?? 0) - (q.giftCardAmountRedeemed ?? 0)) | number:'1.2-2' }}</span>
          }
          @if ((q.bundleDiscountAmount ?? 0) > 0) {
            <span class="text-success">Bundle discount ({{ q.bundleDiscountPercent }}% off)</span>
            <span class="text-end text-success">-&#8377;{{ q.bundleDiscountAmount | number:'1.2-2' }}</span>
          }
          @if ((q.pointsDiscountAmount ?? 0) > 0) {
            <span class="text-success">Loyalty points ({{ q.pointsRedeemed }} pts)</span>
            <span class="text-end text-success">-&#8377;{{ q.pointsDiscountAmount | number:'1.2-2' }}</span>
          }
          @if ((q.giftCardAmountRedeemed ?? 0) > 0) {
            <span class="text-success">Gift card</span>
            <span class="text-end text-success">-&#8377;{{ q.giftCardAmountRedeemed | number:'1.2-2' }}</span>
          }
          <span><i class="bi bi-truck me-1"></i>Shipping</span>
          @if (q.shipping > 0) {
            <span class="text-end">&#8377;{{ q.shipping | number:'1.2-2' }}</span>
          } @else {
            <span class="text-end text-success">Free</span>
          }
          @if (q.shipping > 0) {
            <span class="small text-muted" style="grid-column: 1 / -1;">Orders of &#8377;649 or less have a &#8377;49 shipping charge.</span>
          }
          <hr class="my-2" style="grid-column: 1 / -1;" />
          <span class="fw-bold">Total</span><span class="text-end fw-bold">&#8377;{{ q.total | number:'1.2-2' }}</span>
        </div>
      </div>
    }

    @if (error()) { <p class="text-danger">{{ error() }}</p> }

    <button type="submit" class="tp-btn tp-btn-2 w-100 py-3 tfa-pay-btn" [disabled]="placing()" [class.tfa-pay-btn-disabled]="placing()">
      {{ placing() ? 'Processing...' : 'Pay ₹' + (quote()?.total ?? cart.summary()?.subtotal ?? 0 | number:'1.2-2') }}
    </button>

    </div>
    </div>
    </div>
    </form>
  </div>
  `,
  styles: [`
    /* .tp-btn has no :disabled look of its own, so a disabled Pay button otherwise still reads
     * as fully clickable - grey it out visually while a payment is in flight. */
    .tfa-pay-btn-disabled { opacity: 0.6; cursor: not-allowed; filter: grayscale(40%); }
  `]
})
export class CheckoutComponent implements OnInit {
  cart = inject(CartService);
  auth = inject(AuthService);
  private http = inject(HttpClient);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private referral = inject(ReferralService);
  private loyalty = inject(LoyaltyService);
  private toastr = inject(ToastrService);

  placing = signal(false);
  error = signal('');
  couponCode: string | null = null;
  referralCode: string | null = null;
  quote = signal<{ subtotal: number; discount: number; shipping: number; tax: number; total: number; firstOrderApplied?: boolean; firstOrderPercent?: number; bundleDiscountAmount?: number; bundleDiscountPercent?: number; pointsRedeemed?: number; pointsDiscountAmount?: number; loyaltyBalance?: number; giftCardAmountRedeemed?: number; giftCardBalance?: number } | null>(null);
  loyaltyBalance = signal<LoyaltyBalance | null>(null);
  pointsToRedeem: number | null = null;
  private pointsDebounce: ReturnType<typeof setTimeout> | undefined;
  giftCardCode: string | null = null;

  // Buy Now (product-detail's buyNow()) passes its own throwaway cart session here instead
  // of letting checkout default to the shopper's real cart.sessionId - see sessionId below.
  buyNowSessionId: string | null = null;

  address = { label: 'Home' as string, line1: '', line2: '', landmark: '', city: '', state: '', pincode: '', country: 'India' };
  savedAddresses = signal<SavedAddress[]>([]);
  selectedAddressId = signal<string | null>(null);
  selectedAddress = computed(() => this.savedAddresses().find((a) => a.id === this.selectedAddressId()) ?? null);
  showNewAddressForm = signal(false);
  // Toggles the full saved-address list open below the collapsed "chosen address" card - see
  // the template's "Select a different address" link. Delete-in-place also lives in that list
  // (confirmingDeleteAddressId/deletingAddressId below), not on the collapsed card.
  showAddressChooser = signal(false);
  confirmingDeleteAddressId = signal<string | null>(null);
  deletingAddressId = signal<string | null>(null);
  readonly addressTypes = ADDRESS_TYPES;
  readonly indianStates = INDIAN_STATES_AND_UTS;
  // Set while the form holds an existing saved address rather than a brand-new one (via
  // editAddress() below) - placeOrder() checks this to PUT an update instead of POSTing a
  // duplicate. Null means "adding a new address".
  editingAddressId = signal<string | null>(null);
  readonly maxAddresses = 5;

  // ---------- Pincode check (new address form) ----------
  // Same serviceability lookup as the product detail page's "Check delivery" box
  // (LookupController.PincodeServiceability), fired the moment a 6-digit pincode is typed.
  // Here it also auto-fills City/State from the lookup's location data, and - unlike the
  // product page, which is informational only - a definite "not serviceable" result blocks
  // the Pay button via addressComplete(), since there's no point placing an order Shiprocket
  // can't actually deliver.
  pincodeChecking = signal(false);
  pincodeError = signal<string | null>(null);
  pincodeResult = signal<{ pincode: string; serviceable: boolean; estimatedDelivery: string | null; codAvailable: boolean; city: string | null; district: string | null; state: string | null } | null>(null);

  // Per-field shipping-address validation shown on Pay click (red text under each field);
  // see placeOrder() for how it's populated.
  fieldErrors = signal<{ line1?: string; city?: string; state?: string; pincode?: string }>({});

  /** The cart session this whole checkout operates against: the Buy Now throwaway session
   * when the page was reached that way, otherwise the shopper's real persisted cart. Every
   * API call below goes through this rather than cart.sessionId directly, so a Buy Now
   * checkout is isolated end to end - the quote, the order, and the payment verification
   * all key off the one-item session, never the real cart. */
  get sessionId(): string {
    return this.buyNowSessionId ?? this.cart.sessionId;
  }

  addressComplete(): boolean {
    if (!this.showNewAddressForm() && this.selectedAddressId()) return true;
    const filledIn = this.showNewAddressForm() && !!(this.address.line1 && this.address.city && this.address.state && this.address.pincode);
    if (!filledIn) return false;

    // Only blocks on a definite "no" for the pincode currently in the box - a check still in
    // flight, one that errored out, or a stale result for a pincode the shopper has since
    // edited all still let them proceed, so this never holds up checkout on a slow/failed
    // lookup, only on Shiprocket actually saying it can't deliver there.
    const r = this.pincodeResult();
    if (r && r.pincode === this.address.pincode && !r.serviceable) return false;
    return true;
  }

  ngOnInit(): void {
    // Refreshes the real cart's own badge/summary (navbar etc.) - unrelated to which session
    // this checkout itself will act on, and left alone even in Buy Now mode since the real
    // cart isn't involved in that purchase at all.
    this.cart.refresh().subscribe();
    this.loadSavedAddresses();
    this.buyNowSessionId = this.route.snapshot.queryParamMap.get('buyNowSession');
    // Pre-fill the referral box with whatever code was captured off a ?ref= link in the
    // last 7 days; the shopper can still clear or overwrite it before paying.
    this.referralCode = this.referral.getStoredCode();
    this.couponCode = this.route.snapshot.queryParamMap.get('coupon');
    this.fetchQuote();
    this.loyalty.balance().subscribe((b) => this.loyaltyBalance.set(b));
    this.loadRazorpayScript();
  }

  fetchQuote(): void {
    const params = new URLSearchParams();
    if (this.couponCode) params.set('coupon', this.couponCode);
    if (this.pointsToRedeem) params.set('pointsToRedeem', String(this.pointsToRedeem));
    if (this.giftCardCode?.trim()) params.set('giftCardCode', this.giftCardCode.trim());
    const q = params.toString() ? `?${params.toString()}` : '';
    this.http.get<any>(`${environment.apiBaseUrl}/orders/quote/${this.sessionId}${q}`).subscribe({
      next: (r) => { this.quote.set(r); this.error.set(''); },
      error: (err) => this.error.set(typeof err?.error === 'string' ? err.error : '')
    });
  }

  onPointsToRedeemChange(value: number | null): void {
    this.pointsToRedeem = value;
    clearTimeout(this.pointsDebounce);
    this.pointsDebounce = setTimeout(() => this.fetchQuote(), 350);
  }

  applyGiftCard(): void {
    this.fetchQuote();
  }

  private loadRazorpayScript(): void {
    if (document.getElementById('razorpay-checkout-js')) return;
    const script = document.createElement('script');
    script.id = 'razorpay-checkout-js';
    script.src = environment.razorpayCheckoutScriptUrl;
    document.body.appendChild(script);
  }

  private loadSavedAddresses(): void {
    this.http.get<SavedAddress[]>(`${environment.apiBaseUrl}/orders/addresses`).subscribe({
      next: (list) => {
        this.savedAddresses.set(list);
        const preferred = list.find((a) => a.isDefault) ?? list[0];
        if (preferred) { this.selectedAddressId.set(preferred.id); this.showNewAddressForm.set(false); }
        else this.showNewAddressForm.set(true);
      },
      error: () => this.showNewAddressForm.set(true) // no saved addresses (or the call failed) - fall back to the form
    });
  }

  selectSavedAddress(id: string): void {
    this.selectedAddressId.set(id);
    this.showNewAddressForm.set(false);
    this.showAddressChooser.set(false);
    this.editingAddressId.set(null);
    this.fieldErrors.set({});
  }

  startNewAddress(): void {
    this.showNewAddressForm.set(true);
    this.showAddressChooser.set(false);
    this.selectedAddressId.set(null);
    this.editingAddressId.set(null);
    this.address = { label: 'Home', line1: '', line2: '', landmark: '', city: '', state: '', pincode: '', country: 'India' };
    this.pincodeResult.set(null);
    this.pincodeError.set(null);
    this.fieldErrors.set({});
  }

  /** Removes a saved address after its inline "Remove?" confirmation. If the address removed
   * was the one currently selected, falls back to the next default/first remaining address -
   * or, if none are left, drops straight into the new-address form, same as loadSavedAddresses()
   * does when an account has no saved addresses at all. */
  deleteAddress(a: SavedAddress): void {
    if (this.deletingAddressId()) return;
    this.deletingAddressId.set(a.id);
    this.http.delete(`${environment.apiBaseUrl}/orders/addresses/${a.id}`).subscribe({
      next: () => {
        this.deletingAddressId.set(null);
        this.confirmingDeleteAddressId.set(null);
        const wasSelected = this.selectedAddressId() === a.id;
        if (this.editingAddressId() === a.id) { this.editingAddressId.set(null); this.showNewAddressForm.set(false); }
        this.savedAddresses.update((list) => list.filter((x) => x.id !== a.id));
        const remaining = this.savedAddresses();
        if (wasSelected) {
          const next = remaining.find((x) => x.isDefault) ?? remaining[0];
          if (next) this.selectedAddressId.set(next.id);
          else { this.selectedAddressId.set(null); this.showAddressChooser.set(false); this.showNewAddressForm.set(true); }
        }
        this.toastr.success('Address removed.');
      },
      error: (err) => {
        this.deletingAddressId.set(null);
        this.toastr.error(err?.error?.message ?? 'Could not remove this address. Please try again.');
      }
    });
  }

  /** Opens the new/edit address form pre-filled with an existing saved address. placeOrder()
   * checks editingAddressId() to PUT the update in place instead of POSTing a duplicate. */
  editAddress(a: SavedAddress): void {
    this.address = {
      label: a.label || 'Home', line1: a.line1, line2: a.line2 || '', landmark: a.landmark || '',
      city: a.city, state: a.state, pincode: a.pincode, country: a.country || 'India'
    };
    this.editingAddressId.set(a.id);
    this.showNewAddressForm.set(true);
    this.showAddressChooser.set(false);
    this.pincodeResult.set(null);
    this.pincodeError.set(null);
    this.fieldErrors.set({});
  }

  cancelNewAddress(): void {
    this.showNewAddressForm.set(false);
    this.showAddressChooser.set(false);
    this.editingAddressId.set(null);
    this.pincodeResult.set(null);
    this.pincodeError.set(null);
    this.fieldErrors.set({});
    const preferred = this.savedAddresses().find((a) => a.isDefault) ?? this.savedAddresses()[0];
    if (preferred) this.selectedAddressId.set(preferred.id);
  }

  /** line1/city/state share the same plain-string pattern: write the typed value into
   * `address`, then re-run that one field's validation so its red error clears the instant
   * it becomes valid, rather than staying stuck until the next Pay click. */
  onAddressFieldChange(field: 'line1' | 'city' | 'state', value: string): void {
    this.address[field] = value;
    this.validateField(field);
  }

  onPincodeChange(value: string): void {
    const digitsOnly = (value || '').replace(/\D/g, '').slice(0, 6);
    this.address.pincode = digitsOnly;
    this.pincodeError.set(null);
    this.validateField('pincode');
    if (digitsOnly.length === 6) {
      this.checkPincode(digitsOnly);
    } else {
      this.pincodeResult.set(null);
    }
  }

  private checkPincode(pincode: string): void {
    this.pincodeChecking.set(true);
    this.http.get<{ serviceable: boolean; estimatedDelivery: string | null; codAvailable: boolean; city: string | null; district: string | null; state: string | null }>(
      `${environment.apiBaseUrl}/lookup/pincode-serviceability`, { params: { pincode } }
    ).subscribe({
      next: (r) => {
        this.pincodeChecking.set(false);
        this.pincodeResult.set({ pincode, ...r });
        // Auto-fills City/State from the pincode so the shopper doesn't have to type/pick them -
        // independent of whether Shiprocket can actually deliver there, since this comes from a
        // separate postal lookup (see PincodeLookupService) and is real either way. Always
        // overwrites (a pincode edit is a stronger signal than whatever was there before), but
        // the shopper can still change either afterward if the lookup ever gets it wrong.
        // City is filled from `district` (the real city/district name, e.g. "Dehradun"), not
        // `city` (the post office's own local-area name, e.g. "Doiwala") - the latter is only
        // meant for the "(Bandra West)"-style delivery hint below, not an actual mailing city.
        if (r.district) { this.address.city = r.district; this.validateField('city'); }
        if (r.state) { this.address.state = r.state; this.validateField('state'); }
        // The serviceability result decides part of the pincode's own validity (see
        // validateField) - re-check now that it's in, rather than waiting for the next Pay
        // click, so "Sorry, we don't deliver here yet." appears/clears live too.
        this.validateField('pincode');
      },
      error: (err) => {
        this.pincodeChecking.set(false);
        this.pincodeError.set(err?.error?.message ?? 'Could not check delivery for this pincode right now.');
      }
    });
  }

  /** Single source of truth for one field's validity, used both for live feedback (called on
   * every keystroke above) and for the Pay-click gate in placeOrder() - so the two never
   * disagree, and a field's error clears the moment it's actually fixed. */
  validateField(field: 'line1' | 'city' | 'state' | 'pincode'): void {
    const next = { ...this.fieldErrors() };
    switch (field) {
      case 'line1':
        if (this.address.line1.trim()) delete next.line1; else next.line1 = 'Address line 1 is required.';
        break;
      case 'city':
        if (this.address.city.trim()) delete next.city; else next.city = 'City is required.';
        break;
      case 'state':
        if (this.address.state.trim()) delete next.state; else next.state = 'State is required.';
        break;
      case 'pincode':
        if (!this.address.pincode.trim()) {
          next.pincode = 'Pincode is required.';
        } else if (this.address.pincode.length !== 6) {
          next.pincode = 'Enter a valid 6-digit pincode.';
        } else {
          const r = this.pincodeResult();
          if (r && r.pincode === this.address.pincode && !r.serviceable) next.pincode = "Sorry, we don't deliver here yet.";
          else delete next.pincode;
        }
        break;
    }
    this.fieldErrors.set(next);
  }

  // Uses `district` (the real city/district name, e.g. "Dehradun") rather than `city` (the
  // India Post office's own local-area name, e.g. "Doiwala") - the PO name reads as inaccurate
  // to a shopper who knows their own city, so the "Deliverable (...)" hint below now shows the
  // same city name the address form's City field gets auto-filled with.
  locationLabel(r: { district: string | null; state: string | null }): string {
    if (r.district && r.state) return `${r.district}, ${r.state}`;
    return r.district || r.state || '';
  }

  placeOrder(): void {
    // Belt-and-braces guard against a double submit: the button's own [disabled]="placing()"
    // should already stop this, but Razorpay's modal.ondismiss can fire placing.set(false) in a
    // race with its own success handler (see launchRazorpay below), so this re-checks instead
    // of trusting the template binding alone.
    if (this.placing()) { return; }

    this.error.set('');

    if (this.showNewAddressForm() || !this.selectedAddressId()) {
      this.validateField('line1');
      this.validateField('city');
      this.validateField('state');
      this.validateField('pincode');
      if (Object.keys(this.fieldErrors()).length > 0) {
        this.error.set('Please fix the highlighted fields before paying.');
        return;
      }
    } else {
      this.fieldErrors.set({});
    }

    this.placing.set(true);

    const proceed = (addressId: string) => {
      this.http.post<CreateOrderResponse>(
        `${environment.apiBaseUrl}/orders/checkout/${this.sessionId}`,
        { addressId, couponCode: this.couponCode, paymentMethod: 'RAZORPAY', referralCode: this.referralCode?.trim() || null,
          pointsToRedeem: this.pointsToRedeem || 0, giftCardCode: this.giftCardCode?.trim() || null }
      ).subscribe({
        next: (order) => this.launchRazorpay(order),
        error: (err) => { this.placing.set(false); this.error.set(err?.error?.message ?? err?.error ?? 'Could not create order.'); }
      });
    };

    if (!this.showNewAddressForm() && this.selectedAddressId()) {
      proceed(this.selectedAddressId()!);
      return;
    }

    // Editing an existing saved address (via editAddress() above) updates it in place via PUT
    // instead of POSTing a brand-new address row.
    const editingId = this.editingAddressId();
    const save$ = editingId
      ? this.http.put<SavedAddress>(`${environment.apiBaseUrl}/orders/addresses/${editingId}`, this.address)
      : this.http.post<SavedAddress>(`${environment.apiBaseUrl}/orders/addresses`, this.address);

    save$.subscribe({
      next: (savedAddress) => {
        this.savedAddresses.update((list) => {
          const exists = list.some((a) => a.id === savedAddress.id);
          return exists ? list.map((a) => a.id === savedAddress.id ? savedAddress : a) : [...list, savedAddress];
        });
        this.selectedAddressId.set(savedAddress.id);
        this.editingAddressId.set(null);
        this.showNewAddressForm.set(false);
        proceed(savedAddress.id);
      },
      error: (err) => { this.placing.set(false); this.error.set(err?.error?.message ?? 'Could not save address.'); }
    });
  }

  private launchRazorpay(order: CreateOrderResponse): void {
    // Razorpay can fire modal.ondismiss even on a successful payment (it closes the checkout
    // modal right around when it also invokes handler below), so ondismiss alone re-enabling
    // the Pay button raced against verifyPayment() still running - this flag tracks whether
    // handler already took over, so a same-tick/late ondismiss can no longer undo that.
    let paymentHandled = false;
    const options = {
      key: order.razorpayKeyId,
      amount: Math.round(order.totalAmount * 100),
      currency: 'INR',
      name: 'The Auth Fit',
      description: `Order ${order.orderNumber}`,
      order_id: order.razorpayOrderId,
      prefill: { contact: this.auth.currentUser()?.phone, email: this.auth.currentUser()?.email },
      theme: { color: '#B8863F' },
      handler: (response: any) => { paymentHandled = true; this.verifyPayment(order.orderId, response); },
      modal: { ondismiss: () => { if (!paymentHandled) { this.placing.set(false); } } }
    };
    const rzp = new Razorpay(options);
    rzp.open();
  }

  private verifyPayment(orderId: string, response: any): void {
    this.http.post(`${environment.apiBaseUrl}/orders/verify-payment`, {
      orderId,
      razorpayOrderId: response.razorpay_order_id,
      razorpayPaymentId: response.razorpay_payment_id,
      razorpaySignature: response.razorpay_signature,
      sessionId: this.sessionId
    }).subscribe({
      // Refreshes the real cart's badge even after a Buy Now purchase - that cart was never
      // touched by this checkout, so this just re-syncs the navbar to what's still actually
      // sitting in it (nothing related to the Buy Now session needs clearing here).
      next: () => { this.cart.refresh().subscribe(); this.placing.set(false); this.router.navigate(['/account/orders', orderId]); },
      error: () => { this.placing.set(false); this.error.set('Payment verification failed. Please contact support.'); }
    });
  }
}
