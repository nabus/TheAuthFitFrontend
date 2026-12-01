import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';

interface AdminReturnRequest {
  id: string; orderNumber: string; customerName: string; customerPhone: string;
  productName: string; size?: string; color?: string; reason: string; description?: string;
  status: string; adminNotes?: string; createdAt: string;
}

@Component({
  selector: 'tfa-admin-returns',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <div class="d-flex justify-content-between align-items-center mb-4">
    <h1 class="tfa-display fs-3 mb-0">Returns &amp; queries</h1>
    <select class="form-select" style="max-width: 200px;" [(ngModel)]="statusFilter" (ngModelChange)="load()">
      <option [ngValue]="undefined">All statuses</option>
      <option value="PENDING">Pending</option>
      <option value="APPROVED">Approved</option>
      <option value="REJECTED">Rejected</option>
      <option value="COMPLETED">Completed</option>
    </select>
  </div>

  <div class="d-flex flex-column gap-3">
    @for (r of requests(); track r.id) {
      <div class="tfa-card rounded-3 p-3">
        <div class="d-flex justify-content-between align-items-start flex-wrap gap-2">
          <div>
            <div class="fw-semibold">{{ r.productName }}</div>
            <div class="small text-muted">
              {{ r.size }} {{ r.color ? '· ' + r.color : '' }} &middot; Order {{ r.orderNumber }}
            </div>
            <div class="small text-muted">{{ r.customerName }} &middot; {{ r.customerPhone }} &middot; {{ r.createdAt | date:'medium' }}</div>
          </div>
          <span class="badge"
                [class.bg-warning]="r.status === 'PENDING'"
                [class.bg-success]="r.status === 'APPROVED' || r.status === 'COMPLETED'"
                [class.bg-danger]="r.status === 'REJECTED'">
            {{ r.status }}
          </span>
        </div>

        <p class="mb-2 mt-2"><strong>{{ reasonLabel(r.reason) }}</strong>@if (r.description) { : {{ r.description }} }</p>

        <div class="row g-2 align-items-center">
          <div class="col-md-4">
            <select class="form-select form-select-sm" [(ngModel)]="r.status">
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="COMPLETED">Completed</option>
            </select>
          </div>
          <div class="col-md-6">
            <input class="form-control form-control-sm" placeholder="Internal note (optional)" [(ngModel)]="r.adminNotes" />
          </div>
          <div class="col-md-2">
            <button class="btn btn-sm tfa-btn-accent w-100" (click)="updateStatus(r)">Save</button>
          </div>
        </div>
      </div>
    } @empty {
      <p class="text-muted">No return requests yet.</p>
    }
  </div>
  `
})
export class AdminReturnsComponent implements OnInit {
  private http = inject(HttpClient);

  requests = signal<AdminReturnRequest[]>([]);
  statusFilter: string | undefined = undefined;

  private reasonLabels: Record<string, string> = {
    FAULTY: 'Faulty or damaged item',
    WRONG_ITEM: 'Wrong item received',
    WRONG_SIZE: "Doesn't fit / wrong size",
    NOT_AS_DESCRIBED: 'Not as described',
    CHANGED_MIND: 'Changed my mind',
    OTHER: 'Other / general query'
  };

  reasonLabel(reason: string): string {
    return this.reasonLabels[reason] ?? reason;
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    const query = this.statusFilter ? `?status=${this.statusFilter}` : '';
    this.http.get<AdminReturnRequest[]>(`${environment.apiBaseUrl}/admin/returns${query}`).subscribe((r) => this.requests.set(r));
  }

  updateStatus(r: AdminReturnRequest): void {
    this.http.patch(`${environment.apiBaseUrl}/admin/returns/${r.id}/status`, {
      status: r.status, adminNotes: r.adminNotes
    }).subscribe(() => this.load());
  }
}
