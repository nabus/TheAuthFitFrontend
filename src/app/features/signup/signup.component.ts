import { Component, inject, signal } from '@angular/core';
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
      <div class="mb-3">
        <label class="form-label">Full name</label>
        <input class="form-control" [(ngModel)]="fullName" placeholder="Jordan Ali" />
      </div>
      <div class="mb-3">
        <label class="form-label">Phone number</label>
        <tfa-phone-input [(ngModel)]="phone" name="phone"></tfa-phone-input>
      </div>
      <div class="mb-3">
        <label class="form-label">Email <span class="text-muted small">(optional)</span></label>
        <input class="form-control" type="email" [(ngModel)]="email" placeholder="you@example.com" />
      </div>
      @if (error()) { <p class="text-danger small">{{ error() }}</p> }
      <button class="tp-btn tp-btn-2 w-100 py-3" [disabled]="!fullName || !phone || sending()" (click)="sendOtp()">
        {{ sending() ? 'Sending...' : 'Send OTP via SMS' }}
      </button>
      <p class="text-center small text-muted mt-3">
        Already have an account? <a routerLink="/login">Sign in</a>
      </p>
    }

    @if (step() === 'VERIFY') {
      <p>We sent a 6-digit code to <strong>{{ phone }}</strong> via SMS.</p>
      <div class="mb-3">
        <input class="form-control" [(ngModel)]="code" placeholder="Enter code" maxlength="6" />
      </div>
      @if (error()) { <p class="text-danger small">{{ error() }}</p> }
      <button class="tp-btn tp-btn-2 w-100 py-3 mb-2" [disabled]="!code" (click)="verify()">Verify &amp; create account</button>
      <button class="btn btn-link p-0" (click)="sendOtp()">Resend code</button>
    }
  </div>
  `
})
export class SignupComponent {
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

  sendOtp(): void {
    this.sending.set(true);
    this.error.set('');
    this.auth.sendOtp(this.phone).subscribe({
      next: () => { this.sending.set(false); this.step.set('VERIFY'); },
      error: () => { this.sending.set(false); this.error.set('Could not send code. Check the number and try again.'); }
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
