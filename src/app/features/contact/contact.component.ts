import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { ContactService } from '../../core/services/contact.service';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Public "Contact us" page - open to guests and signed-in shoppers alike. Submits to
 * POST /api/contact, which emails support@theauthfit.com directly (see ContactController.cs);
 * nothing is stored, so there's no history to show here - just the form and a confirmation.
 */
@Component({
  selector: 'tfa-contact',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <div class="container py-5" style="max-width: 640px;">
    <h1 class="fs-2 mb-1" style="font-family: var(--tp-ff-heading);">Contact us</h1>
    <p class="text-muted mb-1">
      Questions about an order, sizing, or anything else - send us a message and we'll get back
      to you by email, usually within a day. For order status or returns, our
      <strong>Fitzy</strong> chat (bottom-right) can often answer right away.
    </p>
    <p class="text-muted mb-4">
      Prefer email? Write to us directly at
      <a href="mailto:support&#64;theauthfit.com">support&#64;theauthfit.com</a>.
    </p>

    @if (sent()) {
      <div class="p-4 rounded-3" style="background: #eef2f7;">
        <h2 class="fs-5 mb-2">Message sent</h2>
        <p class="mb-0">Thanks, {{ lastName() }} - we've received your message and will reply to {{ lastEmail() }} soon.</p>
      </div>
    } @else {
      <form (ngSubmit)="onSubmit()" novalidate>
        <div class="row">
          <div class="col-md-6 mb-3">
            <label class="form-label">Your name</label>
            <input class="form-control" [class.is-invalid]="nameError()" type="text"
                   [(ngModel)]="name" (ngModelChange)="onFieldChange()" name="name" maxlength="100" autocomplete="name" />
            @if (nameError()) { <p class="text-danger small mb-0 mt-1">{{ nameError() }}</p> }
          </div>
          <div class="col-md-6 mb-3">
            <label class="form-label">Email</label>
            <input class="form-control" [class.is-invalid]="emailError()" type="email"
                   [(ngModel)]="email" (ngModelChange)="onFieldChange()" name="email" autocomplete="email" />
            @if (emailError()) { <p class="text-danger small mb-0 mt-1">{{ emailError() }}</p> }
          </div>
        </div>
        <div class="row">
          <div class="col-md-6 mb-3">
            <label class="form-label">Phone <span class="text-muted small">(optional)</span></label>
            <input class="form-control" type="tel" [(ngModel)]="phone" name="phone" autocomplete="tel" />
          </div>
          <div class="col-md-6 mb-3">
            <label class="form-label">Subject <span class="text-muted small">(optional)</span></label>
            <input class="form-control" type="text" [(ngModel)]="subject" name="subject" maxlength="150" placeholder="e.g. Order #TAF1024" />
          </div>
        </div>
        <div class="mb-3">
          <label class="form-label">Message</label>
          <textarea class="form-control" [class.is-invalid]="messageError()" [(ngModel)]="message" (ngModelChange)="onFieldChange()" name="message" rows="6" maxlength="4000"
                    placeholder="Tell us what's up..."></textarea>
          @if (messageError()) { <p class="text-danger small mb-0 mt-1">{{ messageError() }}</p> }
        </div>

        <!-- Honeypot: real visitors never see this field; a bot filling every input blind will
             fill it too, and the backend quietly drops the submission when it's non-empty. -->
        <div style="position: absolute; left: -9999px; width: 1px; height: 1px; overflow: hidden;" aria-hidden="true">
          <label>Leave this field blank</label>
          <input type="text" [(ngModel)]="website" name="website" tabindex="-1" autocomplete="off" />
        </div>

        @if (error()) { <p class="text-danger small">{{ error() }}</p> }

        <button type="submit" class="tp-btn tp-btn-2 py-3 px-5" [disabled]="sending()">
          {{ sending() ? 'Sending...' : 'Send message' }}
        </button>
      </form>
    }
  </div>
  `
})
export class ContactComponent {
  private contact = inject(ContactService);
  private toastr = inject(ToastrService);

  name = '';
  email = '';
  phone = '';
  subject = '';
  message = '';
  website = ''; // honeypot - never set by a real user

  // Validation messages only appear once a submit has actually been attempted - not while the
  // shopper is still filling the form out, which would just be noisy/premature.
  private submitted = signal(false);

  sending = signal(false);
  error = signal<string | null>(null);
  sent = signal(false);
  lastName = signal('');
  lastEmail = signal('');

  nameError = signal<string | null>(null);
  emailError = signal<string | null>(null);
  messageError = signal<string | null>(null);

  /** Re-validates all three required fields and updates the per-field error signals. Returns
   * whether the form is valid as a whole, so onSubmit can decide whether to actually send it. */
  private validate(): boolean {
    const nameErr = this.name.trim() ? null : 'Please enter your name.';
    const emailVal = this.email.trim();
    const emailErr = !emailVal ? 'Please enter your email address.'
      : !EMAIL_RE.test(emailVal) ? 'Please enter a valid email address.'
      : null;
    const messageErr = this.message.trim() ? null : 'Please enter a message.';

    this.nameError.set(nameErr);
    this.emailError.set(emailErr);
    this.messageError.set(messageErr);

    return !nameErr && !emailErr && !messageErr;
  }

  /** Re-checks validity as the shopper types, but only once they've already tried to submit -
   * otherwise every field would show an error message before they've even started typing. */
  onFieldChange(): void {
    if (this.submitted()) this.validate();
  }

  onSubmit(): void {
    if (this.sending()) return;
    this.submitted.set(true);
    if (!this.validate()) return;

    this.error.set(null);
    this.sending.set(true);

    this.contact.submit({
      name: this.name.trim(),
      email: this.email.trim(),
      phone: this.phone.trim() || undefined,
      subject: this.subject.trim() || undefined,
      message: this.message.trim(),
      website: this.website || undefined
    }).subscribe({
      next: () => {
        this.sending.set(false);
        this.lastName.set(this.name.trim());
        this.lastEmail.set(this.email.trim());
        this.sent.set(true);
        this.toastr.success('Your message has been sent.');
      },
      error: (err) => {
        this.sending.set(false);
        const msg = typeof err?.error === 'string' ? err.error : 'Sorry, something went wrong. Please try again.';
        this.error.set(msg);
      }
    });
  }
}
