import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FeatureFlagsService } from '../../../core/services/feature-flags.service';
import { AdminFeatureFlagListItem, AdminFeatureFlagStats } from '../../../core/models/models';

/**
 * Admin CRUD for feature flags / A/B experiments, plus a per-flag stats view. Variants and
 * Weights are edited as plain comma-separated text fields rather than a repeater - a flag rarely
 * has more than 2-3 variants, and this mirrors how the entity itself stores them
 * (FeatureFlag.Variants/Weights, see Entities.cs). Enabled is the kill-switch: turning it off
 * makes every evaluate() call return the first variant regardless of a subject's assignment,
 * without losing any assignment/event history.
 */
@Component({
  selector: 'tfa-admin-feature-flags',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <div class="d-flex justify-content-between align-items-center mb-4">
    <h1 class="tfa-display fs-3 mb-0">Feature flags</h1>
    <button class="btn btn-sm tfa-btn-accent" (click)="openCreate()">+ New flag</button>
  </div>

  @if (message()) { <div class="alert alert-info py-2">{{ message() }}</div> }

  <div class="tfa-card rounded-3 p-3">
    <table class="table mb-0 align-middle">
      <thead><tr><th>Key</th><th>Description</th><th>Variants</th><th>Status</th><th>Updated</th><th></th></tr></thead>
      <tbody>
        @for (f of flags(); track f.id) {
          <tr>
            <td class="small fw-semibold">{{ f.key }}</td>
            <td class="small text-muted">{{ f.description || '-' }}</td>
            <td class="small">{{ f.variants }} <span class="text-muted">({{ f.weights }})</span></td>
            <td><span class="badge" [ngClass]="f.enabled ? 'bg-success-subtle text-success-emphasis' : 'bg-secondary-subtle text-secondary-emphasis'">{{ f.enabled ? 'Enabled' : 'Disabled' }}</span></td>
            <td class="small">{{ f.updatedAt | date:'mediumDate' }}</td>
            <td class="text-end">
              <button class="btn btn-sm btn-outline-secondary me-1" (click)="openStats(f)">Stats</button>
              <button class="btn btn-sm btn-outline-secondary" (click)="openEdit(f)">Edit</button>
            </td>
          </tr>
        } @empty {
          <tr><td colspan="6" class="text-muted">No feature flags yet.</td></tr>
        }
      </tbody>
    </table>
  </div>

  @if (editing()) {
    <div class="tfa-modal-backdrop" (click)="closeEdit()">
      <div class="tfa-modal" (click)="$event.stopPropagation()">
        <div class="d-flex justify-content-between align-items-start mb-3">
          <div class="fw-semibold">{{ activeFlag() ? 'Edit flag' : 'New flag' }}</div>
          <button class="btn-close" aria-label="Close" (click)="closeEdit()"></button>
        </div>

        <div class="mb-2">
          <label class="form-label small mb-1">Key</label>
          <input class="form-control form-control-sm" [(ngModel)]="form.key" [disabled]="!!activeFlag()" placeholder="e.g. checkout-redesign" />
          @if (activeFlag()) { <p class="small text-muted mt-1 mb-0">The key can't be changed once a flag exists - it's what /evaluate calls look it up by.</p> }
        </div>
        <div class="mb-2">
          <label class="form-label small mb-1">Description</label>
          <input class="form-control form-control-sm" [(ngModel)]="form.description" placeholder="What this experiment is testing" />
        </div>
        <div class="row g-2 mb-2">
          <div class="col-7">
            <label class="form-label small mb-1">Variants (comma-separated)</label>
            <input class="form-control form-control-sm" [(ngModel)]="form.variants" placeholder="control,variant-a" />
          </div>
          <div class="col-5">
            <label class="form-label small mb-1">Weights</label>
            <input class="form-control form-control-sm" [(ngModel)]="form.weights" placeholder="50,50" />
          </div>
        </div>
        <div class="form-check mb-2">
          <input class="form-check-input" type="checkbox" id="ffEnabled" [(ngModel)]="form.enabled" />
          <label class="form-check-label small" for="ffEnabled">Enabled (kill switch - turn off to force everyone onto the first variant)</label>
        </div>

        @if (formError()) { <div class="alert alert-danger py-1 small">{{ formError() }}</div> }

        <div class="d-flex justify-content-between align-items-center mt-3">
          <div>
            @if (activeFlag()) {
              <button class="btn btn-sm btn-outline-danger" [disabled]="saving()" (click)="deleteFlag()">Delete flag</button>
            }
          </div>
          <button class="btn btn-sm btn-primary" [disabled]="saving()" (click)="save()">
            {{ saving() ? 'Saving…' : 'Save' }}
          </button>
        </div>
      </div>
    </div>
  }

  @if (viewingStats()) {
    <div class="tfa-modal-backdrop" (click)="closeStats()">
      <div class="tfa-modal" (click)="$event.stopPropagation()">
        <div class="d-flex justify-content-between align-items-start mb-3">
          <div class="fw-semibold">Stats - {{ viewingStats()!.key }}</div>
          <button class="btn-close" aria-label="Close" (click)="closeStats()"></button>
        </div>
        <table class="table table-sm align-middle">
          <thead><tr><th>Variant</th><th>Assigned</th><th>Exposures</th><th>Conversions</th><th>Rate</th></tr></thead>
          <tbody>
            @for (v of viewingStats()!.variants; track v.variant) {
              <tr>
                <td class="small fw-semibold">{{ v.variant }}</td>
                <td class="small">{{ v.assignments }}</td>
                <td class="small">{{ v.exposures }}</td>
                <td class="small">{{ v.conversions }}</td>
                <td class="small">{{ (v.conversionRate * 100) | number:'1.1-1' }}%</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  }
  `,
  styles: [`
    .tfa-modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.45); z-index: 1050; display: flex; align-items: flex-start; justify-content: center; padding: 6vh 1rem; overflow-y: auto; }
    .tfa-modal { background: #fff; border-radius: 10px; padding: 1.25rem; max-width: 520px; width: 100%; max-height: 85vh; overflow-y: auto; }
  `]
})
export class AdminFeatureFlagsComponent implements OnInit {
  private flagsService = inject(FeatureFlagsService);

  message = signal('');
  flags = signal<AdminFeatureFlagListItem[]>([]);

  editing = signal(false);
  activeFlag = signal<AdminFeatureFlagListItem | null>(null);
  form = { key: '', description: '', enabled: true, variants: 'control,variant-a', weights: '50,50' };
  formError = signal('');
  saving = signal(false);

  viewingStats = signal<AdminFeatureFlagStats | null>(null);

  ngOnInit(): void { this.load(); }

  load(): void {
    this.flagsService.adminList().subscribe((r) => this.flags.set(r));
  }

  openCreate(): void {
    this.activeFlag.set(null);
    this.form = { key: '', description: '', enabled: true, variants: 'control,variant-a', weights: '50,50' };
    this.formError.set('');
    this.editing.set(true);
  }

  openEdit(f: AdminFeatureFlagListItem): void {
    this.activeFlag.set(f);
    this.form = { key: f.key, description: f.description || '', enabled: f.enabled, variants: f.variants, weights: f.weights };
    this.formError.set('');
    this.editing.set(true);
  }

  closeEdit(): void { this.editing.set(false); }

  openStats(f: AdminFeatureFlagListItem): void {
    this.flagsService.adminStats(f.id).subscribe((s) => this.viewingStats.set(s));
  }

  closeStats(): void { this.viewingStats.set(null); }

  private validate(): boolean {
    this.formError.set('');
    if (!this.form.key.trim()) { this.formError.set('A key is required.'); return false; }
    const variants = this.form.variants.split(',').map((v) => v.trim()).filter(Boolean);
    const weights = this.form.weights.split(',').map((w) => w.trim()).filter(Boolean);
    if (variants.length === 0) { this.formError.set('At least one variant is required.'); return false; }
    if (weights.length !== variants.length) { this.formError.set('Weights must have the same number of entries as variants.'); return false; }
    if (weights.some((w) => !/^\d+$/.test(w))) { this.formError.set('Weights must be non-negative whole numbers.'); return false; }
    return true;
  }

  save(): void {
    if (!this.validate()) return;
    this.saving.set(true);
    const existing = this.activeFlag();
    const req$ = existing
      ? this.flagsService.adminUpdate(existing.id, this.form)
      : this.flagsService.adminCreate(this.form);

    req$.subscribe({
      next: () => {
        this.saving.set(false);
        this.editing.set(false);
        this.message.set(existing ? 'Flag updated.' : 'Flag created.');
        this.load();
      },
      error: (err) => { this.saving.set(false); this.formError.set(err?.error?.message || 'Could not save flag.'); }
    });
  }

  deleteFlag(): void {
    const existing = this.activeFlag();
    if (!existing) return;
    if (!window.confirm(`Delete the "${existing.key}" flag? This also removes its assignment and event history.`)) return;

    this.saving.set(true);
    this.flagsService.adminDelete(existing.id).subscribe({
      next: () => { this.saving.set(false); this.editing.set(false); this.message.set('Flag deleted.'); this.load(); },
      error: (err) => { this.saving.set(false); this.formError.set(err?.error?.message || 'Could not delete flag.'); }
    });
  }
}
