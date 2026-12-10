import { DOCUMENT } from '@angular/common';
import { Inject, Injectable } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

export interface SeoData {
  title: string;
  description: string;
  /** Path only, e.g. "/product/some-slug" - the service prefixes the site origin. */
  path: string;
  image?: string;
  /** schema.org JSON-LD object(s) to embed for this page - Product, Article, BreadcrumbList, etc. */
  jsonLd?: object | object[];
}

const SITE_URL = 'https://theauthfit.com';
const DEFAULT_IMAGE = `${SITE_URL}/assets/brand/logo-black.png`;

/**
 * Sets the document title, meta description, canonical link, and Open Graph/Twitter tags for
 * the current route, and injects/replaces a page's JSON-LD structured data script.
 *
 * This matters for two audiences even though bot/crawler traffic is already served a fully
 * prerendered page by nginx + BotController/ShareController (see deployment-guide.md): real
 * visitors who view-source or check the tab title, and Google/Bing's own JS-rendering pass,
 * which reads whatever the live DOM looks like after Angular finishes rendering - keeping this
 * in sync with the prerendered bot version is what keeps "dynamic rendering" honest rather than
 * accidentally drifting into cloaking (content shown to bots should match what a real visitor
 * eventually sees).
 *
 * Every route's static title is already set via the `title` property in app.routes.ts for pages
 * with a fixed title - this service is for routes with PER-ITEM data (one product, one blog
 * post) that a static route title can't express.
 */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private jsonLdEl: HTMLScriptElement[] = [];

  constructor(
    private titleService: Title,
    private meta: Meta,
    @Inject(DOCUMENT) private doc: Document
  ) {}

  set(data: SeoData): void {
    const url = `${SITE_URL}${data.path}`;
    const image = data.image ?? DEFAULT_IMAGE;

    this.titleService.setTitle(data.title);
    this.setTag('name', 'description', data.description);
    this.setTag('property', 'og:type', 'website');
    this.setTag('property', 'og:site_name', 'The Auth Fit');
    this.setTag('property', 'og:title', data.title);
    this.setTag('property', 'og:description', data.description);
    this.setTag('property', 'og:image', image);
    this.setTag('property', 'og:url', url);
    this.setTag('name', 'twitter:card', 'summary_large_image');
    this.setTag('name', 'twitter:title', data.title);
    this.setTag('name', 'twitter:description', data.description);
    this.setTag('name', 'twitter:image', image);

    this.setCanonical(url);
    this.setJsonLd(data.jsonLd);
  }

  /** Called on component destroy so a left-behind canonical/JSON-LD from a product/blog page
   * doesn't linger once the shopper navigates to a page that doesn't set its own (the default
   * tags baked into index.html are the right fallback, not whatever the last detail page set). */
  clear(): void {
    this.removeCanonical();
    this.clearJsonLd();
  }

  private setTag(attr: 'name' | 'property', key: string, content: string): void {
    const selector = `${attr}='${key}'`;
    if (this.meta.getTag(selector)) this.meta.updateTag({ [attr]: key, content });
    else this.meta.addTag({ [attr]: key, content });
  }

  private setCanonical(url: string): void {
    let link = this.doc.head.querySelector<HTMLLinkElement>("link[rel='canonical']");
    if (!link) {
      link = this.doc.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.doc.head.appendChild(link);
    }
    link.setAttribute('href', url);
  }

  private removeCanonical(): void {
    this.doc.head.querySelector("link[rel='canonical']")?.remove();
  }

  private setJsonLd(jsonLd?: object | object[]): void {
    this.clearJsonLd();
    if (!jsonLd) return;
    const items = Array.isArray(jsonLd) ? jsonLd : [jsonLd];
    for (const item of items) {
      const script = this.doc.createElement('script');
      script.type = 'application/ld+json';
      script.text = JSON.stringify(item);
      this.doc.head.appendChild(script);
      this.jsonLdEl.push(script);
    }
  }

  private clearJsonLd(): void {
    for (const el of this.jsonLdEl) el.remove();
    this.jsonLdEl = [];
  }
}
