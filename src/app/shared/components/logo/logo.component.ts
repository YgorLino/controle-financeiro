// src/app/shared/components/logo/logo.component.ts
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Assinatura do Meus Pregos: símbolo (cédula + prego) e, opcionalmente,
 * o texto "meus pregos". Abaixo de 24px usa o favicon simplificado.
 */
@Component({
  selector: 'app-logo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <img
      class="simbolo"
      [src]="src()"
      [width]="size()"
      [height]="size()"
      [attr.alt]="wordmark() ? '' : 'Meus Pregos'"
      [attr.aria-hidden]="wordmark() ? 'true' : null"
      decoding="async" />
    @if (wordmark()) {
      <span class="assinatura" [style.font-size.px]="fontSize()">meus pregos</span>
    }
  `,
  styles: [`
    :host {
      display: inline-flex;
      align-items: center;
      gap: var(--logo-gap, 8px);
      line-height: 1;
      color: var(--grafite);
      vertical-align: middle;
    }
    :host(.escuro) { color: var(--ferro-titulo); }
    .simbolo { display: block; flex: none; }
    .assinatura {
      font-family: var(--font-display);
      font-weight: 800;
      letter-spacing: -0.03em;
      white-space: nowrap;
      color: inherit;
      /* recentra opticamente pela altura do x */
      padding-bottom: .06em;
    }
  `],
  host: {
    '[class.escuro]': "variant() === 'escuro'",
    '[attr.role]': "wordmark() ? 'img' : null",
    '[attr.aria-label]': "wordmark() ? 'Meus Pregos' : null"
  }
})
export class LogoComponent {
  /** 'claro' para fundo claro (prego grafite), 'escuro' para ferro (prego claro). */
  readonly variant = input<'claro' | 'escuro'>('claro');
  /** Altura do símbolo em px. */
  readonly size = input<number>(32);
  /** Mostra o texto "meus pregos" ao lado do símbolo. */
  readonly wordmark = input<boolean>(true);

  readonly src = computed(() => {
    if (this.size() < 24) return '/assets/brand/meuspregos-favicon.svg';
    return this.variant() === 'escuro'
      ? '/assets/brand/meuspregos-simbolo-escuro.svg'
      : '/assets/brand/meuspregos-simbolo.svg';
  });

  /** Texto proporcional ao símbolo (o símbolo fica ≈1,4× a altura do x visível). */
  readonly fontSize = computed(() => Math.round(this.size() * 0.62));
}
