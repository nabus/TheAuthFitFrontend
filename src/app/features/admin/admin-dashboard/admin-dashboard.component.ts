import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'tfa-admin-dashboard',
  standalone: true,
  imports: [CommonModule],
  template: `
  <h1 class="tfa-display fs-3 mb-4">Dashboard</h1>
  <div class="row g-3 mb-4">
    <div class="col-md-4">
      <div class="tfa-card rounded-3 p-3">
        <div class="text-muted small">Low-stock variants</div>
        <div class="fs-2 fw-bold">{{ lowStock().length }}</div>
      </div>
    </div>
  </div>

  <h2 class="fs-5 mb-3">Low stock alerts</h2>
  <div class="tfa-card rounded-3 p-3">
    <table class="table mb-0">
      <thead><tr><th>Product</th><th>SKU</th><th>Stock</th><th>Reorder level</th></tr></thead>
      <tbody>
        @for (item of lowStock(); track item.id) {
          <tr>
            <td>{{ item.productName }}</td>
            <td>{{ item.variantSku }}</td>
            <td class="text-danger fw-semibold">{{ item.stockQty }}</td>
            <td>{{ item.reorderLevel }}</td>
          </tr>
        } @empty {
          <tr><td colspan="4" class="text-muted">All variants are sufficiently stocked.</td></tr>
        }
      </tbody>
    </table>
  </div>
  `
})
export class AdminDashboardComponent implements OnInit {
  private http = inject(HttpClient);
  lowStock = signal<any[]>([]);

  ngOnInit(): void {
    this.http.get<any[]>(`${environment.apiBaseUrl}/admin/inventory/low-stock`).subscribe((res) => this.lowStock.set(res));
  }
}
