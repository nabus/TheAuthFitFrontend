import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ProductDetail, ProductListItem, ProductFilterOptions, SearchSuggestions, Category } from '../models/models';

@Injectable({ providedIn: 'root' })
export class ProductService {
  constructor(private http: HttpClient) {}

  list(params: {
    category?: string; type?: string; search?: string; page?: number;
    minPrice?: number; maxPrice?: number; colorIds?: number[]; sizeIds?: number[];
    brandIds?: number[]; minRating?: number;
  } = {}): Observable<ProductListItem[]> {
    const { colorIds, sizeIds, brandIds, ...rest } = params;
    const flat: Record<string, string | number> = { ...rest };
    if (colorIds && colorIds.length) flat['colors'] = colorIds.join(',');
    if (sizeIds && sizeIds.length) flat['sizes'] = sizeIds.join(',');
    if (brandIds && brandIds.length) flat['brands'] = brandIds.join(',');

    let query = '';
    const parts = Object.entries(flat).filter(([, v]) => v !== undefined && v !== '');
    if (parts.length) query = '?' + parts.map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&');
    return this.http.get<ProductListItem[]>(`${environment.apiBaseUrl}/products${query}`);
  }

  /** Price-range bounds + the colors actually available, scoped to the current category/type/search. */
  filterOptions(params: { category?: string; type?: string; search?: string } = {}): Observable<ProductFilterOptions> {
    let query = '';
    const parts = Object.entries(params).filter(([, v]) => v !== undefined && v !== '');
    if (parts.length) query = '?' + parts.map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&');
    return this.http.get<ProductFilterOptions>(`${environment.apiBaseUrl}/products/filter-options${query}`);
  }

  /** Header search typeahead: category/brand matches with counts + a few preview products. */
  searchSuggestions(q: string): Observable<SearchSuggestions> {
    return this.http.get<SearchSuggestions>(`${environment.apiBaseUrl}/products/search-suggestions?q=${encodeURIComponent(q)}`);
  }

  getBySlug(slug: string): Observable<ProductDetail> {
    return this.http.get<ProductDetail>(`${environment.apiBaseUrl}/products/${slug}`);
  }

  categories(): Observable<Category[]> {
    return this.http.get<Category[]>(`${environment.apiBaseUrl}/lookup/categories`);
  }
}
