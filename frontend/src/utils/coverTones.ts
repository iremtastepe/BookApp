// Kapaktan sirt renkleri. Gercek kitaplarda kapak cildin etrafindan dolanir; bu yuzden sirt rengi kapagin
// SOL KENARINDAN alinir (sol ceyrek 3 kat agirlikli), vurgu rengi kapagin genelinden. Kapagin rengi korunur:
// okunurluk zemini koyulastirarak degil, yazi rengini secerek saglanir. Kapaktaki hicbir yazi veya gorsel
// parcasi sirta tasinmaz; sirtta yalnizca kitabin kendi adi ve yazari yazar.
//
// Sonuc kapak adresine gore cihazda saklanir; her kapak bir kez hesaplanir, sonraki acilislarda sirt hep ayni
// gorunur. Kapak yuklenemezse, cok kucukse, tek duz renkse (yer tutucu gorsel) veya cozulemezse 'none' doner
// ve sirt Lunera'nin kapaksiz kitap tasarimlarina duser.

import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { inflate } from 'pako';

export type CoverTone = {
  background: string;
  text: string;
  accent: string; // ince seritler icin
  label: boolean; // zemin ile hicbir yazi rengi yeterli kontrast vermiyorsa baslik acik bir etiket uzerine yazilir
};

// undefined: henuz hesaplanmadi; 'none': kapak kullanilamaz.
export type ToneState = CoverTone | 'none' | undefined;

const CACHE_VERSION = 2;
const SAMPLE_WIDTH = 16;
const SAMPLE_HEIGHT = 24;
const MIN_COVER_SIZE = 40;
const CONCURRENCY = 2;

const LIGHT_TEXT = '#F6EDDD';
const DARK_TEXT = '#2B1A16';

const tones = new Map<string, CoverTone | 'none'>();
const listeners = new Set<() => void>();
const queued = new Set<string>();
const queue: string[] = [];
let running = 0;
let version = 0;
let cacheLoaded: Promise<void> | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function cacheFile(): File | null {
  try {
    return new File(Paths.cache, 'lunera-cover-tones.json');
  } catch {
    return null; // web'de dosya sistemi yok: yalnizca bellekte tutulur
  }
}

function loadCache(): Promise<void> {
  cacheLoaded ??= (async () => {
    try {
      const file = cacheFile();
      if (!file?.exists) return;
      const parsed = JSON.parse(await file.text());
      if (parsed?.v !== CACHE_VERSION || typeof parsed.tones !== 'object') return;
      for (const [key, value] of Object.entries(parsed.tones)) {
        if (!tones.has(key)) tones.set(key, value as CoverTone | 'none');
      }
      notify();
    } catch {}
  })();
  return cacheLoaded;
}

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      const file = cacheFile();
      if (!file) return;
      if (!file.exists) file.create();
      void file.write(JSON.stringify({ v: CACHE_VERSION, tones: Object.fromEntries(tones) })).catch(() => {});
    } catch {}
  }, 1500);
}

function notify() {
  version++;
  for (const listener of listeners) listener();
}

export function subscribeTones(listener: () => void): () => void {
  listeners.add(listener);
  void loadCache();
  return () => listeners.delete(listener);
}

export const tonesVersion = () => version;

export function getTone(source: string | null): ToneState {
  if (source === null) return 'none';
  return tones.get(source);
}

// Hesaplanmamis kapagi kuyruga ekler (ayni anda en fazla CONCURRENCY kapak islenir).
export function requestTone(source: string) {
  if (tones.has(source) || queued.has(source)) return;
  queued.add(source);
  queue.push(source);
  void pump();
}

async function pump() {
  await loadCache();
  while (running < CONCURRENCY && queue.length > 0) {
    const source = queue.shift()!;
    if (tones.has(source)) {
      queued.delete(source);
      continue;
    }
    running++;
    void extractTone(source)
      .then((tone) => tones.set(source, tone ?? 'none'))
      .catch(() => tones.set(source, 'none'))
      .finally(() => {
        running--;
        queued.delete(source);
        notify();
        scheduleSave();
        void pump();
      });
  }
}

async function extractTone(source: string): Promise<CoverTone | null> {
  const original = await ImageManipulator.manipulate(source, { maxWidth: 360, maxHeight: 540 }).renderAsync();
  const { width, height } = original;
  if (width < MIN_COVER_SIZE || height < MIN_COVER_SIZE) return null;

  const small = await ImageManipulator.manipulate(original)
    .resize({ width: SAMPLE_WIDTH, height: SAMPLE_HEIGHT })
    .renderAsync();
  const saved = await small.saveAsync({ format: SaveFormat.PNG, base64: true });
  original.release?.();
  small.release?.();
  if (!saved.base64) return null;

  const image = decodePng(saved.base64);
  if (image === null || image.pixels.length === 0) return null;
  return toneFromImage(image);
}

// ---- PNG cozme (yalnizca 8 bit RGB / RGBA, manipulator'un urettigi bicim) ----

type Rgb = [number, number, number];
export type DecodedImage = { width: number; pixels: (Rgb | null)[] }; // satir satir; saydam piksel null

