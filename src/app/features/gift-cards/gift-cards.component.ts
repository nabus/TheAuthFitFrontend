import { Component, OnInit, inject, signal, computed, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { AuthService } from '../../core/services/auth.service';
import { GiftCardService } from '../../core/services/giftcard.service';
import { MyGiftCardListItem } from '../../core/models/models';
import { environment } from '../../../environments/environment';

declare const Razorpay: any;

const PRESET_AMOUNTS = [500, 1000, 2000, 5000];

/**
 * Gift cards hub, laid out as one 4-column grid: the "Create a gift card" tile always occupies
 * the first cell (a plain white card sized like the others, not a modal - the form just lives on
 * the page), and every card this shopper has bought (GiftCardsController.Mine) flows in after
 * it, newest first, so a just-created card appears immediately to its right. The grid naturally
 * reflows to 2 then 1 column on narrower screens.
 *
 * The balance-check box is unrelated to "my cards" (anyone can check any code, held or not) so
 * it's kept out of the grid entirely, in its own compact box in the page header's right side.
 *
 * Each purchased card gets a share button using the exact same pattern as the product page's
 * share (ProductDetailComponent.toggleShareMenu/shareVia/copyShareLink): native Web Share API
 * where supported (mobile), else a small desktop dropdown (Email/Pinterest/Facebook/X/Copy
 * Link). There's no product photo to attach here, so it's always a text+link share.
 */
@Component({
  selector: 'tfa-gift-cards',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <div class="container py-5">
    <div class="d-flex justify-content-between align-items-start flex-wrap gap-3 mb-4">
      <div>
        <h1 class="fs-2 mb-2" style="font-family: var(--tp-ff-heading);">Gift cards</h1>
        <p class="text-muted mb-0">Buy a gift card for someone - they can use it toward any order at checkout.</p>
      </div>

      <div class="rounded-3 p-3" style="border:1px solid var(--tp-border-primary); min-width: 280px;">
        <h2 class="fs-6 mb-2">Check a gift card balance</h2>
        <div class="d-flex gap-2">
          <input class="form-control form-control-sm" placeholder="Gift card code" [(ngModel)]="checkCode" name="checkCode" style="text-transform: uppercase;" />
          <button type="button" class="btn btn-sm btn-outline-secondary text-nowrap" (click)="checkBalance()">Check</button>
        </div>
        @if (checkResult(); as r) {
          @if (r.found) {
            <p class="small mt-2 mb-0">
              Balance: <strong>&#8377;{{ r.balance | number:'1.2-2' }}</strong>
              @if (r.status !== 'ACTIVE') { <span class="text-danger"> ({{ r.status }})</span> }
              @if (r.expiresAt) { <span class="text-muted d-block">Valid till {{ r.expiresAt | date:'mediumDate' }}</span> }
            </p>
          } @else {
            <p class="small text-danger mt-2 mb-0">Gift card code not found.</p>
          }
        }
      </div>
    </div>

    @if (loadingMine()) {
      <p class="text-muted small">Loading your gift cards…</p>
    } @else {
      <div class="tfa-gift-grid">
        <!-- Always the first tile: create form, same footprint as a gift card, white bg -->
        <div class="tfa-gc-tile tfa-gc-create">
          @if (sentCode()) {
            <div class="d-flex flex-column align-items-center justify-content-center text-center h-100 py-4">
              <i class="bi bi-check-circle-fill text-success fs-1"></i>
              <h3 class="fs-6 mt-2 mb-1">Gift card sent!</h3>
              <p class="text-muted small mb-3">We've emailed a &#8377;{{ amount }} gift card to {{ recipientEmail }}.</p>
              <button type="button" class="tp-btn tp-btn-2 btn-sm" (click)="resetForm()">Create another</button>
            </div>
          } @else {
            <form (ngSubmit)="purchase()" class="h-100 d-flex flex-column">
              <div class="small text-uppercase text-muted mb-2" style="letter-spacing:1.5px;">New gift card</div>

              <label class="form-label small mb-1">Amount</label>
              <div class="d-flex flex-wrap gap-1 mb-2">
                @for (preset of presetAmounts; track preset) {
                  <button type="button" class="btn btn-sm py-1 px-2" [class.tfa-amount-active]="amount === preset"
                          style="border:1px solid var(--tp-border-primary); font-size:.78rem;"
                          (click)="amount = preset">&#8377;{{ preset }}</button>
                }
              </div>
              <input type="number" class="form-control form-control-sm mb-3" [min]="minAmount" [max]="maxAmount"
                     [(ngModel)]="amount" name="amount" placeholder="Custom amount" />

              <input type="email" class="form-control form-control-sm mb-2" required placeholder="Recipient email *"
                     [(ngModel)]="recipientEmail" name="recipientEmail" />
              <input class="form-control form-control-sm mb-2" placeholder="Recipient name"
                     [(ngModel)]="recipientName" name="recipientName" />
              <input class="form-control form-control-sm mb-2" [placeholder]="senderNamePlaceholder()"
                     [(ngModel)]="senderName" name="senderName" />
              <textarea class="form-control form-control-sm mb-2" rows="2" maxlength="500" placeholder="Personal message"
                        [(ngModel)]="message" name="message"></textarea>

              @if (error()) { <p class="text-danger small mb-2">{{ error() }}</p> }

              <div class="mt-auto">
                <button type="submit" class="tp-btn tp-btn-2 w-100 btn-sm" [disabled]="purchasing()">
                  {{ purchasing() ? 'Processing…' : 'Pay ₹' + amount }}
                </button>
              </div>
            </form>
          }
        </div>

        <!-- One tile per gift card this shopper has purchased, newest first -->
        @for (c of myCards(); track c.id) {
          <div class="tfa-gc-tile tfa-gc-card text-white">
            <button type="button" class="tfa-gc-share tfa-tip" aria-label="Share" data-tip="Share"
                    (click)="toggleShareMenu(c, $event)">
              <i class="bi bi-share"></i>
            </button>
            @if (shareMenuOpenId() === c.id) {
              <div class="tfa-share-menu" (click)="$event.stopPropagation()">
                <button type="button" class="tfa-share-menu-close" aria-label="Close" (click)="shareMenuOpenId.set(null)">
                  <i class="bi bi-x-lg"></i>
                </button>
                <button type="button" class="tfa-share-menu-item" (click)="shareVia(c, 'email')">
                  <i class="bi bi-envelope-fill"></i> Email
                </button>
                <button type="button" class="tfa-share-menu-item" (click)="shareVia(c, 'facebook')">
                  <i class="bi bi-facebook"></i> Facebook
                </button>
                <button type="button" class="tfa-share-menu-item" (click)="shareVia(c, 'x')">
                  <i class="bi bi-twitter-x"></i> X
                </button>
                <button type="button" class="tfa-share-menu-item" (click)="copyShareLink(c)">
                  <i class="bi bi-link-45deg"></i> Copy Link
                </button>
              </div>
            }

            <div class="d-flex justify-content-between align-items-start gap-2">
              <div>
                <div class="small text-uppercase" style="letter-spacing:2px; opacity:.75;">The Auth Fit &middot; Gift Card</div>
                <div class="fs-3 fw-bold mt-1">&#8377;{{ c.initialValue | number:'1.0-0' }}</div>
                <span class="badge mt-2" [ngClass]="statusBadgeClass(c.status)">{{ c.status }}</span>
              </div>
              @if (c.expiresAt) {
                <div class="small text-end text-nowrap" style="opacity:.75; padding-top: 2.1rem;">
                  Valid until<br/>{{ c.expiresAt | date:'mediumDate' }}
                </div>
              }
            </div>

            <div class="mt-3 px-2 py-2 rounded-2 text-center" style="background: rgba(255,255,255,0.12); border: 1px dashed rgba(255,255,255,0.55); font-family: 'Courier New', monospace; letter-spacing: 1.5px; font-size: .92rem;">
              {{ c.code }}
            </div>

            <div class="small mt-3" style="opacity:.9;">
              <div>Balance: <strong>&#8377;{{ c.balance | number:'1.2-2' }}</strong></div>
              @if (c.recipientEmail) { <div class="text-truncate">To: {{ c.recipientName || c.recipientEmail }}</div> }
            </div>
            @if (c.message) {
              <p class="small fst-italic mt-2 mb-0" style="color:#fff; opacity:.65;">&ldquo;{{ c.message }}&rdquo;</p>
            }
          </div>
        }
      </div>

      @if (myCards().length === 0) {
        <p class="text-muted small mt-3">You haven't bought a gift card yet - create one above to get started.</p>
      }
    }
  </div>
  `,
  styles: [`
    .tfa-amount-active { background: var(--tfa-moss, #4A5A3F); color: #fff; border-color: var(--tfa-moss, #4A5A3F) !important; }

    .tfa-gift-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 1.25rem;
    }
    @media (max-width: 991px) { .tfa-gift-grid { grid-template-columns: repeat(2, 1fr); } }
    @media (max-width: 575px) { .tfa-gift-grid { grid-template-columns: 1fr; } }

    .tfa-gc-tile {
      position: relative;
      border-radius: 14px;
      padding: 1.1rem 1.1rem 1.25rem 1.1rem;
      min-height: 280px;
    }
    .tfa-gc-create {
      background: #fff;
      border: 1px solid var(--tp-border-primary);
    }
    .tfa-gc-card {
      background: linear-gradient(135deg,#1b1b2f 0%,#3a2d52 55%,#5a3a66 100%);
    }

    /* The site theme's main.css forces height:56px/line-height:56px on every
       input[type=text|email|number|...] and textarea, keyed off the HTML type attribute - the
       "Recipient name" field happens to have no type attribute at all (so it never matches that
       selector and falls back to Bootstrap's normal small-input height), which is why it looked
       shorter than "Recipient email"/the amount field next to it. Overriding back down to
       Bootstrap's own form-control-sm sizing here so every field in this compact form matches. */
    .tfa-gc-create input.form-control-sm {
      height: calc(1.5em + .5rem + 2px) !important;
      line-height: 1.5 !important;
      padding: .25rem .5rem !important;
      font-size: .875rem !important;
    }
    .tfa-gc-create textarea.form-control-sm {
      height: auto !important;
      line-height: 1.4 !important;
      padding: .25rem .5rem !important;
      font-size: .875rem !important;
    }

    .tfa-gc-share {
      position: absolute; top: 0.85rem; right: 0.85rem; z-index: 2;
      width: 32px; height: 32px; border-radius: 50%; border: none;
      background: rgba(255,255,255,0.18);
      display: flex; align-items: center; justify-content: center;
      color: #fff; font-size: 0.95rem;
    }
    /* Desktop-only fallback menu - only ever shown when the browser has no native Web Share
       sheet to hand off to, same convention as the product page's share menu. */
    .tfa-share-menu {
      position: absolute; top: 2.75rem; right: 0.85rem;
      background: var(--tfa-paper, #fff);
      border-radius: 10px;
      box-shadow: 0 6px 20px rgba(0,0,0,0.25);
      padding: 6px 0;
      min-width: 160px;
      z-index: 5;
    }
    .tfa-share-menu-close {
      position: absolute; top: 6px; right: 8px;
      width: 22px; height: 22px; border: none; background: transparent;
      color: var(--tfa-ink, #1C1B17); font-size: 0.85rem;
      display: flex; align-items: center; justify-content: center;
    }
    .tfa-share-menu-item {
      width: 100%; border: none; background: transparent; text-align: left;
      padding: 8px 14px; font-size: 0.86rem; color: var(--tfa-ink, #1C1B17);
      display: flex; align-items: center; gap: 10px;
    }
    .tfa-share-menu-item:hover { background: var(--tfa-canvas, #F3F1EB); }
    .tfa-share-menu-item i { font-size: 1rem; width: 18px; text-align: center; }
  `]
})
export class GiftCardsComponent implements OnInit {
  auth = inject(AuthService);
  private giftCards = inject(GiftCardService);
  private toastr = inject(ToastrService);

  readonly presetAmounts = PRESET_AMOUNTS;
  readonly minAmount = 100;
  readonly maxAmount = 25000;

  myCards = signal<MyGiftCardListItem[]>([]);
  loadingMine = signal(true);

  amount = PRESET_AMOUNTS[1];
  recipientEmail = '';
  recipientName = '';
  senderName = '';
  message = '';

  /** Pulled live from whoever's logged in - never a hardcoded example name. Falls back to a
   * plain prompt when the account has no name on file yet. */
  senderNamePlaceholder = computed(() => {
    const name = this.auth.currentUser()?.fullName;
    return name ? `Your name (${name})` : 'Your name';
  });

  purchasing = signal(false);
  error = signal('');
  sentCode = signal<string | null>(null);

  checkCode = '';
  checkResult = signal<{ found: boolean; balance: number; status?: string; expiresAt?: string } | null>(null);

  shareMenuOpenId = signal<string | null>(null);

  ngOnInit(): void {
    this.loadRazorpayScript();
    this.loadMine();
  }

  private loadMine(): void {
    this.loadingMine.set(true);
    this.giftCards.mine().subscribe({
      next: (cards) => { this.myCards.set(cards); this.loadingMine.set(false); },
      error: () => this.loadingMine.set(false)
    });
  }

  private loadRazorpayScript(): void {
    if (document.getElementById('razorpay-checkout-js')) return;
    const script = document.createElement('script');
    script.id = 'razorpay-checkout-js';
    script.src = environment.razorpayCheckoutScriptUrl;
    document.body.appendChild(script);
  }

  statusBadgeClass(status: string): string {
    if (status === 'ACTIVE') return 'bg-success-subtle text-success-emphasis';
    if (status === 'DISABLED') return 'bg-danger-subtle text-danger-emphasis';
    return 'bg-warning-subtle text-warning-emphasis';
  }

  resetForm(): void {
    this.sentCode.set(null);
    this.amount = PRESET_AMOUNTS[1];
    this.recipientEmail = '';
    this.recipientName = '';
    this.senderName = '';
    this.message = '';
    this.error.set('');
  }

  purchase(): void {
    this.error.set('');
    if (!this.recipientEmail.trim()) { this.error.set('A recipient email is required.'); return; }
    if (this.amount < this.minAmount || this.amount > this.maxAmount) {
      this.error.set(`Amount must be between Rs. ${this.minAmount} and Rs. ${this.maxAmount}.`);
      return;
    }

    this.purchasing.set(true);
    this.giftCards.purchase({
      amount: this.amount, recipientEmail: this.recipientEmail.trim(),
      recipientName: this.recipientName.trim() || null, senderName: this.senderName.trim() || null,
      message: this.message.trim() || null
    }).subscribe({
      next: (order) => this.launchRazorpay(order),
      error: (err) => { this.purchasing.set(false); this.error.set(err?.error?.message ?? 'Could not start gift card purchase.'); }
    });
  }

  private launchRazorpay(order: { giftCardId: string; amount: number; razorpayOrderId: string; razorpayKeyId: string }): void {
    let paymentHandled = false;
    const options = {
      key: order.razorpayKeyId,
      amount: Math.round(order.amount * 100),
      currency: 'INR',
      name: 'The Auth Fit',
      description: 'Gift card purchase',
      order_id: order.razorpayOrderId,
      prefill: { contact: this.auth.currentUser()?.phone, email: this.auth.currentUser()?.email },
      theme: { color: '#B8863F' },
      handler: (response: any) => { paymentHandled = true; this.verifyPayment(order.giftCardId, response); },
      modal: { ondismiss: () => { if (!paymentHandled) { this.purchasing.set(false); } } }
    };
    const rzp = new Razorpay(options);
    rzp.open();
  }

  private verifyPayment(giftCardId: string, response: any): void {
    this.giftCards.verifyPayment({
      giftCardId,
      razorpayOrderId: response.razorpay_order_id,
      razorpayPaymentId: response.razorpay_payment_id,
      razorpaySignature: response.razorpay_signature
    }).subscribe({
      next: () => { this.purchasing.set(false); this.sentCode.set('sent'); this.loadMine(); },
      error: () => { this.purchasing.set(false); this.error.set('Payment verification failed. Please contact support.'); }
    });
  }

  checkBalance(): void {
    if (!this.checkCode.trim()) return;
    this.giftCards.balance(this.checkCode.trim()).subscribe((r) => this.checkResult.set(r));
  }

  // --- Share (same pattern as ProductDetailComponent.toggleShareMenu/shareVia/copyShareLink,
  // just keyed per-card instead of a single page-level menu. There's no product photo to reuse
  // here, so buildCardImageBlob renders the card's own look - gradient, amount, code box - onto
  // an offscreen canvas and that PNG is attached the same way the product page attaches its
  // photo, via navigator.canShare({files}). Desktop's fallback menu (Email/Facebook/X/Copy Link)
  // stays text+link only, same as before, since none of those share targets accept a file this
  // way.) ---

  async toggleShareMenu(c: MyGiftCardListItem, event: Event): Promise<void> {
    event.preventDefault();
    event.stopPropagation();

    if (navigator.share) {
      const shareData = this.buildShareData(c);

      if (navigator.canShare) {
        try {
          const blob = await this.buildCardImageBlob(c);
          if (blob) {
            const file = new File([blob], 'the-auth-fit-gift-card.png', { type: 'image/png' });
            if (navigator.canShare({ files: [file] })) {
              await navigator.share({ ...shareData, files: [file] }).catch(() => {});
              return;
            }
          }
        } catch {
          // Canvas rendering failed for some reason - fall through to a plain text+link share.
        }
      }

      navigator.share(shareData).catch(() => {
        // User backed out of the native share sheet, or the browser blocked it - nothing to do.
      });
      return;
    }
    this.shareMenuOpenId.update((openId) => (openId === c.id ? null : c.id));
  }

  /** Redraws the card's own look (same gradient/amount/code-box/balance layout as the on-page
   * tile) onto an offscreen canvas at 2x for a crisp share image, rather than screenshotting the
   * live DOM - avoids pulling in a DOM-to-image library just for this, and sidesteps the font/
   * box-shadow rendering quirks those libraries have with gradients and backdrop blur. */
  private async buildCardImageBlob(c: MyGiftCardListItem): Promise<Blob | null> {
    const width = 640, height = 380, scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.scale(scale, scale);

    const radius = 22;
    this.roundedRectPath(ctx, 0, 0, width, height, radius);
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, '#1b1b2f');
    gradient.addColorStop(0.55, '#3a2d52');
    gradient.addColorStop(1, '#5a3a66');
    ctx.fillStyle = gradient;
    ctx.fill();

    const marginX = 40;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '600 13px Arial, sans-serif';
    ctx.fillText('T H E   A U T H   F I T   ·   G I F T   C A R D', marginX, 56);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 50px Arial, sans-serif';
    ctx.fillText(`₹${Math.round(c.initialValue).toLocaleString('en-IN')}`, marginX, 118);

    // Status badge
    ctx.font = '600 12px Arial, sans-serif';
    const badgeText = c.status;
    const badgeWidth = ctx.measureText(badgeText).width + 24;
    this.roundedRectPath(ctx, marginX, 134, badgeWidth, 26, 13);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(badgeText, marginX + 12, 151);

    // Dashed code box
    ctx.save();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.5;
    this.roundedRectPath(ctx, marginX, 184, width - marginX * 2, 54, 10);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(c.code, width / 2, 184 + 54 / 2 + 8);
    ctx.textAlign = 'left';

    // Balance / recipient lines
    ctx.font = '15px Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    let y = 276;
    ctx.fillText(`Balance: ₹${c.balance.toFixed(2)}`, marginX, y);
    if (c.recipientName || c.recipientEmail) {
      y += 26;
      ctx.fillText(`To: ${c.recipientName || c.recipientEmail}`, marginX, y);
    }
    if (c.expiresAt) {
      y += 26;
      const expiryText = new Date(c.expiresAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
      ctx.fillText(`Valid until ${expiryText}`, marginX, y);
    }

    return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
  }

  private roundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    if (this.shareMenuOpenId()) this.shareMenuOpenId.set(null);
  }

  private buildShareData(c: MyGiftCardListItem): ShareData {
    return {
      title: 'The Auth Fit Gift Card',
      text: `I sent you a ₹${c.initialValue} The Auth Fit gift card! Use code ${c.code} at checkout.`,
      url: window.location.href
    };
  }

  shareVia(c: MyGiftCardListItem, network: 'email' | 'facebook' | 'x'): void {
    const data = this.buildShareData(c);
    const pageUrl = encodeURIComponent(data.url!);
    const text = encodeURIComponent(data.text!);

    if (network === 'email') {
      window.location.href = `mailto:?subject=${encodeURIComponent(data.title!)}&body=${text}%20${pageUrl}`;
    } else {
      const shareUrl = network === 'facebook'
        ? `https://www.facebook.com/sharer/sharer.php?u=${pageUrl}`
        : `https://twitter.com/intent/tweet?url=${pageUrl}&text=${text}`;
      window.open(shareUrl, '_blank', 'noopener,noreferrer,width=600,height=500');
    }
    this.shareMenuOpenId.set(null);
  }

  copyShareLink(c: MyGiftCardListItem): void {
    const data = this.buildShareData(c);
    navigator.clipboard?.writeText(`${data.text} ${data.url}`)
      .then(() => this.toastr.success('Gift card details copied to clipboard'))
      .catch(() => this.toastr.error('Could not copy the link'));
    this.shareMenuOpenId.set(null);
  }
}
