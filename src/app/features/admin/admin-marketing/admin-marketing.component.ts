import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { AdminNewsletterSubscriber, AdminCampaignListItem, AdminCampaignDetail } from '../../../core/models/models';

/**
 * Admin newsletter subscriber list + marketing campaigns. A campaign is drafted here, previewed,
 * then sent once - Send is irreversible (mirrors AdminMarketingController.SendCampaign), so the
 * UI confirms before firing it.
 */
@Component({
  selector: 'tfa-admin-marketing',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <div class="d-flex justify-content-between align-items-center mb-4">
    <h1 class="tfa-display fs-3 mb-0">Marketing</h1>
  </div>

  <ul class="nav nav-tabs mb-3">
    <li class="nav-item"><a class="nav-link" [class.active]="tab() === 'campaigns'" (click)="tab.set('campaigns')" style="cursor:pointer">Campaigns</a></li>
    <li class="nav-item"><a class="nav-link" [class.active]="tab() === 'subscribers'" (click)="tab.set('subscribers'); loadSubscribers()" style="cursor:pointer">Subscribers</a></li>
  </ul>

  @if (tab() === 'campaigns') {
    <div class="d-flex justify-content-end mb-3">
      <button class="btn btn-sm tfa-btn-accent" (click)="openCreate()">+ New campaign</button>
    </div>

    @if (message()) { <div class="alert alert-info py-2">{{ message() }}</div> }

    <div class="tfa-card rounded-3 p-3">
      <table class="table mb-0 align-middle">
        <thead><tr><th>Subject</th><th>Audience</th><th>Status</th><th>Recipients</th><th>Created</th><th>Sent</th><th></th></tr></thead>
        <tbody>
          @for (c of campaigns(); track c.id) {
            <tr>
              <td class="small">{{ c.subject }}</td>
              <td class="small">{{ c.audience === 'SUBSCRIBERS' ? 'Newsletter subscribers' : 'All customers' }}</td>
              <td><span class="badge" [ngClass]="statusBadgeClass(c.status)">{{ c.status }}</span></td>
              <td class="small">
                @if (c.status === 'SENT') { {{ c.recipientCount }} sent @if (c.failedCount > 0) { , {{ c.failedCount }} failed } }
                @else { - }
              </td>
              <td class="small">{{ c.createdAt | date:'mediumDate' }}</td>
              <td class="small">{{ c.sentAt ? (c.sentAt | date:'mediumDate') : '-' }}</td>
              <td class="text-end">
                <button class="btn btn-sm btn-outline-secondary" (click)="openDetail(c)">{{ c.status === 'DRAFT' ? 'Edit' : 'View' }}</button>
              </td>
            </tr>
          } @empty {
            <tr><td colspan="7" class="text-muted">No campaigns yet.</td></tr>
          }
        </tbody>
      </table>
    </div>
  }

  @if (tab() === 'subscribers') {
    <div class="tfa-card rounded-3 p-3 mb-3">
      <div class="row g-2 align-items-end">
        <div class="col-md-6">
          <label class="form-label small mb-1">Search</label>
          <input class="form-control form-control-sm" placeholder="Email" [ngModel]="search()" (ngModelChange)="onSearchChange($event)" />
        </div>
        <div class="col-md-6 text-md-end small text-muted">
          {{ subscribedCount() }} subscribed of {{ totalCount() }} total
        </div>
      </div>
    </div>
    <div class="tfa-card rounded-3 p-3">
      <table class="table mb-0 align-middle">
        <thead><tr><th>Email</th><th>Status</th><th>Subscribed</th><th>Unsubscribed</th></tr></thead>
        <tbody>
          @for (s of subscribers(); track s.id) {
            <tr>
              <td class="small">{{ s.email }}</td>
              <td><span class="badge" [ngClass]="s.status === 'SUBSCRIBED' ? 'bg-success-subtle text-success-emphasis' : 'bg-secondary-subtle text-secondary-emphasis'">{{ s.status }}</span></td>
              <td class="small">{{ s.subscribedAt | date:'mediumDate' }}</td>
              <td class="small">{{ s.unsubscribedAt ? (s.unsubscribedAt | date:'mediumDate') : '-' }}</td>
            </tr>
          } @empty {
            <tr><td colspan="4" class="text-muted">No subscribers found.</td></tr>
          }
        </tbody>
      </table>
    </div>
  }

  @if (editing()) {
    <div class="tfa-modal-backdrop" (click)="closeEdit()">
      <div class="tfa-modal" (click)="$event.stopPropagation()">
        <div class="d-flex justify-content-between align-items-start mb-3">
          <div class="fw-semibold">{{ activeCampaign() ? (activeCampaign()!.status === 'DRAFT' ? 'Edit campaign' : 'Campaign') : 'New campaign' }}</div>
          <button class="btn-close" aria-label="Close" (click)="closeEdit()"></button>
        </div>

        <div class="mb-2">
          <label class="form-label small mb-1">Subject</label>
          <input class="form-control form-control-sm" [(ngModel)]="form.subject" [disabled]="readOnly()" />
        </div>
        <div class="mb-2">
          <label class="form-label small mb-1">Audience</label>
          <select class="form-select form-select-sm" [(ngModel)]="form.audience" [disabled]="readOnly()">
            <option value="SUBSCRIBERS">Newsletter subscribers</option>
            <option value="ALL_CUSTOMERS">All customers with an email on file</option>
          </select>
        </div>
        <div class="mb-2">
          <label class="form-label small mb-1">Email body (HTML)</label>
          <textarea class="form-control form-control-sm" rows="8" [(ngModel)]="form.body" [disabled]="readOnly()"></textarea>
          <p class="small text-muted mt-1 mb-0">An unsubscribe link is appended automatically when sent to newsletter subscribers.</p>
        </div>

        @if (formError()) { <div class="alert alert-danger py-1 small">{{ formError() }}</div> }

        <div class="d-flex justify-content-between align-items-center mt-3">
          <div>
            @if (activeCampaign() && activeCampaign()!.status === 'DRAFT') {
              <button class="btn btn-sm btn-outline-danger" [disabled]="saving()" (click)="deleteCampaign()">Delete draft</button>
            }
          </div>
          <div class="d-flex gap-2">
            @if (!readOnly()) {
              <button class="btn btn-sm btn-outline-secondary" [disabled]="saving()" (click)="saveDraft()">
                {{ saving() ? 'Saving…' : 'Save draft' }}
              </button>
              <button class="btn btn-sm btn-primary" [disabled]="saving() || sending()" (click)="confirmSend()">
                {{ sending() ? 'Sending…' : 'Send now' }}
              </button>
            }
          </div>
        </div>
      </div>
    </div>
  }
  `,
  styles: [`
    .tfa-modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.45); z-index: 1050; display: flex; align-items: flex-start; justify-content: center; padding: 6vh 1rem; overflow-y: auto; }
    .tfa-modal { background: #fff; border-radius: 10px; padding: 1.25rem; max-width: 560px; width: 100%; max-height: 85vh; overflow-y: auto; }
  `]
})
export class AdminMarketingComponent implements OnInit {
  private http = inject(HttpClient);

  tab = signal<'campaigns' | 'subscribers'>('campaigns');
  message = signal('');

  campaigns = signal<AdminCampaignListItem[]>([]);
  subscribers = signal<AdminNewsletterSubscriber[]>([]);
  totalCount = signal(0);
  subscribedCount = signal(0);
  search = signal('');
  private searchDebounce: ReturnType<typeof setTimeout> | undefined;

  editing = signal(false);
  activeCampaign = signal<AdminCampaignDetail | null>(null);
  form = { subject: '', audience: 'SUBSCRIBERS' as 'SUBSCRIBERS' | 'ALL_CUSTOMERS', body: '' };
  formError = signal('');
  saving = signal(false);
  sending = signal(false);

  readOnly(): boolean {
    const c = this.activeCampaign();
    return !!c && c.status !== 'DRAFT';
  }

  ngOnInit(): void { this.loadCampaigns(); }

  loadCampaigns(): void {
    this.http.get<AdminCampaignListItem[]>(`${environment.apiBaseUrl}/admin/marketing/campaigns`)
      .subscribe((r) => this.campaigns.set(r));
  }

  onSearchChange(value: string): void {
    this.search.set(value);
    clearTimeout(this.searchDebounce);
    this.searchDebounce = setTimeout(() => this.loadSubscribers(), 350);
  }

  loadSubscribers(): void {
    const params: Record<string, string> = {};
    const term = this.search().trim();
    if (term) params['search'] = term;
    this.http.get<{ items: AdminNewsletterSubscriber[]; totalCount: number; subscribedCount: number }>(
      `${environment.apiBaseUrl}/admin/marketing/subscribers`, { params }
    ).subscribe((r) => {
      this.subscribers.set(r.items);
      this.totalCount.set(r.totalCount);
      this.subscribedCount.set(r.subscribedCount);
    });
  }

  statusBadgeClass(status: string): string {
    if (status === 'SENT') return 'bg-success-subtle text-success-emphasis';
    if (status === 'SENDING') return 'bg-warning-subtle text-warning-emphasis';
    return 'bg-secondary-subtle text-secondary-emphasis';
  }

  openCreate(): void {
    this.activeCampaign.set(null);
    this.form = { subject: '', audience: 'SUBSCRIBERS', body: '' };
    this.formError.set('');
    this.editing.set(true);
  }

  openDetail(c: AdminCampaignListItem): void {
    this.formError.set('');
    this.http.get<AdminCampaignDetail>(`${environment.apiBaseUrl}/admin/marketing/campaigns/${c.id}`).subscribe((detail) => {
      this.activeCampaign.set(detail);
      this.form = { subject: detail.subject, audience: detail.audience, body: detail.body };
      this.editing.set(true);
    });
  }

  closeEdit(): void { this.editing.set(false); }

  private validate(): boolean {
    this.formError.set('');
    if (!this.form.subject.trim()) { this.formError.set('A subject is required.'); return false; }
    if (!this.form.body.trim()) { this.formError.set('Email body is required.'); return false; }
    return true;
  }

  saveDraft(): void {
    if (!this.validate()) return;
    this.saving.set(true);
    const existing = this.activeCampaign();
    const req$ = existing
      ? this.http.put<AdminCampaignDetail>(`${environment.apiBaseUrl}/admin/marketing/campaigns/${existing.id}`, this.form)
      : this.http.post<AdminCampaignDetail>(`${environment.apiBaseUrl}/admin/marketing/campaigns`, this.form);

    req$.subscribe({
      next: (c) => {
        this.saving.set(false);
        this.activeCampaign.set(c);
        this.message.set('Draft saved.');
        this.loadCampaigns();
      },
      error: (err) => { this.saving.set(false); this.formError.set(err?.error?.message || 'Could not save draft.'); }
    });
  }

  confirmSend(): void {
    if (!this.validate()) return;
    const audienceLabel = this.form.audience === 'SUBSCRIBERS' ? 'all newsletter subscribers' : 'all customers with an email on file';
    if (!window.confirm(`Send "${this.form.subject}" to ${audienceLabel} now? This can't be undone.`)) return;

    this.saving.set(true);
    const existing = this.activeCampaign();
    const save$ = existing
      ? this.http.put<AdminCampaignDetail>(`${environment.apiBaseUrl}/admin/marketing/campaigns/${existing.id}`, this.form)
      : this.http.post<AdminCampaignDetail>(`${environment.apiBaseUrl}/admin/marketing/campaigns`, this.form);

    save$.subscribe({
      next: (c) => {
        this.saving.set(false);
        this.sending.set(true);
        this.http.post<AdminCampaignDetail>(`${environment.apiBaseUrl}/admin/marketing/campaigns/${c.id}/send`, {}).subscribe({
          next: (sent) => {
            this.sending.set(false);
            this.activeCampaign.set(sent);
            this.message.set(`Campaign sent to ${sent.recipientCount} recipient(s)${sent.failedCount > 0 ? ` (${sent.failedCount} failed)` : ''}.`);
            this.editing.set(false);
            this.loadCampaigns();
          },
          error: (err) => { this.sending.set(false); this.formError.set(err?.error?.message || 'Could not send campaign.'); }
        });
      },
      error: (err) => { this.saving.set(false); this.formError.set(err?.error?.message || 'Could not save draft.'); }
    });
  }

  deleteCampaign(): void {
    const existing = this.activeCampaign();
    if (!existing) return;
    if (!window.confirm('Delete this draft campaign?')) return;

    this.saving.set(true);
    this.http.delete(`${environment.apiBaseUrl}/admin/marketing/campaigns/${existing.id}`).subscribe({
      next: () => { this.saving.set(false); this.editing.set(false); this.message.set('Draft deleted.'); this.loadCampaigns(); },
      error: (err) => { this.saving.set(false); this.formError.set(err?.error?.message || 'Could not delete draft.'); }
    });
  }
}
