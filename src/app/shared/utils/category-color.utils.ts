// src/app/shared/utils/category-color.utils.ts
// As categorias só exibem as 6 cores da marca (--cat-1…6). Cores antigas já
// salvas são mapeadas para a mais próxima apenas na exibição (sem migrar dados).

/** Valores do tema claro, usados como referência para o mapeamento. */
export const CATEGORY_PALETTE = [
  { token: 'var(--cat-1)', hex: '#0E7A4C', name: 'Verde' },
  { token: 'var(--cat-2)', hex: '#2F6690', name: 'Azul' },
  { token: 'var(--cat-3)', hex: '#C99A2E', name: 'Latão' },
  { token: 'var(--cat-4)', hex: '#B04A14', name: 'Cobre' },
  { token: 'var(--cat-5)', hex: '#7A4E7E', name: 'Ameixa' },
  { token: 'var(--cat-6)', hex: '#8A8178', name: 'Pedra' }
] as const;

function toRgb(color: string | null | undefined): [number, number, number] | null {
  if (!color) return null;
  let c = color.trim();
  if (/^#[0-9a-f]{3}$/i.test(c)) c = '#' + c.slice(1).split('').map(ch => ch + ch).join('');
  if (/^#[0-9a-f]{8}$/i.test(c)) c = c.slice(0, 7);
  if (!/^#[0-9a-f]{6}$/i.test(c)) return null;
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHsl([r, g, b]: [number, number, number]): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

const cache = new Map<string, number>();

/** Índice (0–5) da cor da marca mais próxima, comparando o matiz. */
export function categoryColorIndex(color: string | null | undefined): number {
  const key = (color ?? '').toLowerCase();
  const hit = cache.get(key);
  if (hit !== undefined) return hit;

  const exact = CATEGORY_PALETTE.findIndex(p => p.hex.toLowerCase() === key || p.token === color);
  if (exact >= 0) { cache.set(key, exact); return exact; }

  const rgb = toRgb(color);
  let idx = 5;
  if (rgb) {
    const [h, s] = toHsl(rgb);
    if (s >= 0.15) {
      let best = Infinity;
      CATEGORY_PALETTE.slice(0, 5).forEach((p, i) => {
        const [ph] = toHsl(toRgb(p.hex)!);
        const dh = Math.min(Math.abs(h - ph), 360 - Math.abs(h - ph));
        if (dh < best) { best = dh; idx = i; }
      });
    }
  }
  cache.set(key, idx);
  return idx;
}

/** Variável CSS da cor de categoria para exibição. */
export function categoryColor(color: string | null | undefined): string {
  return CATEGORY_PALETTE[categoryColorIndex(color)].token;
}

/** Fundo suave (14%) da cor de categoria. */
export function categoryTint(color: string | null | undefined): string {
  return `color-mix(in srgb, ${categoryColor(color)} 14%, transparent)`;
}
