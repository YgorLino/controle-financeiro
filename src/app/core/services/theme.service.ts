// src/app/core/services/theme.service.ts
import { Injectable, signal, effect, inject } from '@angular/core';
import { DOCUMENT } from '@angular/common';

export type Theme = 'light' | 'dark' | 'system';

/**
 * Aplica o tema escolhido em Configurações (Claro/Escuro/Sistema).
 * Os tokens da marca reagem a `data-theme="dark"` no <html>.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly media = window.matchMedia('(prefers-color-scheme: dark)');
  private readonly _theme = signal<Theme>(this.getSavedTheme());
  private readonly _systemDark = signal(this.media.matches);
  private readonly _isDark = signal(false);

  readonly theme = this._theme.asReadonly();
  /** Tema efetivamente aplicado (resolve "Sistema"). */
  readonly isDark = this._isDark.asReadonly();

  constructor() {
    this.media.addEventListener('change', e => this._systemDark.set(e.matches));
    effect(() => {
      const theme = this._theme();
      const isDark = theme === 'dark' || (theme === 'system' && this._systemDark());
      this.applyTheme(isDark);
    }, { allowSignalWrites: true });
  }

  setTheme(theme: Theme): void {
    localStorage.setItem('cm-theme', theme);
    this._theme.set(theme);
  }

  private getSavedTheme(): Theme {
    return (localStorage.getItem('cm-theme') as Theme) ?? 'light';
  }

  private applyTheme(isDark: boolean): void {
    this._isDark.set(isDark);
    this.document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    // Classes legadas, usadas por estilos ainda não migrados (removidas na fase 6).
    const body = this.document.body;
    body.classList.toggle('dark-theme', isDark);
    body.classList.toggle('light-theme', !isDark);
  }
}
