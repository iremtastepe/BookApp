// API'den veya agdan gelen her hatanin tek sekli.
//
// status:
//   0        -> sunucuya hic ulasilamadi (ag yok, sunucu kapali, zaman asimi)
//   >= 100   -> sunucunun dondugu HTTP durum kodu (400, 401, 409, 429, 503 ...)
//
// fieldErrors: backend dogrulama hatalarinda { alanAdi: [mesaj, ...] } olarak gelir (400).
// Ornek: { "Email": ["Geçerli bir e-posta adresi giriniz."] }
export class ApiError extends Error {
  readonly status: number;
  readonly fieldErrors?: Record<string, string[]>;

  constructor(status: number, message: string, fieldErrors?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }

  get isNetworkError(): boolean {
    return this.status === 0;
  }
}
