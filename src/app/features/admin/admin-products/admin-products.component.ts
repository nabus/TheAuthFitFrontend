import { Component, OnInit, OnDestroy, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpParams } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { UploadService } from '../../../core/services/upload.service';
import { AdminAuthService } from '../../../core/services/admin-auth.service';

interface AdminProductRow {
  id: string; sku: string; name: string; isActive: boolean;
  basePrice: number; discountPrice?: number; brandName?: string; totalStock: number;
}

interface ImageForm {
  id?: number;
  detailUrl?: string; cardUrl?: string; thumbUrl?: string;
  colorLookupId?: number; uploading?: boolean; error?: string; warning?: string;
  width?: number; height?: number;
}
interface VariantForm { id?: string; sizeLookupId?: number; colorLookupId?: number; variantSku: string; priceOverride?: number; stockQty: number; reorderLevel: number; allowPreorder?: boolean; preorderEta?: string; }
interface PairingRow { productId: string; name: string; sku: string; thumbUrl?: string; isActive: boolean; }

/**
 * Add AND edit products - sizes/colors come from master data (lookup values), not free
 * text. Each uploaded photo is automatically cropped into three purpose-built sizes
 * (card/detail/thumb - see AdminUploadsController) so every product card in the grid
 * looks consistent regardless of the source photo's original shape - the admin panel
 * only ever shows the "thumb" crop as a fast-loading preview here. Each image can
 * optionally be tagged to a color, which is what lets the storefront product page swap
 * photos when a shopper clicks a color swatch.
 */
