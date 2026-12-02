import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { ToastrService } from 'ngx-toastr';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { WishlistService } from '../../core/services/wishlist.service';
import { PhoneInputComponent } from '../../shared/components/phone-input/phone-input.component';

type Step = 'PHONE' | 'VERIFY' | 'PROFILE';

/**
 * Phone number + SMS OTP. The first time a phone signs in (or if an older account never gave a
 * name) there's one extra step asking for a Full name (required) and Email (optional).
 */
@Component({
  selector: 'tfa-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, PhoneInputComponent],
  template: `
  <div class="container py-5" style="max-width: 460px;">
    <h1 class="fs-3 mb-1" style="font-family: var(--tp-ff-heading);">Sign in to The Auth Fit</h1>
    <p class="text-muted mb-4">We'll text a one-time code to your phone - no password needed.</p>

    @if (step() === 'PHONE') {
      <div class="mb-3">
        <label class="form-label">Phone number</label>
        <tfa-phone-input [(ngModel)]="phone" name="phone"></tfa-phone-input>
      </div>
      @if (error()) { <p class="text-danger small">{{ error() }}</p> }
      <button class="tp-btn tp-btn-2 w-100 py-3" [disabled]="!phone || sending()" (click)="sendOtp()">
        {{ sending() ? 'Sending...' : 'Send OTP via SMS' }}
      </button>
      <p class="text-center small text-muted mt-3">
        New here? <a routerLink="/signup">Create an account</a>
      </p>
    }

    @if (step() === 'VERIFY') {
      <p>We sent a 6-digit code to <strong>{{ phone }}</strong> via SMS.</p>
      <div class="mb-3">
        <input class="form-control" [(ngModel)]="code" placeholder="Enter code" maxlength="6" />
      </div>
      @if (error()) { <p class="text-danger small">{{ error() }}</p> }
      <button class="tp-btn tp-btn-2 w-100 py-3 mb-2" [disabled]="!code" (click)="verify()">Verify &amp; sign in</button>
      <button class="btn btn-link p-0" (click)="sendOtp()">Resend code</button>
    }

    @if (step() === 'PROFILE') {
      <h2 class="fs-5 mb-1">Welcome to The Auth Fit</h2>
      <p class="text-muted small">Your phone is verified. Tell us who you are to finish.</p>
      <div class="mb-3">
        <label class="form-label">Full name</label>
        <input class="form-control" [(ngModel)]="fullName" placeholder="e.g. Naveen Bangwal" autocomplete="name" />
      </div>
      <div class="mb-3">
        <label class="form-label">Email <span class="text-muted small">(optional)</span></label>
        <input class="form-control" type="email" [(ngModel)]="email" placeholder="you@example.com" autocomplete="email" />
      </div>
      @if (error()) { <p class="text-danger small">{{ error() }}</p> }
      <button class="tp-btn tp-btn-2 w-100 py-3" [disabled]="fullName.trim().length < 2 || finishing()" (click)="finish()">
        {{ finishing() ? 'Please wait...' : 'Continue' }}
      </button>
    }
  </div>
  `
})
export class LoginComponent {
  private auth = inject(AuthService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private http = inject(HttpClient);
  private toastr = inject(ToastrService);
  private wishlist = inject(WishlistService);

  step = signal<Step>('PHONE');
  sending = signal(false);
  error = signal('');
  phone = '';
  code = '';
  fullName = '';
  email = '';
  finishing = signal(false);
  private verificationToken = '';

  sendOtp(): void {
    this.sending.set(true);
    this.error.set('');
    this.auth.sendOtp(this.phone).subscribe({
      next: () => { this.sending.set(false); this.step.set('VERIFY'); },
      error: () => { this.sending.set(false); this.error.set('Could not send code. Check the number and try again.'); }
    });
  }

  verify(): void {
    this.error.set('');
    this.auth.verifyOtp(this.phone, 'LOGIN', this.code).subscribe({
      next: (res) => {
        if (!res.verified) { this.error.set('Invalid or expired code.'); return; }
        this.verificationToken = res.verificationToken;
        this.finish();
      },
      error: () => this.error.set('Invalid or expired code.')
    });
  }

  /** Signs in; if the API says a name is needed, shows the name/email step and retries from there. */
  finish(): void {
    this.finishing.set(true);
    this.error.set('');
    this.auth.login(this.phone, this.verificationToken, this.email.trim() || undefined, this.fullName.trim() || undefined).subscribe({
      next: () => {
        this.finishing.set(false);
        this.wishlist.loadIds();
        this.announceFirstOrderOffer();
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') || '/';
        this.router.navigateByUrl(returnUrl);
      },
      error: (err) => {
        this.finishing.set(false);
        const code = err?.error?.code;
        if (code === 'NAME_REQUIRED') { this.step.set('PROFILE'); return; }
        if (err?.status === 401) {
          this.verificationToken = '';
          this.step.set('PHONE');
          this.error.set('Your verification expired. Please request a new code.');
          return;
        }
        this.error.set(err?.error?.message ?? 'Sign-in failed. Please try again.');
      }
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
      error: () => { /* the offer message is a nicety; never block sign-in */ }
    });
  }
}
