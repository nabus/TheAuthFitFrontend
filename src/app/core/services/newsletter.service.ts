import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class NewsletterService {
  private http = inject(HttpClient);

  subscribe(email: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${environment.apiBaseUrl}/newsletter/subscribe`, { email });
  }

  unsubscribe(token: string): Observable<{ message: string; email: string }> {
    return this.http.post<{ message: string; email: string }>(`${environment.apiBaseUrl}/newsletter/unsubscribe/${token}`, {});
  }
}