@Component({
  selector: 'tfa-admin-products',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <div class="d-flex justify-content-between align-items-center mb-4">
    <h1 class="tfa-display fs-3 mb-0">Products</h1>
    @if (isManager()) {
      <button class="btn tfa-btn-accent" (click)="startNew()">
        {{ showForm && !editingId ? 'Close' : '+ Add product' }}
      </button>
    }
  </div>

  @if (showForm) {
    <div class="tfa-card rounded-3 p-4 mb-4" id="tfa-product-form">
      <h2 class="fs-5 mb-3">{{ editingId ? 'Edit product' : 'New product' }}</h2>
      <div class="row g-3">
        <div class="col-md-3"><input class="form-control" placeholder="SKU" [(ngModel)]="form.sku" [disabled]="!!editingId" /></div>
        <div class="col-md-5"><input class="form-control" placeholder="Product name" [(ngModel)]="form.name" (blur)="autoSlug()" /></div>
        <div class="col-md-4"><input class="form-control" placeholder="URL slug" [(ngModel)]="form.slug" /></div>
        <div class="col-md-6">
          <select class="form-select" [(ngModel)]="form.brandId">
            <option [ngValue]="undefined">No brand</option>
            @for (b of brandOptions(); track b.id) { <option [ngValue]="b.id">{{ b.name }}</option> }
          </select>
        </div>
        <div class="col-md-6">
          <label class="form-label small mb-1 d-block">Categories <span class="text-danger">*</span> <span class="text-muted">(select at least one - tag every product with a demographic (Men/Women/Unisex/Accessories) and a type (Gym Wear/Sportswear/Yoga/Gear & Accessories). Tagging "Unisex" automatically also shows it under Men and Women.)</span></label>
          <div class="d-flex flex-wrap gap-3">
            @for (cat of categoryOptions(); track cat.id) {
              <div class="form-check">
                <input class="form-check-input" type="checkbox" [id]="'cat-' + cat.id"
                       [checked]="form.categoryIds.includes(cat.id)" (change)="toggleCategory(cat.id)" />
                <label class="form-check-label" [for]="'cat-' + cat.id">{{ cat.name }}</label>
              </div>
            }
          </div>
        </div>
        <div class="col-12"><textarea class="form-control" rows="3" placeholder="Description" [(ngModel)]="form.description"></textarea></div>
        <div class="col-12">
          <label class="form-label small mb-1">Fabric &amp; care <span class="text-muted">(shown in a highlighted section on the product page, e.g. "95% Cotton, 5% Elastane - Machine wash cold")</span></label>
          <textarea class="form-control" rows="2" placeholder="Fabric composition and care instructions" [(ngModel)]="form.fabricDetails"></textarea>
        </div>
        <div class="col-md-4"><input class="form-control" type="number" placeholder="Base price (₹)" [(ngModel)]="form.basePrice" /></div>
        <div class="col-md-4"><input class="form-control" type="number" placeholder="Discount price (₹, optional)" [(ngModel)]="form.discountPrice" /></div>
        <div class="col-md-4"><input class="form-control" type="number" placeholder="GST %" [(ngModel)]="form.gstPercent" /></div>
        <div class="col-md-4">
          <label class="form-label small mb-1">Weight (kg) <span class="text-muted">(optional - leave blank to use the default shipping-weight estimate)</span></label>
          <input class="form-control" type="number" step="0.01" min="0" placeholder="e.g. 0.3" [(ngModel)]="form.weightKg" />
        </div>
      </div>

      <hr class="tfa-stitch-divider" />
      <h3 class="fs-6">Photos (optionally tag each to a color)</h3>
      <p class="small text-muted mb-2">
        Every photo is automatically cropped into the right shape for each spot it appears
        (product grid, detail page, thumbnails) - upload at least 500x500px, square or
        portrait works best.
      </p>
      <div class="d-flex flex-wrap gap-3 mb-3">
        @for (img of images; track $index) {
          <div class="border rounded-3 p-2" style="width: 160px;">
            @if (img.thumbUrl) {
              <img [src]="img.thumbUrl" style="width:100%; height:120px; object-fit:cover; border-radius:4px;" class="mb-2" />
              @if (img.width && img.height) {
                <p class="small text-muted mb-1">Original: {{ img.width }}&times;{{ img.height }}px</p>
              }
              @if (img.warning) {
                <p class="small text-warning mb-1">{{ img.warning }}</p>
              }
            } @else if (img.uploading) {
              <div class="d-flex align-items-center justify-content-center bg-light rounded-3 mb-2" style="height:120px;">
                <span class="small text-muted">Uploading &amp; cropping...</span>
              </div>
            } @else {
              <label class="d-flex align-items-center justify-content-center bg-light rounded-3 mb-2 w-100"
                     style="height:120px; cursor:pointer; border:1px dashed #ccc;">
                <span class="small text-muted text-center px-2">Click to choose a photo</span>
                <input type="file" accept="image/png,image/jpeg,image/webp" class="d-none"
                       (change)="onFileSelected($event, $index)" />
              </label>
            }
            @if (img.error) { <p class="text-danger small mb-1">{{ img.error }}</p> }
            <select class="form-select form-select-sm mb-2" [(ngModel)]="img.colorLookupId">
              <option [ngValue]="undefined">No color tag</option>
              @for (c of colorOptions(); track c.id) { <option [ngValue]="c.id">{{ c.label }}</option> }
            </select>
            <button class="btn btn-sm btn-outline-danger w-100" (click)="removeImage($index)">Remove</button>
          </div>
        }
      </div>
      <button class="btn btn-sm tfa-btn-outline mb-3" (click)="addImage()">+ Add photo</button>

      <hr class="tfa-stitch-divider" />
      <h3 class="fs-6">Variants (size / color / stock)</h3>
      @for (v of variants; track $index) {
        <div class="row g-2 mb-2 align-items-center">
          <div class="col-md-2"><input class="form-control form-control-sm" placeholder="Variant SKU" [(ngModel)]="v.variantSku" /></div>
          <div class="col-md-2">
            <select class="form-select form-select-sm" [(ngModel)]="v.sizeLookupId">
              <option [ngValue]="undefined">Size</option>
              @for (s of sizeOptions(); track s.id) { <option [ngValue]="s.id">{{ s.label }}</option> }
            </select>
          </div>
          <div class="col-md-2">
            <select class="form-select form-select-sm" [(ngModel)]="v.colorLookupId">
              <option [ngValue]="undefined">Color</option>
              @for (c of colorOptions(); track c.id) { <option [ngValue]="c.id">{{ c.label }}</option> }
            </select>
          </div>
          <div class="col-md-2"><input class="form-control form-control-sm" type="number" placeholder="Stock qty" [(ngModel)]="v.stockQty" /></div>
          <div class="col-md-2"><input class="form-control form-control-sm" type="number" placeholder="Reorder level" [(ngModel)]="v.reorderLevel" /></div>
          <div class="col-md-2"><button class="btn btn-sm text-danger" (click)="removeVariant($index)">Remove</button></div>
          <div class="col-md-3">
            <div class="form-check">
              <input class="form-check-input" type="checkbox" [id]="'preorder-' + $index" [(ngModel)]="v.allowPreorder" />
              <label class="form-check-label small" [for]="'preorder-' + $index">Allow pre-order when out of stock</label>
            </div>
          </div>
          <div class="col-md-3">
            <input class="form-control form-control-sm" placeholder="Pre-order ETA, e.g. Ships in 2-3 weeks" [(ngModel)]="v.preorderEta" />
          </div>
        </div>
      }
      <button class="btn btn-sm tfa-btn-outline mb-3" (click)="addVariant()">+ Add variant</button>

      @if (editingId) {
        <hr class="tfa-stitch-divider" />
        <h3 class="fs-6">Frequently bought together <span class="text-muted small fw-normal">(up to 3, hand-picked)</span></h3>
        <div class="d-flex flex-wrap gap-2 mb-2">
          @for (pr of pairings; track pr.productId) {
            <div class="border rounded-3 p-2 d-flex align-items-center gap-2" style="min-width:220px;">
              @if (pr.thumbUrl) { <img [src]="pr.thumbUrl" style="width:40px; height:40px; object-fit:cover; border-radius:4px;" /> }
              <div class="flex-fill">
                <div class="small fw-semibold">{{ pr.name }}</div>
                <div class="small text-muted">{{ pr.sku }}@if (!pr.isActive) { <span class="text-danger"> &middot; inactive</span> }</div>
              </div>
              <button type="button" class="btn btn-sm text-danger" (click)="removePairing(pr.productId)">&times;</button>
            </div>
          } @empty {
            <p class="text-muted small mb-0">No pairings set yet.</p>
          }
        </div>
        @if (pairings.length < 3) {
          <div class="position-relative mb-2" style="max-width:400px;">
            <input class="form-control form-control-sm" placeholder="Search products to pair..."
                   [ngModel]="pairingSearchTerm()" (ngModelChange)="onPairingSearchChange($event)" />
            @if (pairingSearchResults().length > 0) {
              <div class="border rounded-3 bg-white shadow-sm position-absolute w-100" style="z-index:10; max-height:220px; overflow-y:auto;">
                @for (r of pairingSearchResults(); track r.id) {
                  <div class="p-2 small" style="cursor:pointer;" (click)="addPairing(r)">
                    {{ r.name }} <span class="text-muted">({{ r.sku }})</span>
                  </div>
                }
              </div>
            }
          </div>
        }
        @if (pairingsError()) { <p class="text-danger small">{{ pairingsError() }}</p> }
        <button type="button" class="btn btn-sm tfa-btn-outline mb-3" [disabled]="savingPairings()" (click)="savePairings()">
          {{ savingPairings() ? 'Saving...' : 'Save pairings' }}
        </button>
      }

      @if (saveError()) { <p class="text-danger small">{{ saveError() }}</p> }
      <div class="d-flex gap-2">
        <button class="btn tfa-btn-accent" [disabled]="saving() || hasUploadsInFlight()" (click)="save()">
          {{ saving() ? 'Saving...' : editingId ? 'Save changes' : 'Save product' }}
        </button>
        @if (editingId) {
          <button class="btn tfa-btn-outline" (click)="cancelEdit()">Cancel</button>
        }
      </div>
    </div>
  }

  <div class="rounded-3 p-3 mb-3" style="border:1px solid var(--tp-border-primary); background: #fff;">
    <div class="row g-2 align-items-end">
      <div class="col-md-4">
        <label class="form-label small mb-1">Search</label>
        <input class="form-control form-control-sm" placeholder="Name or SKU"
               [ngModel]="searchTerm()" (ngModelChange)="onSearchChange($event)" />
      </div>
      <div class="col-md-2">
        <label class="form-label small mb-1">Status</label>
        <select class="form-select form-select-sm" [ngModel]="activeFilter()" (ngModelChange)="activeFilter.set($event); goToPage(1)">
          <option [ngValue]="undefined">All</option>
          <option [ngValue]="true">Active</option>
          <option [ngValue]="false">Inactive</option>
        </select>
      </div>
      <div class="col-md-3">
        <label class="form-label small mb-1">Brand</label>
        <select class="form-select form-select-sm" [ngModel]="brandFilter()" (ngModelChange)="brandFilter.set($event); goToPage(1)">
          <option [ngValue]="undefined">All brands</option>
          @for (b of brandOptions(); track b.id) { <option [ngValue]="b.id">{{ b.name }}</option> }
        </select>
      </div>
      <div class="col-md-2">
        <label class="form-label small mb-1">Category</label>
        <select class="form-select form-select-sm" [ngModel]="categoryFilter()" (ngModelChange)="categoryFilter.set($event); goToPage(1)">
          <option [ngValue]="undefined">All categories</option>
          @for (c of categoryOptions(); track c.id) { <option [ngValue]="c.id">{{ c.name }}</option> }
        </select>
      </div>
      <div class="col-md-1">
        <button class="btn btn-sm btn-outline-secondary w-100" (click)="clearFilters()">Clear</button>
      </div>
    </div>
  </div>

  <div class="tfa-card rounded-3 p-3">
    <table class="table mb-0">
      <thead><tr><th>SKU</th><th>Name</th><th>Brand</th><th>Price</th><th>Stock</th><th>Status</th><th></th></tr></thead>
      <tbody>
        @if (loadingProducts()) {
          @for (i of skeletonRows; track i) {
            <tr>
              <td><div class="tfa-skeleton" style="width:70px; height:12px; border-radius:2px;"></div></td>
              <td><div class="tfa-skeleton" style="width:140px; height:12px; border-radius:2px;"></div></td>
              <td><div class="tfa-skeleton" style="width:80px; height:12px; border-radius:2px;"></div></td>
              <td><div class="tfa-skeleton" style="width:55px; height:12px; border-radius:2px;"></div></td>
              <td><div class="tfa-skeleton" style="width:35px; height:12px; border-radius:2px;"></div></td>
              <td><div class="tfa-skeleton" style="width:60px; height:18px; border-radius:10px;"></div></td>
              <td><div class="tfa-skeleton" style="width:45px; height:22px; border-radius:2px;"></div></td>
            </tr>
          }
        } @else {
          @for (p of products(); track p.id) {
            <tr>
              <td>{{ p.sku }}</td>
              <td>{{ p.name }}</td>
              <td>{{ p.brandName || '-' }}</td>
              <td>&#8377;{{ p.discountPrice || p.basePrice }}</td>
              <td>{{ p.totalStock }}</td>
              <td><span class="badge" [class.bg-success]="p.isActive" [class.bg-secondary]="!p.isActive">
                {{ p.isActive ? 'Active' : 'Inactive' }}
              </span></td>
              <td>
                @if (isManager()) {
                  <button class="btn btn-sm tfa-btn-outline" (click)="editProduct(p.id)">Edit</button>
                } @else {
                  <span class="text-muted small">View only</span>
                }
              </td>
            </tr>
          } @empty {
            <tr><td colspan="7" class="text-muted">{{ searchTerm() || activeFilter() !== undefined || brandFilter() || categoryFilter() ? 'No products match these filters.' : 'No products yet. Add your first product above.' }}</td></tr>
          }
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
export class AdminProductsComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private uploadService = inject(UploadService);
  private adminAuth = inject(AdminAuthService);
  private route = inject(ActivatedRoute);
  isManager = this.adminAuth.isManager;

  products = signal<AdminProductRow[]>([]);
  loadingProducts = signal(true);
  readonly skeletonRows = Array.from({ length: 8 }, (_, i) => i);
  sizeOptions = signal<{ id: number; label: string }[]>([]);
  colorOptions = signal<{ id: number; label: string; swatchHex?: string }[]>([]);
  brandOptions = signal<{ id: number; name: string }[]>([]);
  categoryOptions = signal<{ id: number; name: string }[]>([]);

  activeFilter = signal<boolean | undefined>(undefined);
  brandFilter = signal<number | undefined>(undefined);
  categoryFilter = signal<number | undefined>(undefined);
  searchTerm = signal('');
  private searchDebounce: ReturnType<typeof setTimeout> | undefined;

  readonly pageSize = 50;
  page = signal(1);
  totalCount = signal(0);
  totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize)));
  rangeStart = computed(() => this.totalCount() === 0 ? 0 : (this.page() - 1) * this.pageSize + 1);
  rangeEnd = computed(() => Math.min(this.page() * this.pageSize, this.totalCount()));

  showForm = false;
  editingId: string | null = null;
  saving = signal(false);
  saveError = signal('');
  images: ImageForm[] = [];
  variants: VariantForm[] = [];

  pairings: PairingRow[] = [];
  pairingSearchTerm = signal('');
  pairingSearchResults = signal<{ id: string; name: string; sku: string }[]>([]);
  savingPairings = signal(false);
  pairingsError = signal('');
  private pairingSearchDebounce: ReturnType<typeof setTimeout> | undefined;

  form = {
    sku: '', name: '', slug: '', description: '', fabricDetails: '', weightKg: null as number | null,
    brandId: undefined as number | undefined, categoryIds: [] as number[],
    basePrice: 0, discountPrice: undefined as number | undefined, gstPercent: 5
  };

  ngOnInit(): void {
    this.loadProducts();
    this.http.get<any[]>(`${environment.apiBaseUrl}/admin/lookup/types/SIZE/values`).subscribe((r) => this.sizeOptions.set(r));
    this.http.get<any[]>(`${environment.apiBaseUrl}/admin/lookup/types/COLOR/values`).subscribe((r) =>
      this.colorOptions.set(r.map((c) => ({ id: c.id, label: c.label, swatchHex: c.swatchHex }))));
    this.http.get<any[]>(`${environment.apiBaseUrl}/admin/lookup/brands`).subscribe((r) => this.brandOptions.set(r));
    this.http.get<any[]>(`${environment.apiBaseUrl}/admin/lookup/categories`).subscribe((r) => this.categoryOptions.set(r));

    // Deep link from elsewhere in admin (the Purchase History page's "View product" links on
    // an order's line items) - opens straight into that one product's edit form.
    const editId = this.route.snapshot.queryParamMap.get('edit');
    if (editId) {
      this.editProduct(editId);
      setTimeout(() => document.getElementById('tfa-product-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
    }
  }

  ngOnDestroy(): void { clearTimeout(this.searchDebounce); clearTimeout(this.pairingSearchDebounce); }

  onSearchChange(value: string): void {
    this.searchTerm.set(value);
    clearTimeout(this.searchDebounce);
    this.searchDebounce = setTimeout(() => this.goToPage(1), 350);
  }

  clearFilters(): void {
    this.activeFilter.set(undefined);
    this.brandFilter.set(undefined);
    this.categoryFilter.set(undefined);
    this.searchTerm.set('');
    this.goToPage(1);
  }

  goToPage(p: number): void {
    this.page.set(Math.max(1, p));
    this.loadProducts();
  }

  loadProducts(): void {
    let params = new HttpParams().set('page', this.page()).set('pageSize', this.pageSize);
    if (this.activeFilter() !== undefined) params = params.set('isActive', this.activeFilter()!);
    if (this.brandFilter()) params = params.set('brandId', this.brandFilter()!);
    if (this.categoryFilter()) params = params.set('categoryId', this.categoryFilter()!);
    if (this.searchTerm().trim()) params = params.set('search', this.searchTerm().trim());

    this.loadingProducts.set(true);
    this.http.get<{ items: AdminProductRow[]; totalCount: number }>(`${environment.apiBaseUrl}/admin/products`, { params }).subscribe({
      next: (r) => { this.products.set(r.items); this.totalCount.set(r.totalCount); this.loadingProducts.set(false); },
      error: () => this.loadingProducts.set(false)
    });
  }

  startNew(): void {
    if (this.showForm && !this.editingId) { this.showForm = false; return; }
    this.resetForm();
    this.showForm = true;
  }

  editProduct(id: string): void {
    this.http.get<any>(`${environment.apiBaseUrl}/admin/products/${id}`).subscribe((p) => {
      this.editingId = id;
      this.form = {
        sku: p.sku, name: p.name, slug: p.slug, description: p.description ?? '', fabricDetails: p.fabricDetails ?? '', weightKg: p.weightKg ?? null,
        brandId: p.brandId ?? undefined, categoryIds: p.categoryIds ?? [],
        basePrice: p.basePrice, discountPrice: p.discountPrice ?? undefined, gstPercent: p.gstPercent
      };
      this.images = p.images.map((i: any) => ({
        id: i.id, detailUrl: i.detailUrl, cardUrl: i.cardUrl, thumbUrl: i.thumbUrl,
        colorLookupId: i.colorLookupId ?? undefined
      }));
      this.variants = p.variants.map((v: any) => ({
        id: v.id, sizeLookupId: v.sizeLookupId ?? undefined, colorLookupId: v.colorLookupId ?? undefined,
        variantSku: v.variantSku, priceOverride: v.priceOverride ?? undefined,
        stockQty: v.stockQty, reorderLevel: v.reorderLevel,
        allowPreorder: v.allowPreorder ?? false, preorderEta: v.preorderEta ?? undefined
      }));
      this.showForm = true;
      this.saveError.set('');
      this.pairings = [];
      this.pairingSearchTerm.set('');
      this.pairingSearchResults.set([]);
      this.pairingsError.set('');
      this.http.get<PairingRow[]>(`${environment.apiBaseUrl}/admin/products/${id}/pairings`).subscribe((r) => { this.pairings = r; });
    });
  }

  cancelEdit(): void {
    this.resetForm();
    this.showForm = false;
  }

  private resetForm(): void {
    this.editingId = null;
    this.form = {
      sku: '', name: '', slug: '', description: '', fabricDetails: '', weightKg: null as number | null,
      brandId: undefined, categoryIds: [],
      basePrice: 0, discountPrice: undefined, gstPercent: 5
    };
    this.images = [];
    this.variants = [];
    this.pairings = [];
    this.pairingSearchTerm.set('');
    this.pairingSearchResults.set([]);
    this.pairingsError.set('');
  }

  toggleCategory(categoryId: number): void {
    const idx = this.form.categoryIds.indexOf(categoryId);
    if (idx >= 0) this.form.categoryIds.splice(idx, 1);
    else this.form.categoryIds.push(categoryId);
  }

  autoSlug(): void {
    if (!this.form.slug && this.form.name) {
      this.form.slug = this.form.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    }
  }

  addImage(): void { this.images.push({}); }
  removeImage(index: number): void { this.images.splice(index, 1); }
  addVariant(): void { this.variants.push({ variantSku: '', stockQty: 0, reorderLevel: 5, allowPreorder: false }); }
  removeVariant(index: number): void { this.variants.splice(index, 1); }

  hasUploadsInFlight(): boolean {
    return this.images.some((i) => i.uploading);
  }

  onFileSelected(event: Event, index: number): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const img = this.images[index];
    img.uploading = true;
    img.error = undefined;
    img.warning = undefined;

    this.uploadService.uploadProductImage(file).subscribe({
      next: (res) => {
        img.uploading = false;
        img.cardUrl = res.cardUrl;
        img.detailUrl = res.detailUrl;
        img.thumbUrl = res.thumbUrl;
        img.width = res.width;
        img.height = res.height;
        img.warning = res.warning;
      },
      error: (err) => {
        img.uploading = false;
        img.error = err?.error?.message || 'Upload failed - try a smaller image or a different file.';
        input.value = ''; // allow re-selecting the same file after a rejection
      }
    });
  }

  save(): void {
    if (!this.form.sku || !this.form.name || !this.form.slug) {
      this.saveError.set('SKU, name, and slug are required.');
      return;
    }
    if (this.form.categoryIds.length === 0) {
      this.saveError.set('Select at least one category (a demographic and a type).');
      return;
    }
    this.saving.set(true);
    this.saveError.set('');

    const payload = {
      ...this.form,
      images: this.images
        .filter((i) => i.detailUrl && i.cardUrl && i.thumbUrl)
        .map((i) => ({ detailUrl: i.detailUrl, cardUrl: i.cardUrl, thumbUrl: i.thumbUrl, colorLookupId: i.colorLookupId ?? null })),
      variants: this.variants.map((v) => ({
        id: v.id ?? null, sizeLookupId: v.sizeLookupId ?? null, colorLookupId: v.colorLookupId ?? null,
        variantSku: v.variantSku, priceOverride: v.priceOverride ?? null,
        stockQty: v.stockQty, reorderLevel: v.reorderLevel,
        allowPreorder: v.allowPreorder ?? false, preorderEta: v.preorderEta ?? null
      }))
    };

    const request = this.editingId
      ? this.http.put(`${environment.apiBaseUrl}/admin/products/${this.editingId}`, payload)
      : this.http.post(`${environment.apiBaseUrl}/admin/products`, payload);

    request.subscribe({
      next: () => { this.saving.set(false); this.showForm = false; this.resetForm(); this.loadProducts(); },
      error: (err) => {
        this.saving.set(false);
        this.saveError.set(err?.error?.message || 'Could not save product. Check required fields.');
      }
    });
  }

  onPairingSearchChange(value: string): void {
    this.pairingSearchTerm.set(value);
    clearTimeout(this.pairingSearchDebounce);
    if (!value.trim()) { this.pairingSearchResults.set([]); return; }
    this.pairingSearchDebounce = setTimeout(() => {
      const params = new HttpParams().set('search', value.trim()).set('page', 1).set('pageSize', 8);
      this.http.get<{ items: AdminProductRow[] }>(`${environment.apiBaseUrl}/admin/products`, { params }).subscribe((r) => {
        const alreadyPaired = new Set(this.pairings.map((p) => p.productId));
        this.pairingSearchResults.set(
          r.items.filter((p) => p.id !== this.editingId && !alreadyPaired.has(p.id))
            .map((p) => ({ id: p.id, name: p.name, sku: p.sku }))
        );
      });
    }, 300);
  }

  addPairing(result: { id: string; name: string; sku: string }): void {
    if (this.pairings.length >= 3 || this.pairings.some((p) => p.productId === result.id)) return;
    this.pairings.push({ productId: result.id, name: result.name, sku: result.sku, isActive: true });
    this.pairingSearchTerm.set('');
    this.pairingSearchResults.set([]);
  }

  removePairing(productId: string): void {
    this.pairings = this.pairings.filter((p) => p.productId !== productId);
  }

  savePairings(): void {
    if (!this.editingId) return;
    this.savingPairings.set(true);
    this.pairingsError.set('');
    this.http.put(`${environment.apiBaseUrl}/admin/products/${this.editingId}/pairings`, {
      pairedProductIds: this.pairings.map((p) => p.productId)
    }).subscribe({
      next: () => this.savingPairings.set(false),
      error: (err) => {
        this.savingPairings.set(false);
        this.pairingsError.set(err?.error?.message ?? 'Could not save pairings. Please try again.');
      }
    });
  }
}
