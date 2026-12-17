import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { CartService } from '../../core/services/cart.service';
import { environment } from '../../../environments/environment';
import { CartItem } from '../../core/models/models';

interface ApplyCouponResponse { valid: boolean; message?: string; discountAmount: number; }

@Component({
    selector: 'tfa-cart',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterLink],
    template: `
  <div class="container py-5">
    <h1 class="fs-2 mb-4" style="font-family: var(--tp-ff-heading);">Your cart</h1>

    @if (!cart.summary() || cart.summary()!.items.length === 0) {
      <div class="text-center py-5">
        <i class="bi bi-cart3 fs-1 text-muted"></i>
        <p class="text-muted mt-2">Your cart is empty.</p>
        <a routerLink="/shop" class="tp-btn tp-btn-2">Continue shopping</a>
      </div>
    } @else {
      <div class="row g-5">
        <div class="col-lg-8">
          @for (item of cart.summary()!.items; track item.cartItemId) {
            <div class="rounded-3 p-3 mb-3 d-flex flex-row gap-3 align-items-center" style="border:1px solid var(--tp-border-primary);">
              <a [routerLink]="['/product', item.productSlug]" [queryParams]="colorQueryParams(item)">
                <img [src]="item.imageUrl || placeholderImg" style="width:84px;height:84px;object-fit:cover;" class="rounded" />
              </a>
              <div class="flex-grow-1">
                <a [routerLink]="['/product', item.productSlug]" [queryParams]="colorQueryParams(item)" class="text-decoration-none">
                  <div class="fw-semibold" style="color: var(--tp-common-black);">{{ item.productName }}</div>
                </a>
                <div class="small text-muted">{{ item.size }} {{ item.color ? '· ' + item.color : '' }}</div>
                <div class="fw-semibold" style="color: var(--tp-theme-primary);">&#8377;{{ item.unitPrice }}</div>
              </div>
              <div class="d-flex align-items-center gap-2">
                <button class="btn btn-sm" style="border:1px solid var(--tp-border-primary);" (click)="changeQty(item.cartItemId, item.quantity - 1)">-</button>
                <span>{{ item.quantity }}</span>
                <button class="btn btn-sm" style="border:1px solid var(--tp-border-primary);" [disabled]="item.quantity >= item.availableStock"
                        (click)="changeQty(item.cartItemId, item.quantity + 1)">+</button>
              </div>
              <button class="btn btn-sm text-danger" (click)="remove(item.cartItemId)"><i class="bi bi-trash"></i></button>
            </div>
          }
        </div>

        <div class="col-lg-4">
          <div class="rounded-3 p-4" style="border:1px solid var(--tp-border-primary);">
            <h2 class="fs-5 mb-3">Order summary</h2>

            <div class="input-group mb-2">
              <input class="form-control" placeholder="Promo code" [(ngModel)]="couponCode" />
              <button class="btn" style="border:1px solid var(--tp-border-primary);" (click)="applyCoupon()">Apply</button>
            </div>
            @if (couponMessage()) {
              <p class="small mb-3" [class.text-success]="couponValid()" [class.text-danger]="!couponValid()">{{ couponMessage() }}</p>
            }

            <div class="d-flex justify-content-between mb-1">
              <span class="text-muted">Subtotal</span><span>&#8377;{{ cart.summary()!.subtotal }}</span>
            </div>
            @if (discount() > 0) {
              <div class="d-flex justify-content-between mb-1">
                <span class="text-muted">Discount</span><span class="text-success">-&#8377;{{ discount() }}</span>
              </div>
            }
            <div class="d-flex justify-content-between mb-1">
              <span class="text-muted"><i class="bi bi-truck me-1"></i>Shipping</span>
              @if (shippingFee() === 0) {
                <span class="text-success">Free</span>
              } @else {
                <span>&#8377;{{ shippingFee() }}</span>
              }
            </div>
            @if (shippingFee() > 0) {
              <p class="small text-muted mb-3">Orders of &#8377;{{ freeShippingThreshold }} or less have a &#8377;{{ shippingFee() }} shipping charge.</p>
            }
            <hr class="tfa-stitch-divider" />
            <div class="d-flex justify-content-between fw-bold fs-5 mb-4">
              <span>Estimated total</span><span>&#8377;{{ estimatedTotal() }}</span>
            </div>

            <button class="tp-btn tp-btn-2 w-100 py-3" (click)="proceedToCheckout()">Proceed to checkout</button>
            <p class="small text-muted mt-2 mb-0">You'll be asked to verify your phone via SMS if you're not signed in yet.</p>
          </div>
        </div>
      </div>
    }
  </div>
  `
})
export class CartComponent implements OnInit {
    cart = inject(CartService);
    private http = inject(HttpClient);
    private router = inject(Router);

    placeholderImg = 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=200&q=80';

    /** Carries the cart line's color through to the product page so it opens pre-selected. */
    colorQueryParams(item: CartItem): { color?: number } {
        return item.colorLookupId ? { color: item.colorLookupId } : {};
    }
    couponCode = '';
    couponMessage = signal('');
    couponValid = signal(false);
    discount = signal(0);

    // Matches OrdersController.ComputePricing's ShippingThreshold/ShippingFeeAmount exactly -
    // checked against the raw cart subtotal, before the coupon discount above, same reasoning
    // as the backend: a coupon stacked just to dip under the threshold shouldn't also dodge
    // the shipping fee. Only a subtotal strictly GREATER than the threshold ships free.
    readonly freeShippingThreshold = 649;
    readonly flatShippingFee = 49;
    shippingFee = computed(() => {
        const subtotal = this.cart.summary()?.subtotal ?? 0;
        return subtotal > this.freeShippingThreshold ? 0 : this.flatShippingFee;
    });

    // Product prices already include GST, so the estimate here is subtotal minus discount plus
    // the shipping fee above - matching OrdersController.ComputePricing's own Total formula.
    estimatedTotal = computed(() => {
        const summary = this.cart.summary();
        if (!summary) return 0;
        return Math.max(0, summary.subtotal - this.discount()) + this.shippingFee();
    });

    ngOnInit(): void { this.cart.refresh().subscribe(); }

    changeQty(cartItemId: string, quantity: number): void { this.cart.updateQuantity(cartItemId, quantity).subscribe(); }
    remove(cartItemId: string): void { this.cart.removeItem(cartItemId).subscribe(); }

    applyCoupon(): void {
        const subtotal = this.cart.summary()?.subtotal ?? 0;
        if (!this.couponCode) return;
        this.http.post<ApplyCouponResponse>(`${environment.apiBaseUrl}/orders/apply-coupon`, {
            code: this.couponCode, cartSubtotal: subtotal
        }).subscribe({
            next: (res) => {
                this.couponValid.set(res.valid);
                this.couponMessage.set(res.message ?? '');
                this.discount.set(res.valid ? res.discountAmount : 0);
            },
            error: () => { this.couponValid.set(false); this.couponMessage.set('Could not validate coupon.'); }
        });
    }

    proceedToCheckout(): void {
        this.router.navigate(['/checkout'], { queryParams: this.couponValid() ? { coupon: this.couponCode } : {} });
    }
}