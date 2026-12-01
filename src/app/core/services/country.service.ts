import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, shareReplay } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Country } from '../models/models';

/**
 * Backs the country-code dropdown used wherever a phone number is captured or displayed
 * (signup, login, account page). Only India (+91) is seeded server-side for now - see
 * backend/.../Data/Migrations/002_seed.sql - but the picker itself is
 * built to support a full list the moment more rows are added there, with zero frontend
 * changes needed.
 */
@Injectable({ providedIn: 'root' })
export class CountryService {
  private http = inject(HttpClient);
  private cache$?: Observable<Country[]>;

  list(): Observable<Country[]> {
    if (!this.cache$) {
      this.cache$ = this.http.get<Country[]>(`${environment.apiBaseUrl}/lookup/countries`).pipe(shareReplay(1));
    }
    return this.cache$;
  }
}
