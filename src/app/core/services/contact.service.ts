import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface ContactSubmission {
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
  /** Honeypot - always left blank/hidden by the real form; a filled value tells the backend
   * a bot filled every field blindly, and it silently no-ops instead of emailing support. */
  website?: string;
}

/**
 * Talks to the public "Contact us" endpoint (POST /api/contact). No auth - open to guests and
 * signed-in shoppers alike, same as the chat widget. The backend emails every valid submission
 * straight to support@theauthfit.com - nothing is stored, so there's nothing to read back here.
 */
@Injectable({ providedIn: 'root' })
export class ContactService {
  constructor(private http: HttpClient) {}

  submit(payload: ContactSubmission): Observable<void> {
    return this.http.post<void>(`${environment.apiBaseUrl}/contact`, payload);
  }
}
