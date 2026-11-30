import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface ReportExportParams {
  type: 'monthly' | 'annual';
  category?: 'loan' | 'rental';
  month?: number;
  year?: number;
}

@Injectable({
  providedIn: 'root'
})
export class ExportService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/export`;

  downloadReport(format: 'pdf' | 'excel', options: ReportExportParams): Observable<HttpResponse<Blob>> {
    let params = new HttpParams().set('type', options.type);

    if (options.category) {
      params = params.set('category', options.category);
    }
    if (options.month !== undefined && options.month !== null) {
      params = params.set('month', options.month.toString());
    }
    if (options.year !== undefined && options.year !== null) {
      params = params.set('year', options.year.toString());
    }

    return this.http.get(`${this.apiUrl}/${format}`, {
      params,
      responseType: 'blob',
      observe: 'response'
    });
  }

  triggerBrowserDownload(response: HttpResponse<Blob>, fallbackFilename: string): void {
    const blob = response.body;
    if (!blob) return;

    const contentDisposition = response.headers.get('content-disposition');
    let filename = fallbackFilename;
    if (contentDisposition) {
      const match = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/i);
      if (match && match[1]) {
        filename = match[1].replace(/['"]/g, '').trim();
      }
    }

    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  }
}
