import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ToastrService } from 'ngx-toastr';
import { AuthService } from '../../core/services/auth.service';
import { environment } from '../../../environments/environment';

interface Profile { id: string; phone: string; fullName?: string; email?: string; gender?: string; hasPassword: boolean; }
interface NotificationPreferences { newsletterSubscribed: boolean; abandonedCartEmailOptOut: boolean; stockAlertCount: number; email?: string; }

/** My profile: edit name, email and the optional gender. Phone is shown but can't be changed
 * here. Saved delivery addresses live on their own page (My addresses, under Account) rather
 * than here - this is personal details only.
 *
 * Also lets a shopper set (or change) the password used by the login page's "Sign in with
 * password" option, as an alternative to OTP - see AuthService.loginWithPassword. */
@Component({
  selector: 'tfa-profile',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <div class="container py-5" style="max-width: 920px;">
    <h1 class="fs-2 mb-1" style="font-family: var(--tp-ff-heading);">My profile</h1>
    <p class="text-muted mb-4">Keep your details up to date - your name appears on orders and deliveries.</p>

    @if (loading()) {
      <p class="text-muted">Loading...</p>
    } @else {
      <div class="row g-4">
        <div class="col-lg-7">
          <form (ngSubmit)="save()">
            <div class="mb-3">
              <label class="form-label">Phone number</label>
              <input class="form-control" [value]="phone" disabled />
              <div class="form-text">This is your sign-in number, so it can't be changed here.</div>
            </div>

            <div class="mb-3">
              <label class="form-label">Full name <span class="text-danger">*</span></label>
              <input class="form-control" [class.is-invalid]="nameError()" [ngModel]="fullName" (ngModelChange)="onFullNameChange($event)" name="fullName" maxlength="200" autocomplete="name" />
              @if (nameError()) { <div class="invalid-feedback d-block">{{ nameError() }}</div> }
            </div>

            <div class="mb-3">
              <label class="form-label">Email <span class="text-muted small">(optional)</span></label>
              <input class="form-control" [class.is-invalid]="emailError()" type="email" [ngModel]="email" (ngModelChange)="onEmailChange($event)" name="email" maxlength="200" autocomplete="email" />
              @if (emailError()) { <div class="invalid-feedback d-block">{{ emailError() }}</div> }
              <div class="form-text">Adding your email gets you invoices and order updates in your inbox too.</div>
            </div>

            <div class="mb-4">
              <label class="form-label">Gender <span class="text-muted small">(optional)</span></label>
              <select class="form-select" [(ngModel)]="gender" name="gender">
                <option value="">Prefer not to say</option>
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            @if (error()) { <p class="text-danger small">{{ error() }}</p> }

            <button type="submit" class="tp-btn tp-btn-2 py-2 px-5" [disabled]="saving()">
              {{ saving() ? 'Saving...' : 'Save changes' }}
            </button>
          </form>
        </div>

        <div class="col-lg-5">
          <div class="tfa-password-panel">
            <h2 class="fs-5 mb-1" style="font-family: var(--tp-ff-heading);">Password</h2>
            @if (hasPassword()) {
              <p class="text-muted small mb-3">Change the password you use to sign in, as an alternative to a one-time code.</p>
            } @else {
              <p class="text-muted small mb-3">Set a password so you can sign in without waiting for an SMS code next time.</p>
            }
            <form (ngSubmit)="savePassword()">
              @if (hasPassword()) {
                <div class="mb-3">
                  <label class="form-label">Current password</label>
                  <input class="form-control" type="password" [(ngModel)]="currentPassword" name="currentPassword" autocomplete="current-password" />
                </div>
              }
              <div class="mb-3">
                <label class="form-label">New password</label>
                <input class="form-control" [class.is-invalid]="newPasswordError()" type="password" [ngModel]="newPassword" (ngModelChange)="onNewPasswordChange($event)" name="newPassword" autocomplete="new-password" />
                @if (newPasswordError()) { <div class="invalid-feedback d-block">{{ newPasswordError() }}</div> }
                <div class="form-text">At least 8 characters.</div>
              </div>
              <div class="mb-4">
                <label class="form-label">Confirm new password</label>
                <input class="form-control" [class.is-invalid]="confirmPasswordError()" type="password" [ngModel]="confirmPassword" (ngModelChange)="onConfirmPasswordChange($event)" name="confirmPassword" autocomplete="new-password" />
                @if (confirmPasswordError()) { <div class="invalid-feedback d-block">{{ confirmPasswordError() }}</div> }
              </div>

              @if (passwordError()) { <p class="text-danger small">{{ passwordError() }}</p> }

              <button type="submit" class="tp-btn tp-btn-2 py-2 px-4 w-100" [disabled]="passwordSaving()">
                {{ passwordSaving() ? 'Saving...' : (hasPassword() ? 'Change password' : 'Set password') }}
              </button>
            </form>
          </div>

          <div class="tfa-password-panel mt-4">
            <h2 class="fs-5 mb-1" style="font-family: var(--tp-ff-heading);">Notification preferences</h2>
            <p class="text-muted small mb-3">
              Order confirmations, shipping and delivery updates are always sent - these aren't included below.
            </p>

            @if (prefsLoading()) {
              <p class="text-muted small">Loading...</p>
            } @else {
              <div class="form-check form-switch mb-3">
                <input class="form-check-input" type="checkbox" role="switch" id="newsletterToggle"
                       [checked]="newsletterSubscribed()" [disabled]="!email || savingPrefs()" (change)="toggleNewsletter($event)" />
                <label class="form-check-label" for="newsletterToggle">Marketing emails &amp; offers</label>
                @if (!email) { <div class="form-text">Add an email address above to subscribe.</div> }
              </div>

              <div class="form-check form-switch mb-3">
                <input class="form-check-input" type="checkbox" role="switch" id="cartReminderToggle"
                       [checked]="!abandonedCartEmailOptOut()" [disabled]="savingPrefs()" (change)="toggleCartReminder($event)" />
                <label class="form-check-label" for="cartReminderToggle">Remind me about items left in my cart</label>
              </div>

              <div class="d-flex justify-content-between align-items-center">
                <span class="small text-muted">"Notify me when in stock" alerts: {{ stockAlertCount() }} active</span>
                @if (stockAlertCount() > 0) {
                  <button type="button" class="btn btn-sm btn-outline-secondary" [disabled]="clearingAlerts()" (click)="clearStockAlerts()">
                    {{ clearingAlerts() ? 'Clearing...' : 'Clear all' }}
                  </button>
                }
              </div>

              @if (prefsMessage()) {
                <p class="small mt-2 mb-0" [class.text-danger]="prefsError()" [class.text-success]="!prefsError()">{{ prefsMessage() }}</p>
              }
            }
          </div>
        </div>
      </div>
    }
  </div>
  `,
  styles: [`
    /* A visually distinct side panel (border + soft background) rather than just another
       section of the same form, so the password controls read as a separate, secondary
       action next to the main profile details rather than one long stacked form. */
    .tfa-password-panel {
      background: var(--tfa-paper, #F7F5F0);
      border: 1px solid var(--tfa-line, #D9D3C5);
      border-radius: 6px;
      padding: 1.5rem;
    }
  `]
})
export class ProfileComponent implements OnInit {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private toastr = inject(ToastrService);

  loading = signal(true);
  saving = signal(false);
  error = signal('');
  nameError = signal('');
  emailError = signal('');

  phone = '';
  fullName = '';
  email = '';
  gender = '';

  hasPassword = signal(false);
  passwordSaving = signal(false);
  passwordError = signal('');
  newPasswordError = signal('');
  confirmPasswordError = signal('');
  currentPassword = '';
  newPassword = '';
  confirmPassword = '';

  prefsLoading = signal(true);
  savingPrefs = signal(false);
  clearingAlerts = signal(false);
  prefsMessage = signal('');
  prefsError = signal(false);
  newsletterSubscribed = signal(false);
  abandonedCartEmailOptOut = signal(false);
  stockAlertCount = signal(0);

  ngOnInit(): void {
    this.http.get<Profile>(`${environment.apiBaseUrl}/account/profile`).subscribe({
      next: (p) => {
        this.phone = p.phone;
        this.fullName = p.fullName ?? '';
        this.email = p.email ?? '';
        this.gender = p.gender ?? '';
        this.hasPassword.set(p.hasPassword);
        this.loading.set(false);
      },
      error: () => { this.loading.set(false); this.error.set('Could not load your profile.'); }
    });

    this.http.get<NotificationPreferences>(`${environment.apiBaseUrl}/account/profile/preferences`).subscribe({
      next: (p) => {
        this.newsletterSubscribed.set(p.newsletterSubscribed);
        this.abandonedCartEmailOptOut.set(p.abandonedCartEmailOptOut);
        this.stockAlertCount.set(p.stockAlertCount);
        this.prefsLoading.set(false);
      },
      error: () => { this.prefsLoading.set(false); }
    });
  }

  private readonly emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  /** Re-run on every keystroke (see the template's (ngModelChange) handlers below) as well as
   * on Save, so a field's red error clears the instant it's actually fixed instead of staying
   * stuck until the next Save click. */
  private validateName(): void {
    this.nameError.set(this.fullName.trim().length < 2 ? 'Enter your full name.' : '');
  }

  private validateEmail(): void {
    const email = this.email.trim();
    this.emailError.set(email.length > 0 && !this.emailPattern.test(email) ? 'Enter a valid email address.' : '');
  }

  onFullNameChange(value: string): void {
    this.fullName = value;
    this.validateName();
  }

  onEmailChange(value: string): void {
    this.email = value;
    this.validateEmail();
  }

  save(): void {
    this.error.set('');
    this.validateName();
    this.validateEmail();

    if (this.nameError() || this.emailError()) {
      return;
    }

    const name = this.fullName.trim();
    const email = this.email.trim();

    this.saving.set(true);
    this.http.put<Profile>(`${environment.apiBaseUrl}/account/profile`, {
      fullName: name, email: email, gender: this.gender
    }).subscribe({
      next: (p) => {
        this.saving.set(false);
        this.auth.updateUser({ fullName: p.fullName, email: p.email, gender: p.gender });
        this.toastr.success('Profile updated.');
      },
      error: (err) => {
        this.saving.set(false);
        this.error.set(err?.error?.message ?? 'Could not save your profile. Please try again.');
      }
    });
  }

  /** Re-run on every keystroke, same reasoning as validateName/validateEmail above. Confirm is
   * re-checked on either field changing, since fixing the first password should also clear a
   * "don't match" error on the second if they now do match. */
  private validateNewPassword(): void {
    this.newPasswordError.set(this.newPassword.length > 0 && this.newPassword.length < 8 ? 'At least 8 characters.' : '');
  }

  private validateConfirmPassword(): void {
    this.confirmPasswordError.set(
      this.confirmPassword.length > 0 && this.confirmPassword !== this.newPassword ? 'Passwords do not match.' : ''
    );
  }

  onNewPasswordChange(value: string): void {
    this.newPassword = value;
    this.validateNewPassword();
    this.validateConfirmPassword();
  }

  onConfirmPasswordChange(value: string): void {
    this.confirmPassword = value;
    this.validateConfirmPassword();
  }

  savePassword(): void {
    this.passwordError.set('');
    this.validateNewPassword();
    this.validateConfirmPassword();

    if (this.newPassword.length < 8) { this.newPasswordError.set('At least 8 characters.'); }
    if (this.confirmPassword !== this.newPassword) { this.confirmPasswordError.set('Passwords do not match.'); }
    if (this.newPasswordError() || this.confirmPasswordError()) return;

    if (this.hasPassword() && !this.currentPassword) {
      this.passwordError.set('Enter your current password.');
      return;
    }

    const hadPasswordAlready = this.hasPassword();
    this.passwordSaving.set(true);
    this.http.put<Profile>(`${environment.apiBaseUrl}/account/profile/password`, {
      currentPassword: hadPasswordAlready ? this.currentPassword : undefined,
      newPassword: this.newPassword
    }).subscribe({
      next: (p) => {
        this.passwordSaving.set(false);
        this.hasPassword.set(p.hasPassword);
        this.currentPassword = '';
        this.newPassword = '';
        this.confirmPassword = '';
        this.toastr.success(hadPasswordAlready ? 'Password changed.' : 'Password set.');
      },
      error: (err) => {
        this.passwordSaving.set(false);
        this.passwordError.set(err?.error?.message ?? 'Could not save your password. Please try again.');
      }
    });
  }

  private updatePreferences(next: { newsletterSubscribed: boolean; abandonedCartEmailOptOut: boolean }): void {
    this.savingPrefs.set(true);
    this.prefsMessage.set('');
    this.http.put<NotificationPreferences>(`${environment.apiBaseUrl}/account/profile/preferences`, next).subscribe({
      next: (p) => {
        this.savingPrefs.set(false);
        this.newsletterSubscribed.set(p.newsletterSubscribed);
        this.abandonedCartEmailOptOut.set(p.abandonedCartEmailOptOut);
        this.prefsError.set(false);
        this.prefsMessage.set('Preferences saved.');
      },
      error: (err) => {
        this.savingPrefs.set(false);
        this.prefsError.set(true);
        this.prefsMessage.set(err?.error?.message ?? 'Could not save your preferences. Please try again.');
        // Re-sync the toggles to what the server actually has, since the checkbox above already
        // flipped visually on click before this request came back.
        this.http.get<NotificationPreferences>(`${environment.apiBaseUrl}/account/profile/preferences`).subscribe((p) => {
          this.newsletterSubscribed.set(p.newsletterSubscribed);
          this.abandonedCartEmailOptOut.set(p.abandonedCartEmailOptOut);
        });
      }
    });
  }

  toggleNewsletter(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.updatePreferences({ newsletterSubscribed: checked, abandonedCartEmailOptOut: this.abandonedCartEmailOptOut() });
  }

  /** The switch reads "Remind me...", so it's the inverse of the stored opt-out flag. */
  toggleCartReminder(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.updatePreferences({ newsletterSubscribed: this.newsletterSubscribed(), abandonedCartEmailOptOut: !checked });
  }

  clearStockAlerts(): void {
    this.clearingAlerts.set(true);
    this.http.delete(`${environment.apiBaseUrl}/account/profile/preferences/stock-alerts`).subscribe({
      next: () => {
        this.clearingAlerts.set(false);
        this.stockAlertCount.set(0);
        this.toastr.success('Stock alerts cleared.');
      },
      error: () => {
        this.clearingAlerts.set(false);
        this.toastr.error('Could not clear stock alerts. Please try again.');
      }
    });
  }
}
