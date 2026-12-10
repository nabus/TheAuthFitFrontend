import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { AdminBlogPostListItem } from '../../../core/models/models';

/**
 * Admin blog/lookbook CMS - list every post (any status). Creating and editing happens on a
 * dedicated full page (AdminBlogEditorComponent, routed at new/:id/edit) rather than a modal
 * here, since drafting a post's body (now a rich-text editor with inline images) is a
 * long-running task that deserves its own URL to bookmark/refresh into rather than living
 * behind a backdrop click.
 */
@Component({
  selector: 'tfa-admin-blog',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
  <div class="d-flex justify-content-between align-items-center mb-4">
    <h1 class="tfa-display fs-3 mb-0">Blog & lookbook</h1>
    <a routerLink="new" class="btn btn-sm tfa-btn-accent">+ New post</a>
  </div>

  @if (message()) { <div class="alert alert-info py-2">{{ message() }}</div> }

  <div class="tfa-card rounded-3 p-3">
    <table class="table mb-0 align-middle">
      <thead><tr><th>Title</th><th>Category</th><th>Status</th><th>Updated</th><th>Published</th><th></th></tr></thead>
      <tbody>
        @for (p of posts(); track p.id) {
          <tr>
            <td class="small">{{ p.title }}</td>
            <td class="small">{{ p.category === 'LOOKBOOK' ? 'Lookbook' : 'Blog' }}</td>
            <td><span class="badge" [ngClass]="p.status === 'PUBLISHED' ? 'bg-success-subtle text-success-emphasis' : 'bg-secondary-subtle text-secondary-emphasis'">{{ p.status }}</span></td>
            <td class="small">{{ p.updatedAt | date:'mediumDate' }}</td>
            <td class="small">{{ p.publishedAt ? (p.publishedAt | date:'mediumDate') : '-' }}</td>
            <td class="text-end">
              <a [routerLink]="[p.id, 'edit']" class="btn btn-sm btn-outline-secondary">Edit</a>
            </td>
          </tr>
        } @empty {
          <tr><td colspan="6" class="text-muted">No posts yet.</td></tr>
        }
      </tbody>
    </table>
  </div>
  `
})
export class AdminBlogComponent implements OnInit {
  private http = inject(HttpClient);

  posts = signal<AdminBlogPostListItem[]>([]);
  message = signal('');

  ngOnInit(): void { this.load(); }

  load(): void {
    this.http.get<AdminBlogPostListItem[]>(`${environment.apiBaseUrl}/admin/blog`).subscribe((r) => this.posts.set(r));
  }
}
