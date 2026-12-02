// src/app/shared/components/summary-card/summary-card.component.ts
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MoneyComponent, MoneyType } from '../money/money.component';

/** Mini card de indicador (Início e Movimentações). */
@Component({
  selector: 'app-summary-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, RouterLink, MatIconModule, MoneyComponent],
  template: `
    @if (link()) {
      <a class="card" [routerLink]="link()" [queryParams]="queryParams()">
        <ng-container *ngTemplateOutlet="conteudo" />
      </a>
    } @else {
      <div class="card"><ng-container *ngTemplateOutlet="conteudo" /></div>
    }
    <ng-template #conteudo>
      <div class="topo">
        <span class="icone" aria-hidden="true"><mat-icon>{{ icon() }}</mat-icon></span>
        <span class="rotulo">{{ label() }}</span>
      </div>
      <app-money class="valor" [value]="value()" [type]="type()" [sign]="type() === 'entrada'" />
      @if (caption()) { <span class="legenda">{{ caption() }}</span> }
      @if (progress() !== null) {
        <span class="barra" role="presentation"><span [style.width.%]="progress()"></span></span>
      }
    </ng-template>
  `,
  styles: [`
    :host { display: block; min-width: 0; }
    .card {
      display: flex; flex-direction: column; gap: 6px; height: 100%;
      padding: var(--space-4) var(--space-4) var(--space-4);
      background: var(--superficie); border: 1px solid var(--borda);
      border-radius: var(--radius-lg); box-shadow: var(--shadow-card);
      color: var(--grafite); text-decoration: none;
      transition: border-color var(--dur) var(--ease), background-color var(--dur) var(--ease);
    }
    a.card:hover { border-color: var(--borda-forte); text-decoration: none; }
    .topo { display: flex; align-items: center; gap: var(--space-2); }
    .icone {
      width: 32px; height: 32px; border-radius: var(--radius-md);
      display: grid; place-items: center; background: var(--superficie-2); color: var(--aco); flex: none;
    }
    .rotulo { font-size: 13px; line-height: 18px; font-weight: 600; color: var(--aco); }
    .valor {
      font-family: var(--font-display); font-size: 24px; line-height: 1.1; font-weight: 700;
      letter-spacing: -0.01em; margin-top: 4px; overflow: hidden; text-overflow: ellipsis;
    }
    .legenda { font-size: 13px; line-height: 18px; color: var(--aco); }
    .barra { display: block; height: 4px; border-radius: var(--radius-pill); background: var(--superficie-2); overflow: hidden; margin-top: 4px; }
    .barra span { display: block; height: 100%; background: var(--verde); border-radius: inherit; }
    @media (max-width: 600px) { .valor { font-size: 20px; } }
  `]
})
export class SummaryCardComponent {
  readonly label = input.required<string>();
  readonly icon = input<string>('payments');
  readonly value = input<number>(0);
  readonly type = input<MoneyType>('neutro');
  readonly caption = input<string>('');
  /** 0–100, ou null para esconder a barra. */
  readonly progress = input<number | null>(null);
  readonly link = input<string | null>(null);
  readonly queryParams = input<Record<string, string> | null>(null);
}
