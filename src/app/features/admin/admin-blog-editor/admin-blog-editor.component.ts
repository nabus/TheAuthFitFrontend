import { Component, OnInit, ElementRef, ViewChild, AfterViewInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { AdminBlogPostDetail } from '../../../core/models/models';
import { UploadService } from '../../../core/services/upload.service';

/**
 * Full-page blog/lookbook post editor - a dedicated route (/secure-admin/blog/new or
 * /secure-admin/blog/:id/edit) rather than a modal, since drafting a post's body is a
 * long-running task (easy to lose to an accidental backdrop click or browser back) and deserves
 * its own URL to bookmark/refresh into.
 *
 * The body field is a small home-grown rich-text editor (a contenteditable div + a toolbar using
 * document.execCommand) rather than a third-party WYSIWYG library - execCommand is deprecated
 * but still broadly supported for exactly this kind of basic admin-tool formatting (bold/italic/
 * headings/lists/links), and avoids pulling in a new npm dependency (and its bundle weight/peer-
 * dependency risk) for what's ultimately a simple internal content editor. Images are inserted by
 * uploading through UploadService.uploadBlogContentImage (no crop, unlike the cover photo) and
 * splicing an <img> into the current selection.
 */
@Component({
  selector: 'tfa-admin-blog-editor',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
  <div class="d-flex justify-content-between align-items-center mb-4">
    <div class="d-flex align-items-center gap-3">
      <a routerLink="/secure-admin/blog" class="btn btn-sm btn-outline-secondary"><i class="bi bi-arrow-left"></i> Back</a>
      <h1 class="tfa-display fs-3 mb-0">{{ postId() ? 'Edit post' : 'New post' }}</h1>
    </div>
    <div class="d-flex gap-2">
      @if (postId()) {
        <button class="btn btn-sm btn-outline-danger" [disabled]="saving()" (click)="deletePost()">Delete</button>
      }
      <button class="btn btn-sm btn-outline-secondary" [disabled]="saving()" (click)="saveDraft()">
        {{ saving() ? 'Saving…' : 'Save' }}
      </button>
      @if (status() === 'PUBLISHED') {
        <button class="btn btn-sm btn-outline-secondary" [disabled]="saving()" (click)="unpublish()">Unpublish</button>
      } @else {
        <button class="btn btn-sm btn-primary" [disabled]="saving()" (click)="publish()">Publish</button>
      }
    </div>
  </div>

  @if (message()) { <div class="alert alert-info py-2">{{ message() }}</div> }
  @if (formError()) { <div class="alert alert-danger py-2">{{ formError() }}</div> }

  <div class="row g-4">
    <div class="col-lg-8">
      <div class="tfa-card rounded-3 p-3 p-md-4">
        <div class="mb-3">
          <label class="form-label small mb-1">Title</label>
          <input class="form-control" [(ngModel)]="form.title" name="title" />
        </div>

        <div class="mb-3">
          <label class="form-label small mb-1">Excerpt <span class="text-muted">(shown on the post list)</span></label>
          <textarea class="form-control" rows="2" maxlength="500" [(ngModel)]="form.excerpt" name="excerpt"></textarea>
        </div>

        <div class="mb-1">
          <label class="form-label small mb-1 d-block">Body</label>

          <div class="tfa-rte-toolbar">
            <button type="button" class="tfa-rte-btn" title="Bold" (click)="exec('bold')"><i class="bi bi-type-bold"></i></button>
            <button type="button" class="tfa-rte-btn" title="Italic" (click)="exec('italic')"><i class="bi bi-type-italic"></i></button>
            <button type="button" class="tfa-rte-btn" title="Underline" (click)="exec('underline')"><i class="bi bi-type-underline"></i></button>
            <span class="tfa-rte-sep"></span>
            <button type="button" class="tfa-rte-btn" title="Heading" (click)="exec('formatBlock', 'H2')"><i class="bi bi-type-h2"></i></button>
            <button type="button" class="tfa-rte-btn" title="Subheading" (click)="exec('formatBlock', 'H3')"><i class="bi bi-type-h3"></i></button>
            <button type="button" class="tfa-rte-btn" title="Paragraph" (click)="exec('formatBlock', 'P')"><i class="bi bi-paragraph"></i></button>
            <span class="tfa-rte-sep"></span>
            <button type="button" class="tfa-rte-btn" title="Bullet list" (click)="exec('insertUnorderedList')"><i class="bi bi-list-ul"></i></button>
            <button type="button" class="tfa-rte-btn" title="Numbered list" (click)="exec('insertOrderedList')"><i class="bi bi-list-ol"></i></button>
            <button type="button" class="tfa-rte-btn" title="Quote" (click)="exec('formatBlock', 'BLOCKQUOTE')"><i class="bi bi-quote"></i></button>
            <span class="tfa-rte-sep"></span>
            <button type="button" class="tfa-rte-btn" title="Link" (click)="insertLink()"><i class="bi bi-link-45deg"></i></button>
            <button type="button" class="tfa-rte-btn" title="Image" (click)="imageFileInput.click()"><i class="bi bi-image"></i></button>
            <button type="button" class="tfa-rte-btn" title="Clear formatting" (click)="exec('removeFormat')"><i class="bi bi-eraser"></i></button>
            <span class="flex-grow-1"></span>
            <button type="button" class="tfa-rte-btn" title="Undo" (click)="exec('undo')"><i class="bi bi-arrow-counterclockwise"></i></button>
            <button type="button" class="tfa-rte-btn" title="Redo" (click)="exec('redo')"><i class="bi bi-arrow-clockwise"></i></button>
          </div>
          <input #imageFileInput type="file" accept="image/png,image/jpeg,image/webp" class="d-none" (change)="onInlineImageSelected($event)" />

          <div #bodyEditor class="tfa-rte-body" contenteditable="true" (input)="onBodyInput()"></div>

          @if (uploadingInlineImage()) { <p class="small text-muted mt-1 mb-0">Uploading image…</p> }
          @if (inlineImageError()) { <p class="small text-danger mt-1 mb-0">{{ inlineImageError() }}</p> }
          @if (bodyIsEmpty()) { <p class="small text-muted mt-1 mb-0">Post content is required.</p> }
        </div>
      </div>
    </div>

    <div class="col-lg-4">
      <div class="tfa-card rounded-3 p-3 p-md-4 mb-3">
        <div class="mb-3">
          <label class="form-label small mb-1">Category</label>
          <select class="form-select" [(ngModel)]="form.category" name="category">
            <option value="BLOG">Blog</option>
            <option value="LOOKBOOK">Lookbook</option>
          </select>
        </div>
        <div class="mb-3">
          <label class="form-label small mb-1">Author</label>
          <input class="form-control" [(ngModel)]="form.authorName" name="authorName" />
        </div>
        <div class="mb-3">
          <label class="form-label small mb-1">Slug <span class="text-muted">(leave blank to auto-generate)</span></label>
          <input class="form-control" [(ngModel)]="form.slug" name="slug" style="font-family: monospace;" />
        </div>
        <div class="mb-0">
          <label class="form-label small mb-1">Tags <span class="text-muted">(comma-separated)</span></label>
          <input class="form-control" [(ngModel)]="form.tags" name="tags" placeholder="e.g. denim, autumn, styling" />
        </div>
      </div>

      <div class="tfa-card rounded-3 p-3 p-md-4">
        <label class="form-label small mb-1">Cover image</label>
        <input type="file" accept="image/png,image/jpeg,image/webp" class="form-control form-control-sm" (change)="onCoverSelected($event)" />
        @if (uploadingCover()) { <p class="small text-muted mt-1 mb-0">Uploading…</p> }
        @if (uploadError()) { <p class="small text-danger mt-1 mb-0">{{ uploadError() }}</p> }
        @if (form.coverImageUrl) {
          <img [src]="form.coverImageUrl" class="mt-2 rounded-2" style="width: 100%; aspect-ratio: 16/9; object-fit: cover;" />
        }
      </div>
    </div>
  </div>
  `,
  styles: [`
    .tfa-rte-toolbar {
      display: flex; flex-wrap: wrap; align-items: center; gap: 2px;
      border: 1px solid var(--tp-border-primary); border-bottom: none;
      border-radius: 8px 8px 0 0;
      padding: 6px;
      background: #faf9f6;
    }
    .tfa-rte-btn {
      width: 32px; height: 32px; border: none; background: transparent; border-radius: 6px;
      display: flex; align-items: center; justify-content: center; color: #333;
    }
    .tfa-rte-btn:hover { background: #ece9e2; }
    .tfa-rte-sep { width: 1px; height: 22px; background: var(--tp-border-primary); margin: 0 4px; }
    .tfa-rte-body {
      border: 1px solid var(--tp-border-primary);
      border-radius: 0 0 8px 8px;
      padding: 14px 16px;
      min-height: 360px;
      outline: none;
      font-size: 0.95rem;
      line-height: 1.6;
    }
    .tfa-rte-body:empty::before {
      content: 'Write the post…';
      color: #999;
    }
    .tfa-rte-body img { max-width: 100%; height: auto; border-radius: 6px; margin: 8px 0; }
    .tfa-rte-body blockquote {
      border-left: 3px solid var(--tp-border-primary);
      margin: 12px 0; padding: 4px 0 4px 14px; color: #555; font-style: italic;
    }
    .tfa-rte-body h2 { font-size: 1.4rem; margin: 16px 0 8px; }
    .tfa-rte-body h3 { font-size: 1.15rem; margin: 14px 0 6px; }
  `]
})
export class AdminBlogEditorComponent implements OnInit, AfterViewInit {
  private http = inject(HttpClient);
  private uploads = inject(UploadService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  @ViewChild('bodyEditor') bodyEditorRef!: ElementRef<HTMLDivElement>;

  postId = signal<string | null>(null);
  status = signal<'DRAFT' | 'PUBLISHED'>('DRAFT');

  form = { title: '', slug: '', excerpt: '', coverImageUrl: '', category: 'BLOG' as 'BLOG' | 'LOOKBOOK', authorName: '', tags: '' };
  message = signal('');
  formError = signal('');
  saving = signal(false);
  uploadingCover = signal(false);
  uploadError = signal('');
  uploadingInlineImage = signal(false);
  inlineImageError = signal('');
  bodyIsEmpty = signal(false);

  private pendingBodyHtml = ''; // set before view init when editing an existing post

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.postId.set(id);
      this.http.get<AdminBlogPostDetail>(`${environment.apiBaseUrl}/admin/blog/${id}`).subscribe((detail) => {
        this.status.set(detail.status);
        this.form = {
          title: detail.title, slug: detail.slug, excerpt: detail.excerpt ?? '',
          coverImageUrl: detail.coverImageUrl ?? '', category: detail.category,
          authorName: detail.authorName ?? '', tags: detail.tags ?? ''
        };
        this.pendingBodyHtml = detail.body;
        if (this.bodyEditorRef) this.bodyEditorRef.nativeElement.innerHTML = detail.body;
      });
    }
  }

  ngAfterViewInit(): void {
    if (this.pendingBodyHtml) this.bodyEditorRef.nativeElement.innerHTML = this.pendingBodyHtml;
  }

  exec(command: string, value?: string): void {
    this.bodyEditorRef.nativeElement.focus();
    document.execCommand(command, false, value);
    this.onBodyInput();
  }

  insertLink(): void {
    const url = window.prompt('Link URL (e.g. https://example.com)');
    if (!url) return;
    this.exec('createLink', url);
  }

  onBodyInput(): void {
    this.bodyIsEmpty.set(this.getBodyHtml().trim().length === 0);
  }

  private getBodyHtml(): string {
    return this.bodyEditorRef?.nativeElement.innerHTML ?? '';
  }

  onInlineImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    // Capture the current selection before the async upload resolves - by the time the
    // response comes back, focus may have moved (e.g. the user clicked elsewhere), so the
    // browser's "current" selection at insert time could be wrong or gone entirely.
    const savedRange = this.getCurrentRange();

    this.uploadingInlineImage.set(true);
    this.inlineImageError.set('');
    this.uploads.uploadBlogContentImage(file).subscribe({
      next: (res) => {
        this.uploadingInlineImage.set(false);
        this.insertImageAt(savedRange, res.url);
        this.onBodyInput();
        input.value = '';
      },
      error: (err) => {
        this.uploadingInlineImage.set(false);
        this.inlineImageError.set(err?.error?.message || 'Image upload failed.');
        input.value = '';
      }
    });
  }

  private getCurrentRange(): Range | null {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return null;
    const range = selection.getRangeAt(0);
    // Only keep it if the selection is actually inside the editor - otherwise fall back to
    // appending at the end (see insertImageAt).
    return this.bodyEditorRef.nativeElement.contains(range.commonAncestorContainer) ? range.cloneRange() : null;
  }

  private insertImageAt(range: Range | null, url: string): void {
    const editor = this.bodyEditorRef.nativeElement;
    editor.focus();
    const img = document.createElement('img');
    img.src = url;
    img.alt = '';

    if (range) {
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      range.deleteContents();
      range.insertNode(img);
      range.setStartAfter(img);
      range.setEndAfter(img);
      selection?.removeAllRanges();
      selection?.addRange(range);
    } else {
      editor.appendChild(img);
    }
  }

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
    this.onBodyInput();
    if (this.bodyIsEmpty()) { this.formError.set('Post content is required.'); return false; }
    return true;
  }

  private buildPayload() {
    return {
      title: this.form.title, slug: this.form.slug.trim() || null, excerpt: this.form.excerpt.trim() || null,
      body: this.getBodyHtml(), coverImageUrl: this.form.coverImageUrl || null, category: this.form.category,
      authorName: this.form.authorName.trim() || null, tags: this.form.tags.trim() || null
    };
  }

  private saveRequest() {
    const id = this.postId();
    return id
      ? this.http.put<AdminBlogPostDetail>(`${environment.apiBaseUrl}/admin/blog/${id}`, this.buildPayload())
      : this.http.post<AdminBlogPostDetail>(`${environment.apiBaseUrl}/admin/blog`, this.buildPayload());
  }

  saveDraft(): void {
    if (!this.validate()) return;
    this.saving.set(true);
    this.saveRequest().subscribe({
      next: (p) => {
        this.saving.set(false);
        this.status.set(p.status);
        this.form.slug = p.slug;
        this.message.set('Saved.');
        if (!this.postId()) {
          this.postId.set(p.id);
          this.router.navigate(['/secure-admin/blog', p.id, 'edit'], { replaceUrl: true });
        }
      },
      error: (err) => { this.saving.set(false); this.formError.set(err?.error?.message || 'Could not save post.'); }
    });
  }

  publish(): void {
    if (!this.validate()) return;
    this.saving.set(true);
    this.saveRequest().subscribe({
      next: (p) => {
        if (!this.postId()) {
          this.postId.set(p.id);
          this.router.navigate(['/secure-admin/blog', p.id, 'edit'], { replaceUrl: true });
        }
        this.http.put<AdminBlogPostDetail>(`${environment.apiBaseUrl}/admin/blog/${p.id}/publish`, {}).subscribe({
          next: (published) => { this.saving.set(false); this.status.set(published.status); this.message.set('Post published.'); },
          error: (err) => { this.saving.set(false); this.formError.set(err?.error?.message || 'Could not publish.'); }
        });
      },
      error: (err) => { this.saving.set(false); this.formError.set(err?.error?.message || 'Could not save post.'); }
    });
  }

  unpublish(): void {
    const id = this.postId();
    if (!id) return;
    this.saving.set(true);
    this.http.put<AdminBlogPostDetail>(`${environment.apiBaseUrl}/admin/blog/${id}/unpublish`, {}).subscribe({
      next: (p) => { this.saving.set(false); this.status.set(p.status); this.message.set('Post unpublished.'); },
      error: (err) => { this.saving.set(false); this.formError.set(err?.error?.message || 'Could not unpublish.'); }
    });
  }

  deletePost(): void {
    const id = this.postId();
    if (!id) return;
    if (!window.confirm(`Delete "${this.form.title}"? This can't be undone.`)) return;

    this.saving.set(true);
    this.http.delete(`${environment.apiBaseUrl}/admin/blog/${id}`).subscribe({
      next: () => this.router.navigate(['/secure-admin/blog']),
      error: (err) => { this.saving.set(false); this.formError.set(err?.error?.message || 'Could not delete post.'); }
    });
  }
}
