// src/app/core/services/lancamento-dialog.service.ts
import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Observable, tap } from 'rxjs';
import {
  TransactionFormComponent, TransactionFormDialogData
} from '../../features/transactions/components/transaction-form/transaction-form.component';
import { LancamentosEventsService } from './lancamentos-events.service';

/** Abre o diálogo de novo lançamento/edição (bottom sheet no celular). */
@Injectable({ providedIn: 'root' })
export class LancamentoDialogService {
  private readonly dialog = inject(MatDialog);
  private readonly events = inject(LancamentosEventsService);

  open(data: TransactionFormDialogData): Observable<boolean | undefined> {
    const mobile = window.innerWidth < 768;
    const ref = this.dialog.open(TransactionFormComponent, {
      data,
      width: mobile ? '100vw' : '560px',
      maxWidth: mobile ? '100vw' : '96vw',
      maxHeight: mobile ? '92vh' : '90vh',
      position: mobile ? { bottom: '0' } : undefined,
      panelClass: mobile ? ['mp-dialog', 'mp-sheet'] : ['mp-dialog'],
      autoFocus: '#lanc-valor'
    });
    return ref.afterClosed().pipe(tap(saved => { if (saved) this.events.changed(); }));
  }
}
