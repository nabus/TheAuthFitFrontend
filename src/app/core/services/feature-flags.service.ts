import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AdminFeatureFlagListItem, AdminFeatureFlagStats, FeatureFlagEvaluation } from '../models/models';

/** Storefront-facing evaluate/convert calls, plus the admin CRUD/stats endpoints. The anonymous
 * id is generated once per browser and kept in localStorage (same "client generates it, server
 * never invents one" convention as Cart's sessionId) so a guest's bucket assignment survives a
 * page refresh instead of re-rolling on every evaluate() call. */
@Injectable({ providedIn: 'root' })
export class FeatureFlagsService {
  private http = inject(HttpClient);
  private static readonly ANON_ID_KEY = 'tfa_ff_anon_id';

  private getAnonymousId(): string {
    try {
      let id = localStorage.getItem(FeatureFlagsService.ANON_ID_KEY);
      if (!id) {
        id = crypto.randomUUID();
        localStorage.setItem(FeatureFlagsService.ANON_ID_KEY, id);
      }
      return id;
    } catch {
      // localStorage can throw (private browsing, storage disabled) - fall back to a
      // per-call id rather than failing the evaluate() call outright.
      return crypto.randomUUID();
    }
  }

  evaluate(key: string): Observable<FeatureFlagEvaluation> {
    const params = { anonymousId: this.getAnonymousId() };
    return this.http.get<FeatureFlagEvaluation>(`${environment.apiBaseUrl}/feature-flags/evaluate/${key}`, { params });
  }

  convert(key: string): Observable<void> {
    return this.http.post<void>(`${environment.apiBaseUrl}/feature-flags/convert`, { key, anonymousId: this.getAnonymousId() });
  }

  // --- Admin ---

  adminList(): Observable<AdminFeatureFlagListItem[]> {
    return this.http.get<AdminFeatureFlagListItem[]>(`${environment.apiBaseUrl}/admin/feature-flags`);
  }

  adminDetail(id: string): Observable<AdminFeatureFlagListItem> {
    return this.http.get<AdminFeatureFlagListItem>(`${environment.apiBaseUrl}/admin/feature-flags/${id}`);
  }

  adminCreate(req: { key: string; description?: string; enabled: boolean; variants: string; weights: string }): Observable<AdminFeatureFlagListItem> {
    return this.http.post<AdminFeatureFlagListItem>(`${environment.apiBaseUrl}/admin/feature-flags`, req);
  }

  adminUpdate(id: string, req: { key: string; description?: string; enabled: boolean; variants: string; weights: string }): Observable<AdminFeatureFlagListItem> {
    return this.http.put<AdminFeatureFlagListItem>(`${environment.apiBaseUrl}/admin/feature-flags/${id}`, req);
  }

  adminDelete(id: string): Observable<void> {
    return this.http.delete<void>(`${environment.apiBaseUrl}/admin/feature-flags/${id}`);
  }

  adminStats(id: string): Observable<AdminFeatureFlagStats> {
    return this.http.get<AdminFeatureFlagStats>(`${environment.apiBaseUrl}/admin/feature-flags/${id}/stats`);
  }
}
