import { Component, OnInit, OnDestroy, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { AdminAuthService } from '../../../core/services/admin-auth.service';

@Component({
  selector: 'tfa-admin-inventory',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <h1 class="tfa-display fs-3 mb-4">Inventory</h1>

  @if (isManager()) {
    <div class="tfa-card rounded-3 p-4 mb-4">
      <h2 class="fs-5 mb-3">Adjust stock</h2>
      <div class="row g-2">
        <div class="col-md-4"><input class="form-control" placeholder="Variant ID" [(ngModel)]="adjustment.variantId" /></div>
        <div class="col-md-2"><input class="form-control" type="number" placeholder="+/- qty" [(ngModel)]="adjustment.changeQty" /></div>
        <div class="col-md-3">
          <select class="form-select" [(ngModel)]="adjustment.reason">
            <option value="PURCHASE_ORDER">Purchase order</option>
            <option value="RETURN">Return</option>
            <option value="ADJUSTMENT">Manual adjustment</option>
          </select>
        </div>
        <div class="col-md-3"><button class="btn tfa-btn-accent w-100" (click)="adjust()">Apply</button></div>
      </div>
      @if (message()) { <p class="small mt-2">{{ message() }}</p> }
    </div>
  }

  <div class="d-flex justify-content-between align-items-center mb-3">
    <h2 class="fs-5 mb-0">Low stock</h2>
    <input class="form-control form-control-sm" style="max-width: 280px;" placeholder="Search product or SKU"
           [ngModel]="searchTerm()" (ngModelChange)="onSearchChange($event)" />
  </div>
  <div class="tfa-card rounded-3 p-3">
    <table class="table mb-0">
      <thead><tr><th>Product</th><th>SKU</th><th>Stock</th><th>Reorder level</th></tr></thead>
      <tbody>
        @for (item of lowStock(); track item.id) {
          <tr><td>{{ item.productName }}</td><td>{{ item.variantSku }}</td>
              <td class="text-danger">{{ item.stockQty }}</td><td>{{ item.reorderLevel }}</td></tr>
        } @empty {
          <tr><td colspan="4" class="text-muted">{{ searchTerm() ? 'No matches.' : 'All variants sufficiently stocked.' }}</td></tr>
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
export class AdminInventoryComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private adminAuth = inject(AdminAuthService);
  isManager = this.adminAuth.isManager;
  lowStock = signal<any[]>([]);
  message = signal('');
  adjustment = { variantId: '', changeQty: 0, reason: 'PURCHASE_ORDER' };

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

  goToPage(p: number): void {
    this.page.set(Math.max(1, p));
    this.load();
  }

  load(): void {
    let params = new HttpParams().set('page', this.page()).set('pageSize', this.pageSize);
    if (this.searchTerm().trim()) params = params.set('search', this.searchTerm().trim());

    this.http.get<{ items: any[]; totalCount: number }>(`${environment.apiBaseUrl}/admin/inventory/low-stock`, { params })
      .subscribe((r) => { this.lowStock.set(r.items); this.totalCount.set(r.totalCount); });
  }

  adjust(): void {
    this.http.post(`${environment.apiBaseUrl}/admin/inventory/adjust`, this.adjustment).subscribe({
      next: () => { this.message.set('Stock updated.'); this.load(); },
      error: () => this.message.set('Could not update stock - check the variant ID.')
    });
  }
}
