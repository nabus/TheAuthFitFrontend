import { Component, OnDestroy, inject, signal } from '@angular/core';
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
type Mode = 'OTP' | 'PASSWORD';

/**
 * Phone number + SMS OTP (default), or phone + password for a shopper who has set one from
 * My profile (see ProfileComponent / AuthService.loginWithPassword) - a small toggle lets them
 * switch between the two. The first time a phone signs in via OTP (or if an older account never
 * gave a name) there's one extra step asking for a Full name (required) and Email (optional).
 */
@Component({
  selector: 'tfa-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, PhoneInputComponent],
  template: `
  <div class="container py-5" style="max-width: 460px;">
    <h1 class="fs-3 mb-1" style="font-family: var(--tp-ff-heading);">Sign in to The Auth Fit</h1>
    @if (mode() === 'OTP') {
      <p class="text-muted mb-2">We'll text a one-time code to your phone - no password needed.</p>
    } @else {
      <p class="text-muted mb-2">Enter the password you set for your account.</p>
    }

    @if (mode() === 'OTP' && step() === 'PHONE') {
      <p class="small mb-4">
        Have a password instead?
        <button type="button" class="btn btn-link p-0 align-baseline" (click)="switchMode('PASSWORD')">Sign in with password</button>
      </p>
    }
    @if (mode() === 'PASSWORD') {
      <p class="small mb-4">
        <button type="button" class="btn btn-link p-0 align-baseline" (click)="switchMode('OTP')">Sign in with OTP instead</button>
      </p>
    }

    @if (mode() === 'OTP') {
      @if (step() === 'PHONE') {
        <form (ngSubmit)="onPhoneSubmit()">
          <div class="mb-3">
            <label class="form-label">Phone number</label>
            <tfa-phone-input [(ngModel)]="phone" name="phone"></tfa-phone-input>
          </div>
          @if (error()) { <p class="text-danger small">{{ error() }}</p> }
          <button type="submit" class="tp-btn tp-btn-2 w-100 py-3" [disabled]="!isPhoneValid() || sending()">
            {{ sending() ? 'Sending...' : 'Send OTP via SMS' }}
          </button>
        </form>
        <p class="text-center small text-muted mt-3">
          New here? <a routerLink="/signup">Create an account</a>
        </p>
      }

      @if (step() === 'VERIFY') {
        <p>We sent a 6-digit code to <strong>{{ phone }}</strong> via SMS.</p>
        <form (ngSubmit)="onVerifySubmit()">
          <div class="mb-3">
            <input class="form-control" [(ngModel)]="code" name="code" placeholder="Enter code" maxlength="6" />
          </div>
          @if (error()) { <p class="text-danger small">{{ error() }}</p> }
          <button type="submit" class="tp-btn tp-btn-2 w-100 py-3 mb-2" [disabled]="!code">Verify &amp; sign in</button>
        </form>
        @if (resendCooldown() > 0) {
          <p class="small text-muted mb-0">Resend in {{ resendCooldown() }}s</p>
        } @else {
          <button class="btn btn-link p-0" [disabled]="sending()" (click)="sendOtp()">Resend code</button>
        }
      }

      @if (step() === 'PROFILE') {
        <h2 class="fs-5 mb-1">Welcome to The Auth Fit</h2>
        <p class="text-muted small">Your phone is verified. Tell us who you are to finish.</p>
        <form (ngSubmit)="onProfileSubmit()">
          <div class="mb-3">
            <label class="form-label">Full name</label>
            <input class="form-control" [(ngModel)]="fullName" name="fullName" placeholder="Your full name" autocomplete="name" />
          </div>
          <div class="mb-3">
            <label class="form-label">Email <span class="text-muted small">(optional)</span></label>
            <input class="form-control" type="email" [(ngModel)]="email" name="email" placeholder="you@example.com" autocomplete="email" />
          </div>
          @if (error()) { <p class="text-danger small">{{ error() }}</p> }
          <button type="submit" class="tp-btn tp-btn-2 w-100 py-3" [disabled]="fullName.trim().length < 2 || finishing()">
            {{ finishing() ? 'Please wait...' : 'Continue' }}
          </button>
        </form>
      }
    }

    @if (mode() === 'PASSWORD') {
      <form (ngSubmit)="onPasswordSubmit()">
        <div class="mb-3">
          <label class="form-label">Phone number</label>
          <tfa-phone-input [(ngModel)]="phone" name="phonePassword"></tfa-phone-input>
        </div>
        <div class="mb-3">
          <label class="form-label">Password</label>
          <input class="form-control" type="password" [(ngModel)]="password" name="password" placeholder="Your password" autocomplete="current-password" />
        </div>
        @if (error()) { <p class="text-danger small">{{ error() }}</p> }
        <button type="submit" class="tp-btn tp-btn-2 w-100 py-3" [disabled]="!isPhoneValid() || !password || signingIn()">
          {{ signingIn() ? 'Signing in...' : 'Sign in' }}
        </button>
      </form>
      <p class="text-center small text-muted mt-3">
        New here? <a routerLink="/signup">Create an account</a>
      </p>
    }
  </div>
  `
})
export class LoginComponent implements OnDestroy {
  private auth = inject(AuthService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private http = inject(HttpClient);
  private toastr = inject(ToastrService);
  private wishlist = inject(WishlistService);

  mode = signal<Mode>('OTP');
  step = signal<Step>('PHONE');
  sending = signal(false);
  error = signal('');
  phone = '';
  code = '';
  fullName = '';
  email = '';
  password = '';
  finishing = signal(false);
  signingIn = signal(false);
  private verificationToken = '';

  // Matches the backend's Otp:ResendCooldownSeconds default - keeps "Resend code" disabled with
  // a visible countdown instead of letting every click fire another real SMS (see Issue: resend
  // sometimes silently failing, most likely the SMS gateway throttling rapid repeat sends).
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

  // Each step is now a real <form>, so pressing Enter in any of its fields submits it like a
  // shopper expects - these guard the same way the button's [disabled] already did, since a
  // native form submit (unlike a disabled button click) isn't blocked by that attribute alone.
  onPhoneSubmit(): void {
    if (this.isPhoneValid() && !this.sending()) this.sendOtp();
  }

  onVerifySubmit(): void {
    if (this.code) this.verify();
  }

  onProfileSubmit(): void {
    if (this.fullName.trim().length >= 2 && !this.finishing()) this.finish();
  }

  onPasswordSubmit(): void {
    if (this.isPhoneValid() && this.password && !this.signingIn()) this.signInWithPassword();
  }

  /** True once `phone` is a complete, validly-formatted number as emitted by tfa-phone-input
   * (currently always "+91" + 10 digits, since India is the only selectable country). */
  isPhoneValid(): boolean {
    return /^\+91[6-9]\d{9}$/.test(this.phone);
  }

  /** Switches between the OTP flow and the password flow, clearing whatever error message was
   * showing for the previous one (a stale "Invalid code" message has no business appearing
   * under the password form, and vice versa). */
  switchMode(next: Mode): void {
    this.mode.set(next);
    this.error.set('');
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

  /** Password flow's equivalent of finish() above - no verificationToken involved, just a
   * direct phone+password check against AuthService.loginWithPassword. */
  signInWithPassword(): void {
    this.signingIn.set(true);
    this.error.set('');
    this.auth.loginWithPassword(this.phone, this.password).subscribe({
      next: () => {
        this.signingIn.set(false);
        this.wishlist.loadIds();
        this.announceFirstOrderOffer();
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') || '/';
        this.router.navigateByUrl(returnUrl);
      },
      error: (err) => {
        this.signingIn.set(false);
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
