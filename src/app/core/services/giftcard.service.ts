import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { GiftCardBalance, MyGiftCardListItem } from '../models/models';

export interface GiftCardPurchaseResponse {
  giftCardId: string;
  amount: number;
  razorpayOrderId: string;
  razorpayKeyId: string;
}

@Injectable({ providedIn: 'root' })
export class GiftCardService {
  private http = inject(HttpClient);

  purchase(req: { amount: number; recipientEmail: string; recipientName?: string | null; senderName?: string | null; message?: string | null }): Observable<GiftCardPurchaseResponse> {
    return this.http.post<GiftCardPurchaseResponse>(`${environment.apiBaseUrl}/giftcards/purchase`, req);
  }

  verifyPayment(req: { giftCardId: string; razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string }): Observable<{ message: string; code: string }> {
    return this.http.post<{ message: string; code: string }>(`${environment.apiBaseUrl}/giftcards/verify-payment`, req);
  }

  balance(code: string): Observable<GiftCardBalance> {
    return this.http.get<GiftCardBalance>(`${environment.apiBaseUrl}/giftcards/balance/${encodeURIComponent(code)}`);
  }

  mine(): Observable<MyGiftCardListItem[]> {
    return this.http.get<MyGiftCardListItem[]>(`${environment.apiBaseUrl}/giftcards/mine`);
  }
}
