// src/app/core/services/lancamento-dialog.service.ts
import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Observable, of, switchMap, tap } from 'rxjs';
import {
  TransactionFormComponent, TransactionFormDialogData
} from '../../features/transactions/components/transaction-form/transaction-form.component';
import {
  QuickEntryComponent, QuickEntryDialogData, QuickEntryResult
} from '../../features/transactions/components/quick-entry/quick-entry.component';
import { LancamentosEventsService } from './lancamentos-events.service';

/** Abre o diálogo de novo lançamento/edição (bottom sheet no celular). */
@Injectable({ providedIn: 'root' })
export class LancamentoDialogService {
  private readonly dialog = inject(MatDialog);
  private readonly events = inject(LancamentosEventsService);

  private config(autoFocus: string) {
    const mobile = window.innerWidth < 768;
    return {
      width: mobile ? '100vw' : '560px',
      maxWidth: mobile ? '100vw' : '96vw',
      maxHeight: mobile ? '92vh' : '90vh',
      position: mobile ? { bottom: '0' } : undefined,
      panelClass: mobile ? ['mp-dialog', 'mp-sheet'] : ['mp-dialog'],
      autoFocus
    };
  }

  /** Formulário completo (vencimento, situação, repetição, observação). */
  open(data: TransactionFormDialogData): Observable<boolean | undefined> {
    const ref = this.dialog.open(TransactionFormComponent, { ...this.config('#lanc-valor'), data });
    return ref.afterClosed().pipe(tap(saved => { if (saved) this.events.changed(); }));
  }

  /**
   * Lançamento rápido: entrou/saiu, valor, conta e categoria. Fica como pago, na data de hoje.
   * Cada lançamento já avisa as telas na hora (dá para lançar vários seguidos).
   */
  openRapido(data: QuickEntryDialogData & { defaultMonth?: string } = {}): Observable<boolean | undefined> {
    const ref = this.dialog.open<QuickEntryComponent, QuickEntryDialogData, QuickEntryResult>(
      QuickEntryComponent, { ...this.config('#rapido-valor'), data }
    );
    return ref.afterClosed().pipe(
      switchMap(res => {
        if (res?.abrirCompleto) {
          return this.open({ defaultType: res.abrirCompleto.tipo, defaultMonth: data.defaultMonth });
        }
        return of((res?.salvos ?? 0) > 0);
      })
    );
  }
}
