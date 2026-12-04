// src/app/core/services/install.service.ts
import { Injectable, computed, signal } from '@angular/core';

/** Evento que o Chrome/Edge/Samsung Internet disparam quando o site pode ser instalado. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

declare global {
  interface Window {
    /** Guardado pelo script do index.html caso o evento chegue antes do Angular subir. */
    __mpInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

export type Plataforma = 'ios' | 'android' | 'desktop';

const CHAVE_AVISO = 'mp-instalar-dispensado';

/**
 * Instalar o Meus Pregos na tela inicial (PWA).
 * Android/computador: usa o pedido de instalação do próprio navegador.
 * iPhone: o Safari não tem esse pedido, então mostramos o passo a passo.
 */
@Injectable({ providedIn: 'root' })
export class InstallService {
  private readonly pedido = signal<BeforeInstallPromptEvent | null>(window.__mpInstallPrompt ?? null);
  private readonly _instalado = signal(this.rodandoComoApp());
  private readonly _avisoDispensado = signal(this.lerDispensado());

  readonly plataforma: Plataforma = this.detectarPlataforma();
  readonly instalado = this._instalado.asReadonly();
  /** O navegador oferece o pedido de instalação de um toque. */
  readonly temPedidoNativo = computed(() => this.pedido() !== null);
  /** Mostra a opção "Instalar app" (menus). */
  readonly podeInstalar = computed(() => !this._instalado());
  /** Mostra o convite no painel: só no celular, fora do app e se a pessoa não dispensou. */
  readonly mostrarConvite = computed(() =>
    !this._instalado() && !this._avisoDispensado() &&
    (this.plataforma === 'ios' || (this.plataforma === 'android' && this.pedido() !== null))
  );

  constructor() {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.pedido.set(e as BeforeInstallPromptEvent);
    });
    window.addEventListener('appinstalled', () => {
      this.pedido.set(null);
      this._instalado.set(true);
    });
    window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change', (e) => {
      if (e.matches) this._instalado.set(true);
    });
  }

  /** Abre o pedido nativo. Devolve false quando não há pedido (aí a tela mostra o passo a passo). */
  async pedirInstalacao(): Promise<boolean> {
    const pedido = this.pedido();
    if (!pedido) return false;
    await pedido.prompt();
    const { outcome } = await pedido.userChoice;
    // O evento só pode ser usado uma vez.
    this.pedido.set(null);
    window.__mpInstallPrompt = null;
    if (outcome === 'accepted') this._instalado.set(true);
    return true;
  }

  dispensarConvite(): void {
    this._avisoDispensado.set(true);
    try { localStorage.setItem(CHAVE_AVISO, '1'); } catch { /* modo privado */ }
  }

  private rodandoComoApp(): boolean {
    return window.matchMedia?.('(display-mode: standalone)').matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  }

  private detectarPlataforma(): Plataforma {
    const ua = navigator.userAgent;
    // iPad com iPadOS se apresenta como Mac; a tela de toque denuncia.
    if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
    if (/android/i.test(ua)) return 'android';
    return 'desktop';
  }

  private lerDispensado(): boolean {
    try { return localStorage.getItem(CHAVE_AVISO) === '1'; } catch { return false; }
  }
}
