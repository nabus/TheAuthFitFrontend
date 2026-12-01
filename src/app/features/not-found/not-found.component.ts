import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'tfa-not-found',
  standalone: true,
  imports: [RouterLink],
  template: `
  <div class="container py-5 text-center">
    <h1 class="display-3 mb-3" style="font-family: var(--tp-ff-heading);">404</h1>
    <p class="text-muted mb-4">We couldn't find the page you're looking for.</p>
    <a routerLink="/" class="tp-btn tp-btn-2">Back to home</a>
  </div>
  `
})
export class NotFoundComponent {}
