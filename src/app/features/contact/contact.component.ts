import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { ContactService } from '../../core/services/contact.service';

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
    <p class="text-muted mb-4">
      Questions about an order, sizing, or anything else - send us a message and we'll get back
      to you by email, usually within a day. For order status or returns, our
      <strong>Fitzy</strong> chat (bottom-right) can often answer right away.
    </p>

    @if (sent()) {
      <div class="p-4 rounded-3" style="background: #eef2f7;">
        <h2 class="fs-5 mb-2">Message sent</h2>
        <p class="mb-0">Thanks, {{ lastName() }} - we've received your message and will reply to {{ lastEmail() }} soon.</p>
      </div>
    } @else {
      <form (ngSubmit)="onSubmit()">
        <div class="row">
          <div class="col-md-6 mb-3">
            <label class="form-label">Your name</label>
            <input class="form-control" [(ngModel)]="name" name="name" required maxlength="100" autocomplete="name" />
          </div>
          <div class="col-md-6 mb-3">
            <label class="form-label">Email</label>
            <input class="form-control" type="email" [(ngModel)]="email" name="email" required autocomplete="email" />
          </div>
        </div>
        <div class="row">
          <div class="col-md-6 mb-3">
            <label class="form-label">Phone <span class="text-muted small">(optional)</span></label>
            <input class="form-control" [(ngModel)]="phone" name="phone" autocomplete="tel" />
          </div>
          <div class="col-md-6 mb-3">
            <label class="form-label">Subject <span class="text-muted small">(optional)</span></label>
            <input class="form-control" [(ngModel)]="subject" name="subject" maxlength="150" placeholder="e.g. Order #TAF1024" />
          </div>
        </div>
        <div class="mb-3">
          <label class="form-label">Message</label>
          <textarea class="form-control" [(ngModel)]="message" name="message" rows="6" required maxlength="4000"
                    placeholder="Tell us what's up..."></textarea>
        </div>

        <!-- Honeypot: real visitors never see this field; a bot filling every input blind will
             fill it too, and the backend quietly drops the submission when it's non-empty. -->
        <div style="position: absolute; left: -9999px; width: 1px; height: 1px; overflow: hidden;" aria-hidden="true">
          <label>Leave this field blank</label>
          <input type="text" [(ngModel)]="website" name="website" tabindex="-1" autocomplete="off" />
        </div>

        @if (error()) { <p class="text-danger small">{{ error() }}</p> }

        <button type="submit" class="tp-btn tp-btn-2 py-3 px-5" [disabled]="!canSubmit() || sending()">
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

  sending = signal(false);
  error = signal<string | null>(null);
  sent = signal(false);
  lastName = signal('');
  lastEmail = signal('');

  canSubmit(): boolean {
    return this.name.trim().length > 0 && this.email.trim().length > 0 && this.message.trim().length > 0;
  }

  onSubmit(): void {
    if (!this.canSubmit() || this.sending()) return;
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
