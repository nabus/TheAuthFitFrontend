import { Component, OnDestroy, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { ToastrService } from 'ngx-toastr';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { WishlistService } from '../../core/services/wishlist.service';
import { PhoneInputComponent } from '../../shared/components/phone-input/phone-input.component';

type Step = 'DETAILS' | 'VERIFY';

/** New-account signup: Full Name + Phone (required, SMS-verified) + Email (optional). */
@Component({
  selector: 'tfa-signup',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, PhoneInputComponent],
  template: `
  <div class="container py-5" style="max-width: 460px;">
    <h1 class="fs-3 mb-1" style="font-family: var(--tp-ff-heading);">Create your account</h1>
    <p class="text-muted mb-4">Just your name and phone number - email is optional.</p>

    @if (step() === 'DETAILS') {
      <form (ngSubmit)="onDetailsSubmit()">
        <div class="mb-3">
          <label class="form-label">Full name</label>
          <input class="form-control" [(ngModel)]="fullName" name="fullName" placeholder="Jordan Ali" />
        </div>
        <div class="mb-3">
          <label class="form-label">Phone number</label>
          <tfa-phone-input [(ngModel)]="phone" name="phone"></tfa-phone-input>
        </div>
        <div class="mb-3">
          <label class="form-label">Email <span class="text-muted small">(optional)</span></label>
          <input class="form-control" type="email" [(ngModel)]="email" name="email" placeholder="you@example.com" />
          <div class="form-text">Adding your email gets you invoices and order updates in your inbox too.</div>
        </div>
        @if (error()) { <p class="text-danger small">{{ error() }}</p> }
        <button type="submit" class="tp-btn tp-btn-2 w-100 py-3" [disabled]="!fullName || !isPhoneValid() || sending()">
          {{ sending() ? 'Sending...' : 'Send OTP via SMS' }}
        </button>
      </form>
      <p class="text-center small text-muted mt-3">
        Already have an account? <a routerLink="/login">Sign in</a>
      </p>
    }

    @if (step() === 'VERIFY') {
      <p>We sent a 6-digit code to <strong>{{ phone }}</strong> via SMS.</p>
      <form (ngSubmit)="onVerifySubmit()">
        <div class="mb-3">
          <input class="form-control" [(ngModel)]="code" name="code" placeholder="Enter code" maxlength="6" />
        </div>
        @if (error()) { <p class="text-danger small">{{ error() }}</p> }
        <button type="submit" class="tp-btn tp-btn-2 w-100 py-3 mb-2" [disabled]="!code">Verify &amp; create account</button>
      </form>
      @if (resendCooldown() > 0) {
        <p class="small text-muted mb-0">Resend in {{ resendCooldown() }}s</p>
      } @else {
        <button class="btn btn-link p-0" [disabled]="sending()" (click)="sendOtp()">Resend code</button>
      }
    }
  </div>
  `
})
export class SignupComponent implements OnDestroy {
  private auth = inject(AuthService);
  private router = inject(Router);
  private http = inject(HttpClient);
  private toastr = inject(ToastrService);
  private wishlist = inject(WishlistService);

  step = signal<Step>('DETAILS');
  sending = signal(false);
  error = signal('');

  fullName = '';
  phone = '';
  email = '';
  code = '';

  // See login.component.ts for why this exists - keeps "Resend code" disabled with a visible
  // countdown instead of letting every click fire another real SMS.
  resendCooldown = signal(0);
  private resendTimer?: ReturnType<typeof setInterval>;

  private startResendCooldown(seconds: number): void {
    clearInterval(this.resendTimer);
    this.resendCooldown.set(seconds);
    this.resendTimer = setInterval(() => {
      this.resendCooldown.update((s) => {
        if (s <= 1) { clearInterval(this.resendTimer); return 0; }
        return s - 1;
      });
    }, 1000);
  }

  ngOnDestroy(): void {
    clearInterval(this.resendTimer);
  }

  // See login.component.ts: each step is now a real <form> so Enter submits it.
  onDetailsSubmit(): void {
    if (this.fullName && this.isPhoneValid() && !this.sending()) this.sendOtp();
  }

  onVerifySubmit(): void {
    if (this.code) this.verify();
  }

  /** True once `phone` is a complete, validly-formatted number as emitted by tfa-phone-input
   * (currently always "+91" + 10 digits, since India is the only selectable country). */
  isPhoneValid(): boolean {
    return /^\+91[6-9]\d{9}$/.test(this.phone);
  }

  sendOtp(): void {
    this.sending.set(true);
    this.error.set('');
    this.auth.sendOtp(this.phone).subscribe({
      next: () => { this.sending.set(false); this.step.set('VERIFY'); this.startResendCooldown(30); },
      error: (err) => {
        this.sending.set(false);
        if (err?.status === 429) {
          const secondsRemaining = err?.error?.secondsRemaining ?? 30;
          this.startResendCooldown(secondsRemaining);
          this.error.set(err?.error?.message ?? `Please wait ${secondsRemaining}s before requesting another code.`);
        } else {
          this.error.set('Could not send code. Check the number and try again.');
        }
      }
    });
  }

  verify(): void {
    this.auth.verifyOtp(this.phone, 'LOGIN', this.code).subscribe({
      next: (res) => {
        if (!res.verified) { this.error.set('Invalid or expired code.'); return; }
        this.auth.login(this.phone, res.verificationToken, this.email || undefined, this.fullName).subscribe({
          next: () => {
            this.wishlist.loadIds();
            this.announceFirstOrderOffer();
            this.router.navigateByUrl('/');
          },
          error: () => this.error.set('Account creation failed. Please try again.')
        });
      },
      error: () => this.error.set('Invalid or expired code.')
    });
  }

  /** Tells customers who haven't completed a purchase yet about the 10% first-order offer. */
  private announceFirstOrderOffer(): void {
    this.http.get<{ eligible: boolean; code: string; percent: number; minSubtotal: number }>(
      `${environment.apiBaseUrl}/orders/first-order-offer`).subscribe({
      next: (o) => {
        if (!o.eligible) return;
        this.toastr.success(
          `Get ${o.percent}% off your first order above ₹${o.minSubtotal}. Code ${o.code} is applied automatically at checkout.`,
          'Welcome offer', { timeOut: 8000, closeButton: true });
      },
      error: () => { /* never block sign-up */ }
    });
  }
}
