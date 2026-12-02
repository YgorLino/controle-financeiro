// src/app/shared/components/status-chip/status-chip.component.ts
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { TransactionStatus, TransactionType } from '../../../core/models/transaction.model';
import { isOverdue } from '../../utils/date.utils';

type Visual = 'pago' | 'pendente' | 'atrasado' | 'cancelado';

/** Chip de status com ícone + texto (nunca só cor). */
@Component({
  selector: 'app-status-chip',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    <span [class]="'chip ' + classe()">
      <mat-icon aria-hidden="true">{{ icone() }}</mat-icon>{{ rotulo() }}
    </span>
  `,
  styles: [`:host { display: inline-flex; }`]
})
export class StatusChipComponent {
  readonly status = input.required<TransactionStatus>();
  readonly type = input<TransactionType>('expense');
  readonly dueDate = input<string | null | undefined>(null);

  readonly visual = computed<Visual>(() => {
    const s = this.status();
    if (s === 'cancelled') return 'cancelado';
    if (s === 'paid') return 'pago';
    if (s === 'overdue' || isOverdue(this.dueDate(), s)) return 'atrasado';
    return 'pendente';
  });

  readonly classe = computed(() => ({
    pago: 'chip-paid', pendente: 'chip-pending', atrasado: 'chip-overdue', cancelado: 'chip-cancelled'
  })[this.visual()]);

  readonly icone = computed(() => ({
    pago: 'check_circle', pendente: 'schedule', atrasado: 'error', cancelado: 'block'
  })[this.visual()]);

  readonly rotulo = computed(() => {
    const entrada = this.type() === 'income';
    switch (this.visual()) {
      case 'pago': return entrada ? 'Recebido' : 'Pago';
      case 'pendente': return entrada ? 'A receber' : 'Pendente';
      case 'atrasado': return 'Atrasado';
      default: return 'Cancelado';
    }
  });
}
