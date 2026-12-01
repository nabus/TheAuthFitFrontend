import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';

/** Manage master/lookup data: sizes, colors (with a swatch color picker), brands, categories. */
@Component({
  selector: 'tfa-admin-lookup',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <h1 class="tfa-display fs-3 mb-4">Master data</h1>

  <div class="row g-4">
    <div class="col-md-6">
      <div class="tfa-card rounded-3 p-4">
        <h2 class="fs-5 mb-3">Sizes</h2>
        <div class="input-group mb-3">
          <input class="form-control" placeholder="Code (e.g. XL)" [(ngModel)]="newSize.code" />
          <input class="form-control" placeholder="Label (e.g. Extra Large)" [(ngModel)]="newSize.label" />
          <button class="btn tfa-btn-outline" (click)="addSize()">Add</button>
        </div>
        <ul class="list-group">
          @for (s of sizes(); track s.id) {
            <li class="list-group-item d-flex justify-content-between">{{ s.label }} <span class="text-muted">{{ s.code }}</span></li>
          }
        </ul>
      </div>
    </div>

    <div class="col-md-6">
      <div class="tfa-card rounded-3 p-4">
        <h2 class="fs-5 mb-3">Colors</h2>
        <div class="row g-2 mb-3">
          <div class="col-3"><input class="form-control" placeholder="Code" [(ngModel)]="newColor.code" /></div>
          <div class="col-4"><input class="form-control" placeholder="Label (e.g. Navy)" [(ngModel)]="newColor.label" /></div>
          <div class="col-2"><input class="form-control form-control-color" type="color" [(ngModel)]="newColor.swatchHex" /></div>
          <div class="col-3"><button class="btn tfa-btn-outline w-100" (click)="addColor()">Add</button></div>
        </div>
        <ul class="list-group">
          @for (c of colors(); track c.id) {
            <li class="list-group-item d-flex justify-content-between align-items-center">
              <span>
                <span class="d-inline-block rounded-circle me-2" style="width:16px;height:16px;vertical-align:middle;"
                      [style.backgroundColor]="c.swatchHex || '#ccc'"></span>
                {{ c.label }}
              </span>
              <span class="text-muted">{{ c.code }}</span>
            </li>
          }
        </ul>
      </div>
    </div>

    <div class="col-md-6">
      <div class="tfa-card rounded-3 p-4">
        <h2 class="fs-5 mb-3">Brands</h2>
        <div class="input-group mb-3">
          <input class="form-control" placeholder="Brand name" [(ngModel)]="newBrandName" />
          <button class="btn tfa-btn-outline" (click)="addBrand()">Add</button>
        </div>
        <ul class="list-group">
          @for (b of brands(); track b.id) { <li class="list-group-item">{{ b.name }}</li> }
        </ul>
      </div>
    </div>

    <div class="col-md-6">
      <div class="tfa-card rounded-3 p-4">
        <h2 class="fs-5 mb-3">Categories</h2>
        <div class="input-group mb-3">
          <input class="form-control" placeholder="Name (e.g. Men, Women, Kids)" [(ngModel)]="newCategory.name" />
          <input class="form-control" placeholder="Slug (e.g. men)" [(ngModel)]="newCategory.slug" />
          <button class="btn tfa-btn-outline" (click)="addCategory()">Add</button>
        </div>
        <ul class="list-group">
          @for (c of categories(); track c.id) { <li class="list-group-item">{{ c.name }}</li> }
        </ul>
      </div>
    </div>
  </div>
  `
})
export class AdminLookupComponent implements OnInit {
  private http = inject(HttpClient);

  sizes = signal<any[]>([]);
  colors = signal<any[]>([]);
  brands = signal<any[]>([]);
  categories = signal<any[]>([]);

  newSize = { code: '', label: '' };
  newColor = { code: '', label: '', swatchHex: '#000000' };
  newBrandName = '';
  newCategory = { name: '', slug: '', parentCategoryId: null, isActive: true };

  ngOnInit(): void { this.loadAll(); }

  loadAll(): void {
    this.http.get<any[]>(`${environment.apiBaseUrl}/admin/lookup/types/SIZE/values`).subscribe((r) => this.sizes.set(r));
    this.http.get<any[]>(`${environment.apiBaseUrl}/admin/lookup/types/COLOR/values`).subscribe((r) => this.colors.set(r));
    this.http.get<any[]>(`${environment.apiBaseUrl}/admin/lookup/brands`).subscribe((r) => this.brands.set(r));
    this.http.get<any[]>(`${environment.apiBaseUrl}/admin/lookup/categories`).subscribe((r) => this.categories.set(r));
  }

  addSize(): void {
    if (!this.newSize.code || !this.newSize.label) return;
    this.http.post(`${environment.apiBaseUrl}/admin/lookup/values`, {
      typeCode: 'SIZE', code: this.newSize.code, label: this.newSize.label, sortOrder: 0
    }).subscribe(() => { this.newSize = { code: '', label: '' }; this.loadAll(); });
  }

  addColor(): void {
    if (!this.newColor.code || !this.newColor.label) return;
    this.http.post(`${environment.apiBaseUrl}/admin/lookup/values`, {
      typeCode: 'COLOR', code: this.newColor.code, label: this.newColor.label,
      sortOrder: 0, swatchHex: this.newColor.swatchHex
    }).subscribe(() => { this.newColor = { code: '', label: '', swatchHex: '#000000' }; this.loadAll(); });
  }

  addBrand(): void {
    if (!this.newBrandName) return;
    this.http.post(`${environment.apiBaseUrl}/admin/lookup/brands`, JSON.stringify(this.newBrandName), {
      headers: { 'Content-Type': 'application/json' }
    }).subscribe(() => { this.newBrandName = ''; this.loadAll(); });
  }

  addCategory(): void {
    if (!this.newCategory.name || !this.newCategory.slug) return;
    this.http.post(`${environment.apiBaseUrl}/admin/lookup/categories`, this.newCategory)
      .subscribe(() => { this.newCategory = { name: '', slug: '', parentCategoryId: null, isActive: true }; this.loadAll(); });
  }
}
