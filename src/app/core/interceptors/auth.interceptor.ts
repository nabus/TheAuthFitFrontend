import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { AdminAuthService } from '../services/admin-auth.service';

/**
 * Attaches the admin token for /api/admin/** calls, the customer token for everything else.
 *
 * Also clears the session on a 401: AuthService/AdminAuthService seed their signed-in state
 * from localStorage at startup and never re-validate it, so an expired or revoked token
 * previously just kept failing every request silently while the navbar still showed the
 * profile icon and the account page still showed the stored name/phone - a logged-in-looking
 * UI sitting on top of a session the server had already rejected. Reacting to the first 401
 * here, in one place, means every page gets this fixed automatically rather than each
 * feature needing its own "did this come back unauthorized?" check.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const adminAuth = inject(AdminAuthService);
  const router = inject(Router);
  const isAdminCall = req.url.includes('/api/admin/');
  const token = isAdminCall ? adminAuth.getToken() : auth.getToken();
  const authedReq = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(authedReq).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401 && token) {
        if (isAdminCall) {
          adminAuth.logout();
          router.navigate(['/secure-admin/login']);
        } else {
          auth.logout();
          router.navigate(['/login']);
        }
      }
      return throwError(() => err);
    })
  );
};
