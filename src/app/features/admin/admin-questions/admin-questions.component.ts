import { Component, OnInit, OnDestroy, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../../environments/environment';

interface AdminQuestion {
  id: string; productName: string; productSlug: string; askedByName: string; phone?: string;
  questionText: string; answerText?: string; isVisible: boolean; createdAt: string; answeredAt?: string;
}

/** Mirrors admin-reviews.component.ts's shape - list/filter/paginate, plus an inline
 * answer box per unanswered question. */
@Component({
  selector: 'tfa-admin-questions',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <h1 class="tfa-display fs-3 mb-4">Product Q&amp;A</h1>

  <div class="tfa-card rounded-3 p-3 mb-3">
    <div class="row g-2 align-items-end">
      <div class="col-md-5">
        <label class="form-label small mb-1">Search</label>
        <input class="form-control form-control-sm" placeholder="Product, customer, question"
               [ngModel]="searchTerm()" (ngModelChange)="onSearchChange($event)" />
      </div>
      <div class="col-md-3">
        <label class="form-label small mb-1">Status</label>
        <select class="form-select form-select-sm" [ngModel]="answeredFilter()" (ngModelChange)="answeredFilter.set($event); goToPage(1)">
          <option [ngValue]="undefined">All</option>
          <option [ngValue]="false">Awaiting answer</option>
          <option [ngValue]="true">Answered</option>
        </select>
      </div>
      <div class="col-md-2">
        <button class="btn btn-sm btn-outline-secondary w-100" (click)="clearFilters()">Clear</button>
      </div>
    </div>
  </div>

  @if (message()) { <div class="alert alert-info py-2">{{ message() }}</div> }
  <div class="tfa-card rounded-3 p-3">
    <table class="table mb-0 align-middle">
      <thead><tr><th>Product</th><th>Customer</th><th>Question / answer</th><th>Date</th><th>Status</th><th></th></tr></thead>
      <tbody>
        @for (q of questions(); track q.id) {
          <tr [class.text-muted]="!q.isVisible">
            <td>{{ q.productName }}</td>
            <td>{{ q.askedByName }}<div class="small text-muted">{{ q.phone }}</div></td>
            <td style="max-width:360px;">
              <div class="fw-semibold" style="white-space:pre-line;">{{ q.questionText }}</div>
              @if (q.answerText) {
                <div class="small text-muted mt-1" style="white-space:pre-line;">&#8627; {{ q.answerText }}</div>
              } @else if (answering() === q.id) {
                <textarea class="form-control form-control-sm mt-2" rows="2" [(ngModel)]="answerDraft" placeholder="Write an answer..."></textarea>
                <div class="d-flex gap-1 mt-1">
                  <button class="btn btn-sm btn-primary" (click)="submitAnswer(q)">Post answer</button>
                  <button class="btn btn-sm btn-outline-secondary" (click)="answering.set(null)">Cancel</button>
                </div>
              } @else {
                <button class="btn btn-sm btn-link p-0 mt-1" (click)="startAnswer(q)">Answer</button>
              }
            </td>
            <td>{{ q.createdAt | date:'mediumDate' }}</td>
            <td>{{ q.answerText ? 'Answered' : 'Awaiting' }} &middot; {{ q.isVisible ? 'Visible' : 'Hidden' }}</td>
            <td class="text-end text-nowrap">
              <button class="btn btn-sm btn-outline-secondary me-1" (click)="setVisible(q, !q.isVisible)">{{ q.isVisible ? 'Hide' : 'Show' }}</button>
              <button class="btn btn-sm btn-outline-danger" (click)="remove(q)">{{ pendingDelete() === q.id ? 'Confirm delete' : 'Delete' }}</button>
            </td>
          </tr>
        } @empty {
          <tr><td colspan="6" class="text-muted">No questions match these filters.</td></tr>
        }
      </tbody>
    </table>

    @if (totalCount() > 0) {
      <div class="d-flex justify-content-between align-items-center pt-3 mt-2 border-top">
        <span class="small text-muted">Showing {{ rangeStart() }}&ndash;{{ rangeEnd() }} of {{ totalCount() }}</span>
        <div class="d-flex align-items-center gap-2">
          <button class="btn btn-sm btn-outline-secondary" [disabled]="page() <= 1" (click)="goToPage(page() - 1)">Previous</button>
          <span class="small">Page {{ page() }} of {{ totalPages() }}</span>
          <button class="btn btn-sm btn-outline-secondary" [disabled]="page() >= totalPages()" (click)="goToPage(page() + 1)">Next</button>
        </div>
      </div>
    }
  </div>
  `
})
export class AdminQuestionsComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  questions = signal<AdminQuestion[]>([]);
  message = signal('');
  pendingDelete = signal<string | null>(null);
  answering = signal<string | null>(null);
  answerDraft = '';

  answeredFilter = signal<boolean | undefined>(undefined);
  searchTerm = signal('');
  private searchDebounce: ReturnType<typeof setTimeout> | undefined;

  readonly pageSize = 50;
  page = signal(1);
  totalCount = signal(0);
  totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize)));
  rangeStart = computed(() => this.totalCount() === 0 ? 0 : (this.page() - 1) * this.pageSize + 1);
  rangeEnd = computed(() => Math.min(this.page() * this.pageSize, this.totalCount()));

  ngOnInit(): void { this.load(); }
  ngOnDestroy(): void { clearTimeout(this.searchDebounce); }

  onSearchChange(value: string): void {
    this.searchTerm.set(value);
    clearTimeout(this.searchDebounce);
    this.searchDebounce = setTimeout(() => this.goToPage(1), 350);
  }

  clearFilters(): void {
    this.answeredFilter.set(undefined);
    this.searchTerm.set('');
    this.goToPage(1);
  }

  goToPage(p: number): void {
    this.page.set(Math.max(1, p));
    this.load();
  }

  load(): void {
    let params = new HttpParams().set('page', this.page()).set('pageSize', this.pageSize);
    if (this.answeredFilter() !== undefined) params = params.set('answered', this.answeredFilter()!);
    if (this.searchTerm().trim()) params = params.set('search', this.searchTerm().trim());

    this.http.get<{ items: AdminQuestion[]; totalCount: number }>(`${environment.apiBaseUrl}/admin/product-questions`, { params })
      .subscribe((r) => { this.questions.set(r.items); this.totalCount.set(r.totalCount); });
  }

  startAnswer(q: AdminQuestion): void {
    this.answering.set(q.id);
    this.answerDraft = '';
  }

  submitAnswer(q: AdminQuestion): void {
    const text = this.answerDraft.trim();
    if (!text) return;
    this.http.put(`${environment.apiBaseUrl}/admin/product-questions/${q.id}/answer`, { answerText: text }).subscribe(() => {
      this.answering.set(null);
      this.message.set('Answer posted.');
      this.load();
    });
  }

  setVisible(q: AdminQuestion, visible: boolean): void {
    this.http.patch(`${environment.apiBaseUrl}/admin/product-questions/${q.id}/visible?isVisible=${visible}`, {}).subscribe(() => {
      this.message.set(visible ? 'Question is visible again.' : 'Question hidden from the store.');
      this.load();
    });
  }

  remove(q: AdminQuestion): void {
    if (this.pendingDelete() !== q.id) { this.pendingDelete.set(q.id); return; }
    this.http.delete(`${environment.apiBaseUrl}/admin/product-questions/${q.id}`).subscribe(() => {
      this.pendingDelete.set(null);
      this.message.set('Question deleted.');
      this.load();
    });
  }
}
