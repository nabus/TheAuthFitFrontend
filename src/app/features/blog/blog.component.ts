import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { BlogService } from '../../core/services/blog.service';
import { BlogPostListItem } from '../../core/models/models';

/** Public blog/lookbook index - a simple tabbed list (Blog articles vs. Lookbook features,
 * same editorial model under the hood - see BlogPost.Category) with "load more" pagination. */
@Component({
  selector: 'tfa-blog',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
  <div class="container py-5">
    <h1 class="fs-2 mb-4" style="font-family: var(--tp-ff-heading);">Journal</h1>

    <div class="tfa-journal-tabs mb-5">
      <button type="button" class="tfa-journal-tab" [class.active]="category() === undefined" (click)="setCategory(undefined)">All</button>
      <button type="button" class="tfa-journal-tab" [class.active]="category() === 'BLOG'" (click)="setCategory('BLOG')">Blog</button>
      <button type="button" class="tfa-journal-tab" [class.active]="category() === 'LOOKBOOK'" (click)="setCategory('LOOKBOOK')">Lookbook</button>
    </div>

    <div class="row g-4">
      @for (post of posts(); track post.id) {
        <div class="col-md-4">
          <a [routerLink]="['/blog', post.slug]" class="text-decoration-none text-reset">
            @if (post.coverImageUrl) {
              <img [src]="post.coverImageUrl" [alt]="post.title" class="w-100 rounded-3 mb-2" style="aspect-ratio: 16/9; object-fit: cover;" />
            }
            <span class="small text-muted text-uppercase">{{ post.category === 'LOOKBOOK' ? 'Lookbook' : 'Blog' }}</span>
            <h2 class="fs-5 mt-1 mb-1">{{ post.title }}</h2>
            @if (post.excerpt) { <p class="small text-muted">{{ post.excerpt }}</p> }
          </a>
        </div>
      } @empty {
        <p class="text-muted">No posts yet - check back soon.</p>
      }
    </div>

    @if (hasMore()) {
      <div class="text-center mt-4">
        <button class="btn tp-btn tp-btn-2" [disabled]="loading()" (click)="loadMore()">
          {{ loading() ? 'Loading…' : 'Load more' }}
        </button>
      </div>
    }
  </div>
  `,
  styles: [`
    /* Replaces Bootstrap's default nav-tabs (blue links, boxy border) with underline-style
       tabs in the site's own palette - a row of plain buttons rather than an <a>/<li> nav,
       since these aren't links to different pages, just a client-side filter toggle. */
    .tfa-journal-tabs {
      display: flex;
      gap: 2rem;
      border-bottom: 1px solid var(--tfa-line, #D9D3C5);
    }
    .tfa-journal-tab {
      appearance: none;
      background: none;
      border: none;
      padding: 0 0 0.85rem;
      font-size: 0.98rem;
      font-weight: 500;
      color: #8a8980;
      cursor: pointer;
      position: relative;
      transition: color 0.15s ease;
    }
    .tfa-journal-tab:hover { color: var(--tfa-ink, #1C1B17); }
    .tfa-journal-tab.active { color: var(--tfa-ink, #1C1B17); }
    /* The active indicator - a 2px moss bar that sits on the shared border, not a separate
       box per tab, so switching tabs reads as the bar sliding rather than tabs popping in. */
    .tfa-journal-tab::after {
      content: '';
      position: absolute;
      left: 0;
      right: 0;
      bottom: -1px;
      height: 2px;
      background: var(--tfa-moss, #4A5A3F);
      transform: scaleX(0);
      transition: transform 0.2s ease;
    }
    .tfa-journal-tab.active::after { transform: scaleX(1); }
  `]
})
export class BlogComponent implements OnInit {
  private blog = inject(BlogService);

  category = signal<'BLOG' | 'LOOKBOOK' | undefined>(undefined);
  posts = signal<BlogPostListItem[]>([]);
  page = signal(1);
  totalCount = signal(0);
  loading = signal(false);

  readonly pageSize = 12;

  hasMore(): boolean { return this.posts().length < this.totalCount(); }

  ngOnInit(): void { this.load(1, true); }

  setCategory(category: 'BLOG' | 'LOOKBOOK' | undefined): void {
    this.category.set(category);
    this.load(1, true);
  }

  loadMore(): void { this.load(this.page() + 1, false); }

  private load(page: number, replace: boolean): void {
    this.loading.set(true);
    this.blog.list(this.category(), page, this.pageSize).subscribe({
      next: (r) => {
        this.loading.set(false);
        this.page.set(page);
        this.totalCount.set(r.totalCount);
        this.posts.set(replace ? r.items : [...this.posts(), ...r.items]);
      },
      error: () => this.loading.set(false)
    });
  }
}
