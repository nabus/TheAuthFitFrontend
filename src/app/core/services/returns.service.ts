import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ReturnableOrderItem, ReturnReason, ReturnRequestSummary } from '../models/models';

@Injectable({ providedIn: 'root' })
export class ReturnsService {
  private http = inject(HttpClient);

  returnableItems(): Observable<ReturnableOrderItem[]> {
    return this.http.get<ReturnableOrderItem[]>(`${environment.apiBaseUrl}/returns/returnable-items`);
  }

  create(orderId: string, orderItemId: string, reason: ReturnReason, description?: string): Observable<{ id: string; message: string }> {
    return this.http.post<{ id: string; message: string }>(`${environment.apiBaseUrl}/returns`, {
      orderId, orderItemId, reason, description
    });
  }

  myReturns(): Observable<ReturnRequestSummary[]> {
    return this.http.get<ReturnRequestSummary[]>(`${environment.apiBaseUrl}/returns/my`);
  }
}
