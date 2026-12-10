import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { AdminBlogPostListItem, AdminBlogPostDetail } from '../../../core/models/models';
import { UploadService } from '../../../core/services/upload.service';

/**
 * Admin blog/lookbook CMS - list every post (any status), create/edit in a modal with a cover
 * image uploader, publish/unpublish, delete. A post is DRAFT until Publish is clicked; only
 * PUBLISHED posts are ever visible on the public /blog pages (BlogController).
 */
@Component({
  selector: 'tfa-admin-blog',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <div class="d-flex justify-content-between align-items-center mb-4">
    <h1 class="tfa-display fs-3 mb-0">Blog & lookbook</h1>
    <button class="btn btn-sm tfa-btn-accent" (click)="openCreate()">+ New post</button>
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
              <button class="btn btn-sm btn-outline-secondary" (click)="openEdit(p)">Edit</button>
            </td>
          </tr>
        } @empty {
          <tr><td colspan="6" class="text-muted">No posts yet.</td></tr>
        }
      </tbody>
    </table>
  </div>

  @if (editing()) {
    <div class="tfa-modal-backdrop" (click)="closeEdit()">
      <div class="tfa-modal" (click)="$event.stopPropagation()">
        <div class="d-flex justify-content-between align-items-start mb-3">
          <div class="fw-semibold">{{ activePost() ? 'Edit post' : 'New post' }}</div>
          <button class="btn-close" aria-label="Close" (click)="closeEdit()"></button>
        </div>

        <div class="mb-2">
          <label class="form-label small mb-1">Title</label>
          <input class="form-control form-control-sm" [(ngModel)]="form.title" />
        </div>
        <div class="row g-2 mb-2">
          <div class="col-6">
            <label class="form-label small mb-1">Category</label>
            <select class="form-select form-select-sm" [(ngModel)]="form.category">
              <option value="BLOG">Blog</option>
              <option value="LOOKBOOK">Lookbook</option>
            </select>
          </div>
          <div class="col-6">
            <label class="form-label small mb-1">Author</label>
            <input class="form-control form-control-sm" [(ngModel)]="form.authorName" />
          </div>
        </div>
        <div class="mb-2">
          <label class="form-label small mb-1">Slug <span class="text-muted">(leave blank to auto-generate from title)</span></label>
          <input class="form-control form-control-sm" [(ngModel)]="form.slug" style="font-family: monospace;" />
        </div>
        <div class="mb-2">
          <label class="form-label small mb-1">Cover image</label>
          <input type="file" accept="image/png,image/jpeg,image/webp" class="form-control form-control-sm" (change)="onCoverSelected($event)" />
          @if (uploadingCover()) { <p class="small text-muted mt-1 mb-0">Uploading…</p> }
          @if (uploadError()) { <p class="small text-danger mt-1 mb-0">{{ uploadError() }}</p> }
          @if (form.coverImageUrl) {
            <img [src]="form.coverImageUrl" class="mt-2 rounded-2" style="width: 100%; max-width: 280px; aspect-ratio: 16/9; object-fit: cover;" />
          }
        </div>
        <div class="mb-2">
          <label class="form-label small mb-1">Excerpt <span class="text-muted">(shown on the post list)</span></label>
          <textarea class="form-control form-control-sm" rows="2" maxlength="500" [(ngModel)]="form.excerpt"></textarea>
        </div>
        <div class="mb-2">
          <label class="form-label small mb-1">Body (HTML)</label>
          <textarea class="form-control form-control-sm" rows="10" [(ngModel)]="form.body"></textarea>
        </div>
        <div class="mb-2">
          <label class="form-label small mb-1">Tags <span class="text-muted">(comma-separated)</span></label>
          <input class="form-control form-control-sm" [(ngModel)]="form.tags" placeholder="e.g. denim, autumn, styling" />
        </div>

        @if (formError()) { <div class="alert alert-danger py-1 small">{{ formError() }}</div> }

        <div class="d-flex justify-content-between align-items-center mt-3">
          <div>
            @if (activePost()) {
              <button class="btn btn-sm btn-outline-danger" [disabled]="saving()" (click)="deletePost()">Delete</button>
            }
          </div>
          <div class="d-flex gap-2">
            <button class="btn btn-sm btn-outline-secondary" [disabled]="saving()" (click)="saveDraft()">
              {{ saving() ? 'Saving…' : 'Save' }}
            </button>
            @if (activePost()?.status === 'PUBLISHED') {
              <button class="btn btn-sm btn-outline-secondary" [disabled]="saving()" (click)="unpublish()">Unpublish</button>
            } @else {
              <button class="btn btn-sm btn-primary" [disabled]="saving()" (click)="publish()">Publish</button>
            }
          </div>
        </div>
      </div>
    </div>
  }
  `,
  styles: [`
    .tfa-modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.45); z-index: 1050; display: flex; align-items: flex-start; justify-content: center; padding: 6vh 1rem; overflow-y: auto; }
    .tfa-modal { background: #fff; border-radius: 10px; padding: 1.25rem; max-width: 640px; width: 100%; max-height: 85vh; overflow-y: auto; }
  `]
})
export class AdminBlogComponent implements OnInit {
  private http = inject(HttpClient);
  private uploads = inject(UploadService);

  posts = signal<AdminBlogPostListItem[]>([]);
  message = signal('');

  editing = signal(false);
  activePost = signal<AdminBlogPostDetail | null>(null);
  form = { title: '', slug: '', excerpt: '', body: '', coverImageUrl: '', category: 'BLOG' as 'BLOG' | 'LOOKBOOK', authorName: '', tags: '' };
  formError = signal('');
  saving = signal(false);
  uploadingCover = signal(false);
  uploadError = signal('');

  ngOnInit(): void { this.load(); }

  load(): void {
    this.http.get<AdminBlogPostListItem[]>(`${environment.apiBaseUrl}/admin/blog`).subscribe((r) => this.posts.set(r));
  }

  openCreate(): void {
    this.activePost.set(null);
    this.form = { title: '', slug: '', excerpt: '', body: '', coverImageUrl: '', category: 'BLOG', authorName: '', tags: '' };
    this.formError.set('');
    this.uploadError.set('');
    this.editing.set(true);
  }

  openEdit(p: AdminBlogPostListItem): void {
    this.formError.set('');
    this.uploadError.set('');
    this.http.get<AdminBlogPostDetail>(`${environment.apiBaseUrl}/admin/blog/${p.id}`).subscribe((detail) => {
      this.activePost.set(detail);
      this.form = {
        title: detail.title, slug: detail.slug, excerpt: detail.excerpt ?? '', body: detail.body,
        coverImageUrl: detail.coverImageUrl ?? '', category: detail.category, authorName: detail.authorName ?? '', tags: detail.tags ?? ''
      };
      this.editing.set(true);
    });
  }

  closeEdit(): void { this.editing.set(false); }

  onCoverSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.uploadingCover.set(true);
    this.uploadError.set('');
    this.uploads.uploadBlogImage(file).subscribe({
      next: (res) => { this.uploadingCover.set(false); this.form.coverImageUrl = res.coverUrl; },
      error: (err) => { this.uploadingCover.set(false); this.uploadError.set(err?.error?.message || 'Upload failed.'); input.value = ''; }
    });
  }

  private validate(): boolean {
    this.formError.set('');
    if (!this.form.title.trim()) { this.formError.set('A title is required.'); return false; }
    if (!this.form.body.trim()) { this.formError.set('Post content is required.'); return false; }
    return true;
  }

  private buildPayload() {
    return {
      title: this.form.title, slug: this.form.slug.trim() || null, excerpt: this.form.excerpt.trim() || null,
      body: this.form.body, coverImageUrl: this.form.coverImageUrl || null, category: this.form.category,
      authorName: this.form.authorName.trim() || null, tags: this.form.tags.trim() || null
    };
  }

  saveDraft(): void {
    if (!this.validate()) return;
    this.saving.set(true);
    const existing = this.activePost();
    const req$ = existing
      ? this.http.put<AdminBlogPostDetail>(`${environment.apiBaseUrl}/admin/blog/${existing.id}`, this.buildPayload())
      : this.http.post<AdminBlogPostDetail>(`${environment.apiBaseUrl}/admin/blog`, this.buildPayload());

    req$.subscribe({
      next: (p) => {
        this.saving.set(false);
        this.activePost.set(p);
        this.form.slug = p.slug;
        this.message.set('Saved.');
        this.load();
      },
      error: (err) => { this.saving.set(false); this.formError.set(err?.error?.message || 'Could not save post.'); }
    });
  }

  publish(): void {
    if (!this.validate()) return;
    this.saving.set(true);
    const existing = this.activePost();
    const save$ = existing
      ? this.http.put<AdminBlogPostDetail>(`${environment.apiBaseUrl}/admin/blog/${existing.id}`, this.buildPayload())
      : this.http.post<AdminBlogPostDetail>(`${environment.apiBaseUrl}/admin/blog`, this.buildPayload());

    save$.subscribe({
      next: (p) => {
        this.http.put<AdminBlogPostDetail>(`${environment.apiBaseUrl}/admin/blog/${p.id}/publish`, {}).subscribe({
          next: (published) => {
            this.saving.set(false);
            this.activePost.set(published);
            this.message.set('Post published.');
            this.editing.set(false);
            this.load();
          },
          error: (err) => { this.saving.set(false); this.formError.set(err?.error?.message || 'Could not publish.'); }
        });
      },
      error: (err) => { this.saving.set(false); this.formError.set(err?.error?.message || 'Could not save post.'); }
    });
  }

  unpublish(): void {
    const existing = this.activePost();
    if (!existing) return;
    this.saving.set(true);
    this.http.put<AdminBlogPostDetail>(`${environment.apiBaseUrl}/admin/blog/${existing.id}/unpublish`, {}).subscribe({
      next: (p) => { this.saving.set(false); this.activePost.set(p); this.message.set('Post unpublished.'); this.load(); },
      error: (err) => { this.saving.set(false); this.formError.set(err?.error?.message || 'Could not unpublish.'); }
    });
  }

  deletePost(): void {
    const existing = this.activePost();
    if (!existing) return;
    if (!window.confirm(`Delete "${existing.title}"? This can't be undone.`)) return;

    this.saving.set(true);
    this.http.delete(`${environment.apiBaseUrl}/admin/blog/${existing.id}`).subscribe({
      next: () => { this.saving.set(false); this.editing.set(false); this.message.set('Post deleted.'); this.load(); },
      error: (err) => { this.saving.set(false); this.formError.set(err?.error?.message || 'Could not delete post.'); }
    });
  }
}
