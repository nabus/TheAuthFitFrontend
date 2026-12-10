import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ExchangeVariantOption, ReturnableOrderItem, ReturnReason, ReturnRequestSummary } from '../models/models';

@Injectable({ providedIn: 'root' })
export class ReturnsService {
  private http = inject(HttpClient);

  returnableItems(): Observable<ReturnableOrderItem[]> {
    return this.http.get<ReturnableOrderItem[]>(`${environment.apiBaseUrl}/returns/returnable-items`);
  }

  exchangeOptions(orderItemId: string): Observable<ExchangeVariantOption[]> {
    return this.http.get<ExchangeVariantOption[]>(`${environment.apiBaseUrl}/returns/exchange-options/${orderItemId}`);
  }

  create(orderId: string, orderItemId: string, reason: ReturnReason, description?: string,
         type: 'RETURN' | 'EXCHANGE' = 'RETURN', exchangeToVariantId?: string): Observable<{ id: string; message: string }> {
    return this.http.post<{ id: string; message: string }>(`${environment.apiBaseUrl}/returns`, {
      orderId, orderItemId, reason, description, type, exchangeToVariantId
    });
  }

  myReturns(): Observable<ReturnRequestSummary[]> {
    return this.http.get<ReturnRequestSummary[]>(`${environment.apiBaseUrl}/returns/my`);
  }
}
