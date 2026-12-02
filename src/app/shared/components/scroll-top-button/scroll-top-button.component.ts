import { Component, HostListener, signal } from '@angular/core';

/**
 * Appears once the page has scrolled down a bit, fixed at the bottom-right - mirroring the
 * back button's position at the top-left, so the two floating controls don't compete for
 * the same corner. Smooth-scrolls back to the top on click.
 */
@Component({
  selector: 'tfa-scroll-top-button',
  standalone: true,
  template: `
    @if (visible()) {
      <button type="button" class="tfa-fab-top" (click)="scrollToTop()" aria-label="Scroll to top">
        <i class="bi bi-arrow-up"></i>
      </button>
    }
  `,
  styles: [`
    .tfa-fab-top {
      position: fixed;
      right: 20px;
      bottom: 24px;
      z-index: 900;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 44px;
      height: 44px;
      border-radius: 50%;
      border: none;
      background: #fff;
      color: #1c1b17;
      font-size: 1.1rem;
      cursor: pointer;
      box-shadow: 0 6px 18px rgba(28, 27, 23, 0.18);
      transition: transform 0.15s ease, box-shadow 0.15s ease;
    }
    .tfa-fab-top:hover {
      transform: translateY(-2px);
      box-shadow: 0 10px 22px rgba(28, 27, 23, 0.22);
    }
    @media (max-width: 575px) {
      .tfa-fab-top { right: 14px; bottom: 16px; width: 40px; height: 40px; font-size: 1rem; }
    }
  `]
})
export class ScrollTopButtonComponent {
  visible = signal(false);

  @HostListener('window:scroll')
  onScroll(): void {
    this.visible.set(window.scrollY > 400);
  }

  scrollToTop(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
