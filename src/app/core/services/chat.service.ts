import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface ChatTurn { role: 'user' | 'assistant'; content: string; }
interface ChatResponse { reply: string; }

/**
 * Talks to the storefront's AI support chat endpoint (POST /api/chat). No auth handling here -
 * the shared authInterceptor already attaches the customer Bearer token automatically to every
 * non-admin request when one is signed in, so a logged-in shopper's chat calls get it for free
 * and a guest's calls simply go out without one (the backend treats both as valid, just with a
 * narrower tool set for guests - see ChatController/ClaudeChatService).
 */
@Injectable({ providedIn: 'root' })
export class ChatService {
  constructor(private http: HttpClient) {}

  send(history: ChatTurn[]): Observable<ChatResponse> {
    return this.http.post<ChatResponse>(`${environment.apiBaseUrl}/chat`, { messages: history });
  }
}
