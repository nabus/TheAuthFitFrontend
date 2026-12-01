import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ProductDetail, ProductListItem, Category } from '../models/models';

@Injectable({ providedIn: 'root' })
export class ProductService {
  constructor(private http: HttpClient) {}

  list(params: { category?: string; search?: string; page?: number } = {}): Observable<ProductListItem[]> {
    let query = '';
    const parts = Object.entries(params).filter(([, v]) => v !== undefined && v !== '');
    if (parts.length) query = '?' + parts.map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&');
    return this.http.get<ProductListItem[]>(`${environment.apiBaseUrl}/products${query}`);
  }

  getBySlug(slug: string): Observable<ProductDetail> {
    return this.http.get<ProductDetail>(`${environment.apiBaseUrl}/products/${slug}`);
  }

  categories(): Observable<Category[]> {
    return this.http.get<Category[]>(`${environment.apiBaseUrl}/lookup/categories`);
  }
}
