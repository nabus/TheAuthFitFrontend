import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NewsletterService } from '../../core/services/newsletter.service';

/** Reached from the one-click unsubscribe link at the bottom of every marketing email -
 * no login, the token in the URL is the only credential needed. */
@Component({
  selector: 'tfa-unsubscribe',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
  <div class="container py-5 text-center" style="max-width: 480px;">
    @if (loading()) {
      <p class="text-muted">Processing...</p>
    } @else if (error()) {
      <h1 class="fs-3 mb-2">Something went wrong</h1>
      <p class="text-muted">{{ error() }}</p>
    } @else {
      <i class="bi bi-check-circle-fill text-success fs-1"></i>
      <h1 class="fs-3 mt-2 mb-2">You've been unsubscribed</h1>
      <p class="text-muted">{{ email() }} won't receive any more marketing emails from us. Order and shipping updates will still be sent as usual.</p>
    }
    <a routerLink="/" class="btn tp-btn tp-btn-2 mt-3">Back to shop</a>
  </div>
  `
})
export class UnsubscribeComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private newsletter = inject(NewsletterService);

  loading = signal(true);
  error = signal('');
  email = signal('');

  ngOnInit(): void {
    const token = this.route.snapshot.paramMap.get('token');
    if (!token) { this.loading.set(false); this.error.set('Invalid unsubscribe link.'); return; }

    this.newsletter.unsubscribe(token).subscribe({
      next: (r) => { this.loading.set(false); this.email.set(r.email); },
      error: (err) => { this.loading.set(false); this.error.set(err?.error?.message ?? 'This unsubscribe link is no longer valid.'); }
    });
  }
}
