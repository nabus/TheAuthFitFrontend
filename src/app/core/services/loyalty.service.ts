import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LoyaltyBalance, LoyaltyTransaction } from '../models/models';

@Injectable({ providedIn: 'root' })
export class LoyaltyService {
  private http = inject(HttpClient);

  balance(): Observable<LoyaltyBalance> {
    return this.http.get<LoyaltyBalance>(`${environment.apiBaseUrl}/loyalty/balance`);
  }

  history(): Observable<LoyaltyTransaction[]> {
    return this.http.get<LoyaltyTransaction[]>(`${environment.apiBaseUrl}/loyalty/history`);
  }
}
