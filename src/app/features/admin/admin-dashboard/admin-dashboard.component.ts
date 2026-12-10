import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';

interface DailySalesPoint { date: string; revenue: number; orders: number; }
interface TopProduct { productName: string; unitsSold: number; revenue: number; }
interface OrderStatusCount { status: string; count: number; }
interface GuestVsSignedIn {
  guestOrders: number; guestRevenue: number; guestAvgOrderValue: number;
  signedInOrders: number; signedInRevenue: number; signedInAvgOrderValue: number;
}
interface DashboardSummary {
  days: number; totalRevenue: number; orderCount: number; avgOrderValue: number;
  daily: DailySalesPoint[]; topProducts: TopProduct[]; statusBreakdown: OrderStatusCount[];
  checkoutMix: GuestVsSignedIn;
}
interface RangeOption { key: string; label: string; shortLabel: string; days: number; }

/**
 * Landing page for the admin panel: revenue/order stat tiles, a trailing-window sales chart,
 * top-selling products, an order-status funnel, and the pre-existing low-stock table.
 * AdminDashboardController.Summary does all the aggregation server-side; this component just
 * renders it. The sales chart is a small hand-drawn inline SVG (no charting library in this
 * project) rather than a full dataviz build - a sparkline-style bar chart is enough for "is
 * this week trending up or down" at a glance.
 */
