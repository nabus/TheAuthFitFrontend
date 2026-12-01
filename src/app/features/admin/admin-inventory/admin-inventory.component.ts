import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'tfa-admin-inventory',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <h1 class="tfa-display fs-3 mb-4">Inventory</h1>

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

  <h2 class="fs-5 mb-3">Low stock</h2>
  <div class="tfa-card rounded-3 p-3">
    <table class="table mb-0">
      <thead><tr><th>Product</th><th>SKU</th><th>Stock</th><th>Reorder level</th></tr></thead>
      <tbody>
        @for (item of lowStock(); track item.id) {
          <tr><td>{{ item.productName }}</td><td>{{ item.variantSku }}</td>
              <td class="text-danger">{{ item.stockQty }}</td><td>{{ item.reorderLevel }}</td></tr>
        } @empty {
          <tr><td colspan="4" class="text-muted">All variants sufficiently stocked.</td></tr>
        }
      </tbody>
    </table>
  </div>
  `
})
export class AdminInventoryComponent implements OnInit {
  private http = inject(HttpClient);
  lowStock = signal<any[]>([]);
  message = signal('');
  adjustment = { variantId: '', changeQty: 0, reason: 'PURCHASE_ORDER' };

  ngOnInit(): void { this.load(); }

  load(): void {
    this.http.get<any[]>(`${environment.apiBaseUrl}/admin/inventory/low-stock`).subscribe((r) => this.lowStock.set(r));
  }

  adjust(): void {
    this.http.post(`${environment.apiBaseUrl}/admin/inventory/adjust`, this.adjustment).subscribe({
      next: () => { this.message.set('Stock updated.'); this.load(); },
      error: () => this.message.set('Could not update stock - check the variant ID.')
    });
  }
}
