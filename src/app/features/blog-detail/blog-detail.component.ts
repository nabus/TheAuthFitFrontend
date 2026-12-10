import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { BlogService } from '../../core/services/blog.service';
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
export class BlogDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private blog = inject(BlogService);
  private sanitizer = inject(DomSanitizer);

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
      },
      error: () => this.loading.set(false)
    });
  }
}
