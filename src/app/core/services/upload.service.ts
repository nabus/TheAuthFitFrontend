import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface UploadResult {
  cardUrl: string;
  detailUrl: string;
  thumbUrl: string;
  width: number;
  height: number;
  warning?: string;
}

/**
 * Uploads a product photo and gets back three purpose-cropped variants (card/detail/
 * thumb) plus the original dimensions. The backend validates the file is a genuine
 * image, rejects anything too small to crop sharply, and flags (without blocking) a very
 * non-square source photo - see AdminUploadsController for the actual rules.
 */
@Injectable({ providedIn: 'root' })
export class UploadService {
  private http = inject(HttpClient);

  uploadProductImage(file: File): Observable<UploadResult> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<UploadResult>(`${environment.apiBaseUrl}/admin/uploads/product-image`, formData);
  }

  /** Uploads a single evidence photo against an already-created return request. */
  uploadReturnPhoto(returnRequestId: string, file: File): Observable<{ url: string }> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<{ url: string }>(`${environment.apiBaseUrl}/returns/${returnRequestId}/photos`, formData);
  }

  /** Uploads a blog/lookbook cover photo and gets back a wide 16:9 cover crop plus a smaller
   * thumb, used by AdminBlogController-managed posts (see AdminUploadsController.UploadBlogImage). */
  uploadBlogImage(file: File): Observable<{ coverUrl: string; thumbUrl: string }> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<{ coverUrl: string; thumbUrl: string }>(`${environment.apiBaseUrl}/admin/uploads/blog-image`, formData);
  }

  /** Uploads a photo to be inserted inline in a blog post's rich-text body - unlike
   * uploadBlogImage's cover/thumb crops, this keeps the photo's own aspect ratio (see
   * AdminUploadsController.UploadBlogContentImage). Used by AdminBlogEditorComponent's
   * rich-text toolbar. */
  uploadBlogContentImage(file: File): Observable<{ url: string }> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<{ url: string }>(`${environment.apiBaseUrl}/admin/uploads/blog-content-image`, formData);
  }
}
