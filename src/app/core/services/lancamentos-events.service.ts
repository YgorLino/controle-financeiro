// src/app/core/services/lancamentos-events.service.ts
import { Injectable, signal } from '@angular/core';

/**
 * Avisa as telas abertas de que lançamentos mudaram fora delas
 * (ex.: "+ Novo lançamento" da barra lateral), para recarregarem os totais.
 */
@Injectable({ providedIn: 'root' })
export class LancamentosEventsService {
  private readonly _version = signal(0);
  readonly version = this._version.asReadonly();

  changed(): void {
    this._version.update(v => v + 1);
  }
}
