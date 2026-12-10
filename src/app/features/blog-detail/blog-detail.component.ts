import { Component, OnInit, OnDestroy, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { BlogService } from '../../core/services/blog.service';
import { SeoService } from '../../core/services/seo.service';
import { BlogPostDetail } from '../../core/models/models';

/** Single blog/lookbook post - Body is admin-authored HTML (written in the admin's rich text
 * area), sanitized through Angular's DomSanitizer before being rendered via [innerHTML]. */
@Component({
  selector: 'tfa-blog-detail',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
  <div class="container py-5" style="max-width: 760px;">
    @if (loading()) {
      <p class="text-muted">Loading…</p>
    } @else if (!post()) {
      <h1 class="fs-3 mb-2">Post not found</h1>
      <a routerLink="/blog" class="btn tp-btn tp-btn-2 mt-2">Back to Journal</a>
    } @else {
      @if (post()!.coverImageUrl) {
        <img [src]="post()!.coverImageUrl" [alt]="post()!.title" class="w-100 rounded-3 mb-4" style="aspect-ratio: 16/9; object-fit: cover;" />
      }
      <span class="small text-muted text-uppercase">{{ post()!.category === 'LOOKBOOK' ? 'Lookbook' : 'Blog' }}</span>
      <h1 class="fs-2 mt-1 mb-2" style="font-family: var(--tp-ff-heading);">{{ post()!.title }}</h1>
      <p class="small text-muted mb-4">
        @if (post()!.authorName) { By {{ post()!.authorName }} &middot; }
        {{ post()!.publishedAt | date:'mediumDate' }}
      </p>
      <div class="tfa-blog-body" [innerHTML]="bodyHtml()"></div>
      <a routerLink="/blog" class="btn btn-sm btn-outline-secondary mt-5">&larr; Back to Journal</a>
    }
  </div>
  `,
  styles: [`.tfa-blog-body :first-child { margin-top: 0; }`]
})
export class BlogDetailComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private blog = inject(BlogService);
  private sanitizer = inject(DomSanitizer);
  private seo = inject(SeoService);

  loading = signal(true);
  post = signal<BlogPostDetail | null>(null);
  bodyHtml = signal<SafeHtml>('');

  ngOnInit(): void {
    const slug = this.route.snapshot.paramMap.get('slug');
    if (!slug) { this.loading.set(false); return; }

    this.blog.bySlug(slug).subscribe({
      next: (p) => {
        this.loading.set(false);
        this.post.set(p);
        this.bodyHtml.set(this.sanitizer.bypassSecurityTrustHtml(p.body));
        this.applySeo(p, slug);
      },
      error: () => this.loading.set(false)
    });
  }

  ngOnDestroy(): void {
    this.seo.clear();
  }

  /** Mirrors the bot-rendered version of this page (BotController.cs's BlogDetail()) so a real
   * browser's tab title/meta and Google's JS-rendered DOM stay in sync with what crawlers see. */
  private applySeo(p: BlogPostDetail, slug: string): void {
    // Strip tags for the meta description - p.body is HTML, and a <meta> value should be
    // plain text, not markup a reader would otherwise see literally in search snippets.
    const plainBody = p.body.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    const description = p.excerpt ?? (plainBody.length > 200 ? plainBody.slice(0, 200) + '...' : plainBody);
    const url = `https://theauthfit.com/blog/${slug}`;

    this.seo.set({
      title: `${p.title} | The Auth Fit`,
      description,
      path: `/blog/${slug}`,
      image: p.coverImageUrl,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: p.title,
        image: p.coverImageUrl ?? 'https://theauthfit.com/assets/brand/logo-black.png',
        datePublished: p.publishedAt,
        author: { '@type': 'Person', name: p.authorName ?? 'The Auth Fit' },
        publisher: {
          '@type': 'Organization', name: 'The Auth Fit',
          logo: { '@type': 'ImageObject', url: 'https://theauthfit.com/assets/brand/logo-black.png' }
        },
        mainEntityOfPage: url
      }
    });
  }
}