function base64ToBytes(base64: string): Uint8Array {
  const binary = globalThis.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function decodePng(base64: string): DecodedImage | null {
  const bytes = base64ToBytes(base64);
  const view = new DataView(bytes.buffer);
  let offset = 8; // PNG imzasi
  let width = 0;
  let height = 0;
  let channels = 0;
  const idat: Uint8Array[] = [];

  while (offset + 8 <= bytes.length) {
    const length = view.getUint32(offset);
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
    const data = bytes.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = view.getUint32(offset + 8);
      height = view.getUint32(offset + 12);
      const bitDepth = data[8];
      const colorType = data[9];
      if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6)) return null;
      channels = colorType === 6 ? 4 : 3;
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') {
      break;
    }
    offset += 12 + length;
  }
  if (channels === 0 || idat.length === 0) return null;

  const joined = new Uint8Array(idat.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of idat) {
    joined.set(part, at);
    at += part.length;
  }
  const raw = inflate(joined);

  const stride = width * channels;
  const out = new Uint8Array(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? out[y * stride + x - channels] : 0;
      const up = y > 0 ? out[(y - 1) * stride + x] : 0;
      const upLeft = y > 0 && x >= channels ? out[(y - 1) * stride + x - channels] : 0;
      let value = row[x];
      if (filter === 1) value += left;
      else if (filter === 2) value += up;
      else if (filter === 3) value += Math.floor((left + up) / 2);
      else if (filter === 4) {
        const p = left + up - upLeft;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - upLeft);
        value += pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
      }
      out[y * stride + x] = value & 0xff;
    }
  }

  const pixels: (Rgb | null)[] = [];
  for (let i = 0; i < out.length; i += channels) {
    pixels.push(channels === 4 && out[i + 3] < 128 ? null : [out[i], out[i + 1], out[i + 2]]);
  }
  return { width, pixels };
}

// ---- Renk secimi ----

function luminance([r, g, b]: Rgb): number {
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrast(a: Rgb, b: Rgb): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function saturation([r, g, b]: Rgb): number {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return max === 0 ? 0 : (max - min) / max;
}

const distance = (a: Rgb, b: Rgb) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const toHex = ([r, g, b]: Rgb) =>
  `#${[r, g, b].map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0')).join('')}`;

const scale = ([r, g, b]: Rgb, factor: number): Rgb => [r * factor, g * factor, b * factor];
const towardWhite = ([r, g, b]: Rgb, t: number): Rgb => [r + (255 - r) * t, g + (255 - g) * t, b + (255 - b) * t];

const towardBlack = (c: Rgb, t: number): Rgb => scale(c, 1 - t);

export function toneFromImage({ width, pixels }: DecodedImage): CoverTone | null {
  const visible: { pixel: Rgb; weight: number }[] = [];
  pixels.forEach((pixel, index) => {
    if (pixel === null) return;
    const x = index % width;
    visible.push({ pixel, weight: x < width / 4 ? 3 : 1 });
  });
  if (visible.length < 8) return null;

  // Tek duz renkli gorsel (kaynaklarin "kapak yok" yer tutuculari): gercek kapak sayilmaz.
  const mean: Rgb = [0, 0, 0];
  for (const { pixel } of visible) for (let c = 0; c < 3; c++) mean[c] += pixel[c] / visible.length;
  const spread = Math.sqrt(visible.reduce((sum, { pixel }) => sum + distance(pixel, mean) ** 2, 0) / visible.length);
  if (spread < 8) return null;

  // Baskin renk: kanal basina 4 bitlik kutular, sol kenar agirlikli; en agir kutunun ortalamasi.
  const buckets = new Map<number, { weight: number; sum: Rgb }>();
  for (const { pixel, weight } of visible) {
    const key = ((pixel[0] >> 4) << 8) | ((pixel[1] >> 4) << 4) | (pixel[2] >> 4);
    const bucket = buckets.get(key) ?? { weight: 0, sum: [0, 0, 0] };
    bucket.weight += weight;
    bucket.sum = [bucket.sum[0] + pixel[0] * weight, bucket.sum[1] + pixel[1] * weight, bucket.sum[2] + pixel[2] * weight];
    buckets.set(key, bucket);
  }
  // Komsu kutulari birlestir: ayni rengin tonlari tek renk sayilsin.
  const top = [...buckets.values()].sort((a, b) => b.weight - a.weight)[0];
  const seed = scale(top.sum, 1 / top.weight);
  let weight = 0;
  let sum: Rgb = [0, 0, 0];
  for (const { pixel, weight: w } of visible) {
    if (distance(pixel, seed) <= 40) {
      weight += w;
      sum = [sum[0] + pixel[0] * w, sum[1] + pixel[1] * w, sum[2] + pixel[2] * w];
    }
  }
  let background: Rgb = scale(sum, 1 / weight);

  // Yazi rengi: krem veya koyu murekkep, hangisi daha okunakliysa. Zemin en fazla iki kucuk adim kaydirilir
  // (kapagin rengi taninir kalir); yine de 4.5:1'e ulasmazsa baslik acik bir etiket uzerine yazilir.
  const light = hexToRgb(LIGHT_TEXT);
  const dark = hexToRgb(DARK_TEXT);
  const useLight = contrast(background, light) >= contrast(background, dark);
  for (let step = 0; step < 2 && contrast(background, useLight ? light : dark) < 4.5; step++) {
    background = useLight ? towardBlack(background, 0.1) : towardWhite(background, 0.12);
  }
  const text = useLight ? LIGHT_TEXT : DARK_TEXT;
  const label = contrast(background, useLight ? light : dark) < 4.5;

  // Vurgu: zeminden belirgin bicimde ayrisan, kapakta yer kaplayan doygun bir renk; yoksa yazi rengi.
  let accent: Rgb | null = null;
  let best = 0;
  for (const { pixel } of visible) {
    const sat = saturation(pixel);
    const away = distance(pixel, background);
    if (sat > 0.3 && away > 80 && sat * away > best) {
      best = sat * away;
      accent = pixel;
    }
  }
  const accentHex = accent !== null && contrast(accent, background) >= 1.8 ? toHex(accent) : text;

  return { background: toHex(background), text, accent: accentHex, label };
}
