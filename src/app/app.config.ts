import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideToastr } from 'ngx-toastr';

import { routes } from './app.routes';
import { authInterceptor } from './core/interceptors/auth.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    // Without this, Angular's router never touches scroll position at all - a new navigation
    // (e.g. tapping a product card from "You may also like" or the home page) just keeps
    // whatever scroll position the previous page was left at, which is why the product
    // detail page was opening mid-scroll instead of at the top. 'enabled' scrolls to top on
    // every new navigation, while still restoring the previous position on browser back/forward.
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({
      scrollPositionRestoration: 'enabled',
      anchorScrolling: 'enabled'
    })),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideAnimations(),
    // toast-bottom-center (not top-center) - on mobile, a top-center toast sits right over the
    // navbar and blocks the cart icon underneath it for its whole timeout. Bottom-center clears
    // the navbar entirely and nothing fixed lives at the bottom of any page here to collide with.
    // Size/width is trimmed down in styles.scss (ngx-toastr's own default is a fairly wide,
    // desktop-sized banner) - see the "Smaller, less obtrusive toasts" rule there.
    provideToastr({ timeOut: 3000, progressBar: false, positionClass: 'toast-bottom-center' })
  ]
};
