// src/app/shared/components/month-selector/month-selector.component.ts
import {
  ChangeDetectionStrategy, Component, computed, input, output
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { addMonths, format, isEqual, startOfMonth, subMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale';

/**
 * Seletor de mês em pílula (‹ Dezembro 2026 ›). Usado em Início, Movimentações
 * e Recorrências; a sincronização com ?mes=AAAA-MM fica no MonthStateService.
 */
@Component({
  selector: 'app-month-selector',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, MatTooltipModule],
  templateUrl: './month-selector.component.html',
  styleUrl: './month-selector.component.scss'
})
export class MonthSelectorComponent {
  readonly currentDate = input<Date>(startOfMonth(new Date()));
  readonly monthChanged = output<Date>();

  private readonly month = computed(() => startOfMonth(this.currentDate()));

  readonly monthLabel = computed(() => {
    const label = format(this.month(), 'MMMM yyyy', { locale: ptBR });
    return label.charAt(0).toUpperCase() + label.slice(1);
  });

  readonly isCurrentMonth = computed(() => isEqual(this.month(), startOfMonth(new Date())));

  prev(): void { this.monthChanged.emit(subMonths(this.month(), 1)); }
  next(): void { this.monthChanged.emit(addMonths(this.month(), 1)); }
  goToToday(): void { this.monthChanged.emit(startOfMonth(new Date())); }
}
