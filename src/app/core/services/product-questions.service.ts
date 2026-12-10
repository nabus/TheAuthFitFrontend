import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ProductQuestion } from '../models/models';

/** Product Q&A (ProductQuestionsController): any logged-in shopper can ask, answering is
 * admin-only - see AdminProductQuestionsController / admin-questions.component for that side. */
@Injectable({ providedIn: 'root' })
export class ProductQuestionsService {
  constructor(private http: HttpClient) {}

  list(slug: string): Observable<ProductQuestion[]> {
    return this.http.get<ProductQuestion[]>(`${environment.apiBaseUrl}/products/${slug}/questions`);
  }

  ask(slug: string, questionText: string): Observable<ProductQuestion> {
    return this.http.post<ProductQuestion>(`${environment.apiBaseUrl}/products/${slug}/questions`, { questionText });
  }
}
