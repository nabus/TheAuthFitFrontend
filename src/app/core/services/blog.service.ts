import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { BlogPostDetail, BlogPostListItem, PagedResult } from '../models/models';

@Injectable({ providedIn: 'root' })
export class BlogService {
  private http = inject(HttpClient);

  list(category?: 'BLOG' | 'LOOKBOOK', page = 1, pageSize = 12): Observable<PagedResult<BlogPostListItem>> {
    const params: Record<string, string> = { page: String(page), pageSize: String(pageSize) };
    if (category) params['category'] = category;
    return this.http.get<PagedResult<BlogPostListItem>>(`${environment.apiBaseUrl}/blog`, { params });
  }

  bySlug(slug: string): Observable<BlogPostDetail> {
    return this.http.get<BlogPostDetail>(`${environment.apiBaseUrl}/blog/${slug}`);
  }
}