@Component({
  selector: 'tfa-admin-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <div class="d-flex justify-content-between align-items-center mb-4">
    <h1 class="tfa-display fs-3 mb-0">Dashboard</h1>
    <div class="d-flex align-items-center gap-2">
      @if (rangeKey() === 'custom') {
        <input type="date" class="form-control form-control-sm" style="width:auto;"
               [ngModel]="customFrom()" (ngModelChange)="customFrom.set($event)" [max]="customTo() || today" [disabled]="loadingSummary()" />
        <span class="text-muted small">to</span>
        <input type="date" class="form-control form-control-sm" style="width:auto;"
               [ngModel]="customTo()" (ngModelChange)="customTo.set($event)" [min]="customFrom()" [max]="today" [disabled]="loadingSummary()" />
        <button class="btn btn-sm tfa-btn-accent" [disabled]="!customFrom() || !customTo() || loadingSummary()" (click)="loadSummary()">Apply</button>
      }
      <select class="form-select form-select-sm" style="width:auto;" [ngModel]="rangeKey()" (ngModelChange)="onRangeChange($event)" [disabled]="loadingSummary()">
        @for (r of ranges; track r.key) { <option [ngValue]="r.key">{{ r.label }}</option> }
      </select>
      <button class="btn btn-sm btn-outline-secondary" [disabled]="exporting() || !summary()" (click)="exportPdf()">
        @if (exporting()) {
          <span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Exporting...
        } @else {
          <i class="bi bi-file-earmark-pdf"></i> Export PDF
        }
      </button>
    </div>
  </div>

  <div class="position-relative" style="min-height: 120px;">
    @if (loadingSummary()) {
      <div class="d-flex flex-column align-items-center justify-content-center position-absolute top-0 start-0 w-100 h-100"
           style="background: rgba(255,255,255,0.75); z-index: 10; min-height: 120px;">
        <div class="spinner-border text-secondary" role="status"><span class="visually-hidden">Loading...</span></div>
        <div class="small text-muted mt-2">Loading dashboard...</div>
      </div>
    }
    @if (summary(); as s) {
    <div class="row g-3 mb-4">
      <div class="col-md-3">
        <div class="tfa-card rounded-3 p-3">
          <div class="text-muted small">Revenue ({{ rangeShortLabel() }})</div>
          <div class="fs-2 fw-bold">&#8377;{{ s.totalRevenue | number:'1.0-0' }}</div>
        </div>
      </div>
      <div class="col-md-3">
        <div class="tfa-card rounded-3 p-3">
          <div class="text-muted small">Paid orders</div>
          <div class="fs-2 fw-bold">{{ s.orderCount }}</div>
        </div>
      </div>
      <div class="col-md-3">
        <div class="tfa-card rounded-3 p-3">
          <div class="text-muted small">Avg. order value</div>
          <div class="fs-2 fw-bold">&#8377;{{ s.avgOrderValue | number:'1.0-0' }}</div>
        </div>
      </div>
      <div class="col-md-3">
        <div class="tfa-card rounded-3 p-3">
          <div class="text-muted small">Low-stock variants</div>
          <div class="fs-2 fw-bold">{{ lowStock().length }}</div>
        </div>
      </div>
    </div>

    <div class="row g-3 mb-4">
      <div class="col-lg-8">
        <div class="tfa-card rounded-3 p-3 h-100">
          <h2 class="fs-6 mb-3">Daily revenue</h2>
          @if (s.daily.length) {
            <svg [attr.viewBox]="'0 0 ' + chartWidth(s.daily.length) + ' 160'" style="width:100%; height:160px;">
              @for (bar of chartBars(s.daily); track bar.date) {
                <rect [attr.x]="bar.x" [attr.y]="bar.y" [attr.width]="bar.barWidth" [attr.height]="bar.height"
                      [attr.fill]="bar.revenue > 0 ? '#B8863F' : '#e9e5da'" rx="2">
                  <title>{{ bar.date | date:'d MMM yyyy' }}: &#8377;{{ bar.revenue | number:'1.0-0' }} ({{ bar.orders }} orders)</title>
                </rect>
              }
            </svg>
            <div class="d-flex justify-content-between small text-muted mt-1">
              <span>{{ s.daily[0].date | date:'d MMM' }}</span>
              <span>{{ s.daily[s.daily.length - 1].date | date:'d MMM' }}</span>
            </div>
            <div class="d-flex align-items-center gap-3 small text-muted mt-2">
              <span class="d-inline-flex align-items-center gap-1">
                <span style="display:inline-block; width:10px; height:10px; border-radius:2px; background:#B8863F;"></span>
                Has sales
              </span>
              <span class="d-inline-flex align-items-center gap-1">
                <span style="display:inline-block; width:10px; height:10px; border-radius:2px; background:#e9e5da;"></span>
                No sales
              </span>
            </div>
          } @else {
            <p class="text-muted small mb-0">No paid orders in this window yet.</p>
          }
        </div>
      </div>
      <div class="col-lg-4">
        <div class="tfa-card rounded-3 p-3 h-100">
          <h2 class="fs-6 mb-3">Order status</h2>
          @for (st of s.statusBreakdown; track st.status) {
            <div class="d-flex justify-content-between small py-1">
              <span>{{ st.status }}</span>
              <span class="fw-semibold">{{ st.count }}</span>
            </div>
          } @empty {
            <p class="text-muted small mb-0">No orders in this window.</p>
          }
        </div>
      </div>
    </div>

    <h2 class="fs-5 mb-3">Top products</h2>
    <div class="tfa-card rounded-3 p-3 mb-4">
      <table class="table mb-0">
        <thead><tr><th>Product</th><th>Units sold</th><th>Revenue</th></tr></thead>
        <tbody>
          @for (p of s.topProducts; track p.productName) {
            <tr><td>{{ p.productName }}</td><td>{{ p.unitsSold }}</td><td>&#8377;{{ p.revenue | number:'1.0-0' }}</td></tr>
          } @empty {
            <tr><td colspan="3" class="text-muted">No sales in this window yet.</td></tr>
          }
        </tbody>
      </table>
    </div>
    <h2 class="fs-5 mb-3">Guest vs signed-in checkout</h2>
    <div class="row g-3 mb-4">
      <div class="col-md-6">
        <div class="tfa-card rounded-3 p-3 h-100">
          <div class="d-flex justify-content-between align-items-center mb-2">
            <h3 class="fs-6 mb-0">Guest checkout</h3>
            <span class="badge bg-secondary">{{ s.checkoutMix.guestOrders }} orders</span>
          </div>
          <p class="small text-muted mb-1">First-time buyers who never set a password - bought via OTP only.</p>
          <div class="d-flex justify-content-between small"><span>Revenue</span><span class="fw-semibold">&#8377;{{ s.checkoutMix.guestRevenue | number:'1.0-0' }}</span></div>
          <div class="d-flex justify-content-between small"><span>Avg order value</span><span class="fw-semibold">&#8377;{{ s.checkoutMix.guestAvgOrderValue | number:'1.0-0' }}</span></div>
        </div>
      </div>
      <div class="col-md-6">
        <div class="tfa-card rounded-3 p-3 h-100">
          <div class="d-flex justify-content-between align-items-center mb-2">
            <h3 class="fs-6 mb-0">Signed-in checkout</h3>
            <span class="badge bg-secondary">{{ s.checkoutMix.signedInOrders }} orders</span>
          </div>
          <p class="small text-muted mb-1">Returning customers, or anyone who's set a password on their account.</p>
          <div class="d-flex justify-content-between small"><span>Revenue</span><span class="fw-semibold">&#8377;{{ s.checkoutMix.signedInRevenue | number:'1.0-0' }}</span></div>
          <div class="d-flex justify-content-between small"><span>Avg order value</span><span class="fw-semibold">&#8377;{{ s.checkoutMix.signedInAvgOrderValue | number:'1.0-0' }}</span></div>
        </div>
      </div>
    </div>
    } @else if (!loadingSummary()) {
      <p class="text-muted">No data to show.</p>
    }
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
  summary = signal<DashboardSummary | null>(null);
  loadingSummary = signal(false);
  exporting = signal(false);

  // "Last 6/9 months" use a fixed day-count approximation (183/274 days back from today) -
  // simpler than calendar-month math and close enough for a dashboard window. "This year" is
  // a true year-to-date count (days since 1 Jan), computed once when the component loads.
  // AdminDashboardController.Summary clamps days to 365 max, so a 366-day leap-year YTD just
  // loses its very last day - not worth the extra complexity to special-case.
  readonly ranges: RangeOption[] = [
    { key: '7d', label: 'Last 7 days', shortLabel: '7d', days: 7 },
    { key: '30d', label: 'Last 30 days', shortLabel: '30d', days: 30 },
    { key: '90d', label: 'Last 90 days', shortLabel: '90d', days: 90 },
    { key: '6m', label: 'Last 6 months', shortLabel: '6mo', days: 183 },
    { key: '9m', label: 'Last 9 months', shortLabel: '9mo', days: 274 },
    { key: 'ytd', label: 'This year', shortLabel: 'YTD', days: AdminDashboardComponent.daysSinceYearStart() },
    { key: 'custom', label: 'Custom range', shortLabel: 'Custom', days: 0 }
  ];

  rangeKey = signal('30d');
  selectedRange = computed(() => this.ranges.find((r) => r.key === this.rangeKey()) ?? this.ranges[1]);

  readonly today = AdminDashboardComponent.toDateInput(new Date());
  customFrom = signal('');
  customTo = signal('');

  /** Short tile label: the preset's own shortLabel, or "1 Dec – 7 Dec" once both custom dates
   * are picked (otherwise falls back to "Custom" until the range is complete). */
  rangeShortLabel = computed(() => {
    if (this.rangeKey() !== 'custom') return this.selectedRange().shortLabel;
    if (!this.customFrom() || !this.customTo()) return 'Custom';
    const fmt = (s: string) => new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    return `${fmt(this.customFrom())} – ${fmt(this.customTo())}`;
  });

  private static daysSinceYearStart(): number {
    const now = new Date();
    const jan1 = new Date(now.getFullYear(), 0, 1);
    return Math.floor((now.getTime() - jan1.getTime()) / 86_400_000) + 1;
  }

  private static toDateInput(d: Date): string {
    return d.toISOString().slice(0, 10);
  }

  ngOnInit(): void {
    // Low-stock has its own paginated grid at /secure-admin/inventory; here we only need the
    // first page's worth for the count tile and summary table, same as before this rewrite.
    this.http.get<{ items: any[] }>(`${environment.apiBaseUrl}/admin/inventory/low-stock`)
      .subscribe((res) => this.lowStock.set(res.items));
    this.loadSummary();
  }

  onRangeChange(key: string): void {
    this.rangeKey.set(key);
    if (key === 'custom') {
      // Seed with a sensible default (last 30 days) so switching to Custom shows data right
      // away rather than an empty dashboard until both dates are picked; admin can then adjust
      // either end and hit Apply.
      if (!this.customFrom() || !this.customTo()) {
        const to = new Date();
        const from = new Date();
        from.setDate(from.getDate() - 29);
        this.customFrom.set(AdminDashboardComponent.toDateInput(from));
        this.customTo.set(AdminDashboardComponent.toDateInput(to));
      }
    }
    this.loadSummary();
  }

  loadSummary(): void {
    // Previous data (if any) stays on screen under the overlay while this reloads, rather than
    // being cleared first - avoids a flash of empty tiles on every range change, which for a
    // short preset (7d/30d) resolves almost instantly anyway.
    this.loadingSummary.set(true);
    this.http.get<DashboardSummary>(`${environment.apiBaseUrl}/admin/dashboard/summary?${this.rangeQueryParams()}`)
      .subscribe({
        next: (s) => { this.summary.set(s); this.loadingSummary.set(false); },
        error: (err) => { console.error('Dashboard summary load failed', err); this.loadingSummary.set(false); }
      });
  }

  private rangeQueryParams(): string {
    return this.rangeKey() === 'custom' && this.customFrom() && this.customTo()
      ? `from=${this.customFrom()}&to=${this.customTo()}`
      : `days=${this.selectedRange().days}`;
  }

  /** Downloads the same figures currently on screen as a PDF (AdminDashboardController's
   * export-pdf endpoint, same days/from/to contract as the JSON summary) rather than
   * rendering one client-side, so the PDF always matches exactly what was aggregated server-side. */
  exportPdf(): void {
    this.exporting.set(true);
    this.http.get(`${environment.apiBaseUrl}/admin/dashboard/export-pdf?${this.rangeQueryParams()}`, { responseType: 'blob' })
      .subscribe({
        next: (blob) => {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `dashboard-report-${AdminDashboardComponent.toDateInput(new Date())}.pdf`;
          a.click();
          URL.revokeObjectURL(url);
          this.exporting.set(false);
        },
        error: (err) => {
          console.error('Dashboard PDF export failed', err);
          this.exporting.set(false);
        }
      });
  }

  chartWidth(pointCount: number): number {
    return Math.max(pointCount * 10, 100);
  }

  /** Lays out each day's revenue as a bar, scaled to the window's own max so a quiet week
   * still shows visible variation instead of flat near-zero bars. */
  chartBars(daily: DailySalesPoint[]) {
    const max = Math.max(1, ...daily.map((d) => d.revenue));
    const barWidth = 7;
    const gap = 3;
    return daily.map((d, i) => {
      const height = Math.max(2, (d.revenue / max) * 140);
      return {
        date: d.date, revenue: d.revenue, orders: d.orders,
        x: i * (barWidth + gap), y: 150 - height, barWidth, height
      };
    });
  }
}
