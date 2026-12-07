// Backend'e tum istekler buradan gecer. Dis kutuphane yok, duz fetch.
//
// - JSON gonderir/alir; FormData govdesi (dosya yukleme) oldugu gibi gider
// - Token varsa "Authorization: Bearer ..." ekler
// - Zaman asimi ve ag hatalarini ApiError(status 0) yapar
// - Sunucu hatalarini ApiError'a cevirir ({ message } ve { message, errors } bicimleri)
// - Token ile yapilan istek 401 alirsa "oturum bitti" geri cagrisini calistirir

import { API_BASE_URL, REQUEST_TIMEOUT_MS } from '../config';
import { ApiError } from './ApiError';

let authToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

// AuthContext (Asama 2) giris/cikis yaptikca bunu cagiracak.
export function setAuthToken(token: string | null) {
  authToken = token;
}

// Token ile yapilan bir istek 401 alirsa cagrilir (oturum suresi dolmus demektir).
export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';

async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  // FormData'da Content-Type (multipart sinir degeriyle) fetch tarafindan konur.
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  const sentToken = authToken;
  if (sentToken) headers.Authorization = `Bearer ${sentToken}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (e) {
    const timedOut = controller.signal.aborted;
    // Gercek sebep gelistirme konsolunda gorunsun (ag hatasi disinda, ornegin govde hazirlanamadiysa).
    if (__DEV__ && !timedOut) console.warn(`[api] ${method} ${path} gönderilemedi:`, e);
    throw new ApiError(
      0,
      timedOut
        ? 'Sunucu yanıt vermedi. Lütfen tekrar dene.'
        : 'Sunucuya bağlanılamadı. İnternet bağlantını kontrol et.',
    );
  } finally {
    clearTimeout(timer);
  }

  // Yanit govdesi bos olabilir (204, bos 401) veya JSON olmayabilir.
  const text = await response.text();
  let data: unknown;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = undefined;
    }
  }

  if (!response.ok) {
    // Yalnizca token gonderilmis bir istek 401 aldiysa oturum bitmistir.
    // (Yanlis sifreyle login 401'i token'siz oldugu icin buraya girmez.)
    if (response.status === 401 && sentToken) unauthorizedHandler?.();
    throw toApiError(response.status, data);
  }

  return data as T;
}

function toApiError(status: number, data: unknown): ApiError {
  const body = (data ?? {}) as { message?: unknown; errors?: unknown };

  const message =
    typeof body.message === 'string' && body.message
      ? body.message
      : defaultMessage(status);

  const fieldErrors =
    body.errors && typeof body.errors === 'object'
      ? (body.errors as Record<string, string[]>)
      : undefined;

  return new ApiError(status, message, fieldErrors);
}

function defaultMessage(status: number): string {
  if (status === 401) return 'Oturum süresi doldu. Lütfen tekrar giriş yap.';
  if (status === 403) return 'Bu işlem için yetkin yok.';
  if (status === 404) return 'İstenen kayıt bulunamadı.';
  if (status >= 500) return 'Sunucuda bir sorun oluştu. Lütfen daha sonra tekrar dene.';
  return 'İstek tamamlanamadı.';
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body ?? {}),
  delete: <T>(path: string) => request<T>('DELETE', path),
};
