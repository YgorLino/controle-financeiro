// src/app/core/services/month-state.service.ts
import { Injectable, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { format, isValid, parse, startOfMonth } from 'date-fns';
import { TransactionService } from './transaction.service';

/**
 * Mês selecionado, compartilhado entre Início, Movimentações e Recorrências
 * e refletido na URL como ?mes=AAAA-MM. O estado em memória continua sendo o
 * `currentMonth` do TransactionService.
 */
@Injectable({ providedIn: 'root' })
export class MonthStateService {
  private readonly router = inject(Router);
  private readonly transactions = inject(TransactionService);

  readonly month = this.transactions.currentMonth;

  /** Lê ?mes da rota (se houver), atualiza o estado e devolve o mês a exibir. */
  init(route: ActivatedRoute): Date {
    const fromUrl = this.parse(route.snapshot.queryParamMap.get('mes'));
    if (fromUrl) this.transactions.setCurrentMonth(fromUrl);
    const month = startOfMonth(this.transactions.currentMonth());
    this.writeUrl(route, month);
    return month;
  }

  /** Troca o mês e reflete na URL sem criar entrada nova no histórico. */
  set(date: Date, route: ActivatedRoute): void {
    const month = startOfMonth(date);
    this.transactions.setCurrentMonth(month);
    this.writeUrl(route, month);
  }

  /** Query param pronto para links entre telas. */
  queryParams(): { mes: string } {
    return { mes: format(this.transactions.currentMonth(), 'yyyy-MM') };
  }

  private writeUrl(route: ActivatedRoute, month: Date): void {
    const mes = format(month, 'yyyy-MM');
    if (route.snapshot.queryParamMap.get('mes') === mes) return;
    void this.router.navigate([], {
      relativeTo: route,
      queryParams: { mes },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
  }

  private parse(value: string | null): Date | null {
    if (!value || !/^\d{4}-\d{2}$/.test(value)) return null;
    const d = parse(value + '-01', 'yyyy-MM-dd', new Date());
    return isValid(d) ? startOfMonth(d) : null;
  }
}
