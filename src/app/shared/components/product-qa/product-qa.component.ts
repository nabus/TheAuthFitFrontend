import { Component, OnInit, inject, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ProductQuestionsService } from '../../../core/services/product-questions.service';
import { ProductQuestion } from '../../../core/models/models';

const MAX_QUESTION_LENGTH = 500;

/**
 * Product Q&A (embedded on the product page, right after reviews). Unlike reviews, asking
 * needs no purchase - this is for people still deciding whether to buy - just being logged in.
 * Everyone, including a logged-out visitor, can read every answered/unanswered question;
 * only a signed-in shopper sees the "Ask a question" form.
 */
@Component({
  selector: 'tfa-product-qa',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
  <section id="qa" class="pt-20 pb-60">
    <div class="container">
      <h2 class="fs-3 mb-4" style="font-family: var(--tp-ff-heading);">Questions &amp; answers</h2>

      <div class="rounded-3 p-4 mb-4" style="border:1px solid var(--tp-border-primary); max-width: 700px;">
        @if (!auth.isLoggedIn()) {
          <p class="text-muted mb-0"><a routerLink="/login">Sign in</a> to ask a question about this product.</p>
        } @else {
          <label class="form-label small mb-1">Have a question about sizing, material, or anything else?</label>
          <textarea class="form-control mb-2" rows="2" [maxlength]="maxLength"
                    [ngModel]="draft()" (ngModelChange)="draft.set($event)" placeholder="e.g. Does this run true to size?"></textarea>
          <div class="d-flex align-items-center justify-content-between">
            <span class="small text-muted">{{ draft().length }}/{{ maxLength }}</span>
            <button class="tp-btn tp-btn-2 py-2 px-4" [disabled]="!draft().trim() || posting()" (click)="submit()">
              {{ posting() ? 'Posting...' : 'Ask' }}
            </button>
          </div>
          @if (error()) { <p class="text-danger small mt-2 mb-0">{{ error() }}</p> }
        }
      </div>

      @if (loading()) {
        <p class="text-muted">Loading...</p>
      } @else if (items().length === 0) {
        <p class="text-muted">No questions yet - be the first to ask.</p>
      } @else {
        <div class="d-flex flex-column gap-3" style="max-width: 700px;">
          @for (q of items(); track q.id) {
            <div class="rounded-3 p-3" style="border:1px solid var(--tp-border-primary);">
              <div class="d-flex align-items-start gap-2">
                <i class="bi bi-question-circle-fill mt-1" style="color:var(--tp-theme-primary, #0989FF);"></i>
                <div>
                  <p class="mb-1 fw-semibold">{{ q.questionText }}</p>
                  <p class="small text-muted mb-0">Asked by {{ q.askedByName }} &middot; {{ q.createdAt | date:'mediumDate' }}</p>
                </div>
              </div>
              @if (q.answerText) {
                <div class="d-flex align-items-start gap-2 mt-2 ps-1">
                  <i class="bi bi-reply-fill mt-1 text-muted"></i>
                  <div>
                    <p class="mb-1">{{ q.answerText }}</p>
                    <p class="small text-muted mb-0">The Auth Fit team &middot; {{ q.answeredAt | date:'mediumDate' }}</p>
                  </div>
                </div>
              } @else {
                <p class="small text-muted fst-italic mt-2 mb-0 ps-4">Awaiting an answer from our team.</p>
              }
            </div>
          }
        </div>
      }
    </div>
  </section>
  `
})
export class ProductQaComponent implements OnInit {
  slug = input.required<string>();
  protected auth = inject(AuthService);
  private qaSvc = inject(ProductQuestionsService);

  readonly maxLength = MAX_QUESTION_LENGTH;
  items = signal<ProductQuestion[]>([]);
  loading = signal(true);
  draft = signal('');
  posting = signal(false);
  error = signal('');

  ngOnInit(): void {
    this.qaSvc.list(this.slug()).subscribe({
      next: (r) => { this.items.set(r); this.loading.set(false); },
      error: () => { this.items.set([]); this.loading.set(false); }
    });
  }

  submit(): void {
    const text = this.draft().trim();
    if (!text) return;
    this.posting.set(true);
    this.error.set('');
    this.qaSvc.ask(this.slug(), text).subscribe({
      next: (q) => {
        this.items.update((list) => [q, ...list]);
        this.draft.set('');
        this.posting.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.message || 'Something went wrong - please try again.');
        this.posting.set(false);
      }
    });
  }
}
