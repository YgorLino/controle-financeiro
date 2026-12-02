// src/app/shared/components/money/money.component.ts
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type MoneyType = 'entrada' | 'saida' | 'saldo' | 'neutro';

const formatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

/** Formata um valor em reais no padrão brasileiro, sem sinal (o sinal é tratado à parte). */
export function formatBRL(value: number): string {
  return formatter.format(Math.abs(value));
}

/**
 * Valor em R$ com sinal e cor da marca:
 * - entrada: "+R$ 10,00" em --entrada
 * - saida:   "−R$ 10,00" em --grafite (saída não é vermelha)
 * - saldo:   sem sinal se ≥ 0; "−R$" em --perigo se negativo
 * - neutro:  só o valor, na cor do texto
 */
@Component({
  selector: 'app-money',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `{{ texto() }}`,
  styles: [`
    :host {
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      color: inherit;
    }
    :host(.entrada) { color: var(--entrada); }
    :host(.saida) { color: var(--saida); }
    :host(.negativo) { color: var(--perigo); }
  `],
  host: {
    '[class.entrada]': "cor() === 'entrada'",
    '[class.saida]': "cor() === 'saida'",
    '[class.negativo]': "cor() === 'negativo'",
    '[attr.aria-label]': 'leitura()'
  }
})
export class MoneyComponent {
  readonly value = input<number | string | null | undefined>(0);
  readonly type = input<MoneyType>('neutro');
  /** Mostra "+"/"−" em entradas e saídas. */
  readonly sign = input<boolean>(true);
  /** Desliga a cor (útil sobre fundos coloridos). */
  readonly colored = input<boolean>(true);

  private readonly numero = computed(() => {
    const v = this.value();
    if (v === null || v === undefined || v === '') return 0;
    const n = typeof v === 'string' ? parseFloat(v) : v;
    return isNaN(n) ? 0 : n;
  });

  readonly cor = computed<'entrada' | 'saida' | 'negativo' | null>(() => {
    if (!this.colored()) return null;
    const n = this.numero();
    switch (this.type()) {
      case 'entrada': return 'entrada';
      case 'saida': return 'saida';
      case 'saldo': return n < 0 ? 'negativo' : null;
      default: return null;
    }
  });

  private readonly prefixo = computed(() => {
    const n = this.numero();
    switch (this.type()) {
      case 'entrada': return this.sign() ? '+' : '';
      case 'saida': return this.sign() ? '−' : '';
      default: return n < 0 ? '−' : '';
    }
  });

  readonly texto = computed(() => `${this.prefixo()}${formatBRL(this.numero())}`);

  readonly leitura = computed(() => {
    const valor = formatBRL(this.numero());
    switch (this.type()) {
      case 'entrada': return `entrada de ${valor}`;
      case 'saida': return `saída de ${valor}`;
      default: return this.numero() < 0 ? `negativo, ${valor}` : valor;
    }
  });
}
