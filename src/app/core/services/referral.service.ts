import { Injectable } from '@angular/core';

const STORAGE_KEY = 'tfa_referral_code';
const ATTRIBUTION_DAYS = 7;

interface StoredReferral {
  code: string;
  expiresAt: number; // epoch ms
}

/**
 * Refer & Earn: captures a `?ref=CODE` query param the moment anyone lands on the site and
 * remembers it in localStorage for 7 days - the same window the backend uses to decide
 * whether an order qualifies for commission. The code is only ever a suggestion to prefill
 * at checkout; the backend is the one that actually validates and pays it out.
 */
@Injectable({ providedIn: 'root' })
export class ReferralService {
  constructor() {
    this.captureFromUrl();
  }

  private captureFromUrl(): void {
    try {
      const params = new URLSearchParams(window.location.search);
      const code = params.get('ref');
      if (code && code.trim()) this.store(code.trim().toUpperCase());
    } catch {
      // window/localStorage unavailable (SSR, locked-down browser) - nothing to capture
    }
  }

  private store(code: string): void {
    try {
      const entry: StoredReferral = { code, expiresAt: Date.now() + ATTRIBUTION_DAYS * 24 * 60 * 60 * 1000 };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entry));
    } catch {
      // ignore - storage may be unavailable
    }
  }

  /** The stored code, if any and not yet expired. Used to prefill the checkout field. */
  getStoredCode(): string | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const entry: StoredReferral = JSON.parse(raw);
      if (!entry.code || !entry.expiresAt || Date.now() > entry.expiresAt) {
        localStorage.removeItem(STORAGE_KEY);
        return null;
      }
      return entry.code;
    } catch {
      return null;
    }
  }
}
