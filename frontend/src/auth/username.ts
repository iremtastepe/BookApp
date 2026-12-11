// Kullanici adi kurallari (backend: ASP.NET Identity, Program.cs AllowedUserNameCharacters ile ayni):
// 3-30 karakter; harf (Turkce harfler dahil), rakam ve - . _ @ + ; bosluk yok.
const ALLOWED = /^[A-Za-z0-9çğıöşüÇĞİÖŞÜ\-._@+]+$/;

// Sorun varsa kullaniciya gosterilecek mesaji, yoksa null doner.
export function usernameProblem(name: string): string | null {
  if (name.length < 3) return 'Kullanıcı adı en az 3 karakter olmalı.';
  if (name.length > 30) return 'Kullanıcı adı en fazla 30 karakter olabilir.';
  if (!ALLOWED.test(name)) return 'Kullanıcı adında yalnızca harf, rakam ve - . _ @ + kullanılabilir; boşluk olamaz.';
  return null;
}
