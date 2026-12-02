// src/app/shared/utils/css-tokens.ts
/** Lê o valor atual de um token CSS (ex.: '--verde'), para bibliotecas que não aceitam var(). */
export function cssToken(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** Resolve "var(--cat-1)" ou "--cat-1" para a cor atual. */
export function resolveColor(value: string): string {
  const m = /^var\((--[a-z0-9-]+)\)$/i.exec(value.trim());
  if (m) return cssToken(m[1]);
  if (value.startsWith('--')) return cssToken(value);
  return value;
}

/** Aplica transparência a uma cor #rrggbb. */
export function withAlpha(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(h)) return hex;
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
