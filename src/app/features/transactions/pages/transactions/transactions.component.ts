// src/app/features/transactions/pages/transactions/transactions.component.ts
import {
  Component, ChangeDetectionStrategy, OnInit, inject,
  signal, computed, effect, untracked, HostListener, DestroyRef
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDividerModule } from '@angular/material/divider';
import { TransactionService } from '../../../../core/services/transaction.service';
import { CategoryService } from '../../../../core/services/category.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { MonthStateService } from '../../../../core/services/month-state.service';
import { LancamentoDialogService } from '../../../../core/services/lancamento-dialog.service';
import { LancamentosEventsService } from '../../../../core/services/lancamentos-events.service';
import { Transaction, TransactionType, DashboardSummary } from '../../../../core/models/transaction.model';
import { MonthSelectorComponent } from '../../../../shared/components/month-selector/month-selector.component';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state.component';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog.component';
import { AmortizationDialogComponent } from '../../../../shared/components/amortization-dialog/amortization-dialog.component';
import { MoneyComponent, formatBRL } from '../../../../shared/components/money/money.component';
import { SummaryCardComponent } from '../../../../shared/components/summary-card/summary-card.component';
import { StatusChipComponent } from '../../../../shared/components/status-chip/status-chip.component';
import { exportTransactionsToCsv } from '../../../../shared/utils/csv-export.utils';
import { isOverdue, formatDayMonth } from '../../../../shared/utils/date.utils';
import { sortTransactionsForDisplay } from '../../../../shared/utils/transaction-order.utils';
import { categoryColor } from '../../../../shared/utils/category-color.utils';
import { AccountService } from '../../../../core/services/account.service';
import { format } from 'date-fns';

type FiltroTipo = '' | 'entrada' | 'saida';
type FiltroStatus = '' | 'pago' | 'pendente' | 'atrasado' | 'cancelado';
type Ordem = { campo: 'padrao' | 'descricao' | 'categoria' | 'vencimento' | 'status' | 'valor'; dir: 1 | -1 };

const PARCELA = /\s*\((\d+)\/(\d+)\)\s*$/;

@Component({
  selector: 'app-transactions',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatButtonModule, MatIconModule, MatMenuModule, MatDialogModule,
    MatTooltipModule, MatCheckboxModule, MatDividerModule,
    MonthSelectorComponent, EmptyStateComponent, MoneyComponent,
    SummaryCardComponent, StatusChipComponent
  ],
  templateUrl: './transactions.component.html',
  styleUrl: './transactions.component.scss'
})
export class TransactionsComponent implements OnInit {
  readonly transactionService = inject(TransactionService);
  readonly categoryService = inject(CategoryService);
  private readonly notify = inject(NotificationService);
  private readonly dialog = inject(MatDialog);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly monthState = inject(MonthStateService);
  private readonly lancamento = inject(LancamentoDialogService);
  private readonly events = inject(LancamentosEventsService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly accountService = inject(AccountService);
  readonly contas = this.accountService.accounts;

  readonly loading = signal(false);
  readonly currentMonthDate = signal(this.monthState.month());
  readonly isMobile = signal(window.innerWidth < 768);
  readonly summary = signal<DashboardSummary | null>(null);

  // ── Filtros (espelhados na URL) ───────────────────────────────────────
  readonly busca = signal('');
  readonly tipo = signal<FiltroTipo>('');
  readonly status = signal<FiltroStatus>('');
  readonly categorias = signal<ReadonlySet<string>>(new Set());
  /** '' = todas; 'sem' = lançamentos sem conta; senão, o id da conta. */
  readonly conta = signal<string>('');
  readonly ordem = signal<Ordem>({ campo: 'padrao', dir: 1 });
  readonly selecionados = signal<ReadonlySet<string>>(new Set());
  readonly processando = signal<string | null>(null);

  readonly categoryColor = categoryColor;
  readonly formatDayMonth = formatDayMonth;
  readonly formatBRL = formatBRL;

  readonly temFiltro = computed(() =>
    !!this.busca() || !!this.tipo() || !!this.status() || this.categorias().size > 0 || !!this.conta());

  readonly rotuloConta = computed(() => {
    const c = this.conta();
    if (!c) return 'Conta';
    if (c === 'sem') return 'Sem conta';
    return this.accountService.getById(c)?.name ?? 'Conta';
  });

  readonly categoriasDisponiveis = computed(() => {
    const t = this.tipo();
    const all = this.categoryService.categories();
    if (t === 'entrada') return all.filter(c => c.transaction_type !== 'expense');
    if (t === 'saida') return all.filter(c => c.transaction_type !== 'income');
    return all;
  });

  readonly rotuloStatus = computed(() => ({
    '': 'Status', pago: 'Pagos', pendente: 'Em aberto', atrasado: 'Atrasados', cancelado: 'Cancelados'
  })[this.status()]);

  readonly rotuloCategorias = computed(() => {
    const n = this.categorias().size;
    if (n === 0) return 'Categoria';
    if (n === 1) {
      const id = [...this.categorias()][0];
      return this.categoryService.categories().find(c => c.id === id)?.name ?? '1 categoria';
    }
    return `${n} categorias`;
  });

  constructor() {
    let primeira = true;
    effect(() => {
      this.events.version();
      if (primeira) { primeira = false; return; }
      untracked(() => void this.refreshTransactionsAndSummary().catch(() => undefined));
    });
  }

  @HostListener('window:resize')
  onResize(): void {
    this.isMobile.set(window.innerWidth < 768);
  }

  private isLate(t: Transaction): boolean {
    return t.status === 'overdue' || isOverdue(t.due_date, t.status);
  }

  readonly filteredTransactions = computed(() => {
    const busca = this.normalizar(this.busca());
    const tipo = this.tipo();
    const status = this.status();
    const cats = this.categorias();
    const conta = this.conta();

    const filtered = this.transactionService.transactions().filter(t => {
      if (busca && !this.normalizar(t.description).includes(busca)) return false;
      if (tipo === 'entrada' && t.transaction_type !== 'income') return false;
      if (tipo === 'saida' && t.transaction_type !== 'expense') return false;
      if (cats.size && !cats.has(t.category_id ?? '')) return false;
      if (conta === 'sem' && t.account_id) return false;
      if (conta && conta !== 'sem' && t.account_id !== conta) return false;
      if (status === 'pago' && t.status !== 'paid') return false;
      if (status === 'pendente' && (t.status === 'paid' || t.status === 'cancelled')) return false;
      if (status === 'atrasado' && !this.isLate(t)) return false;
      if (status === 'cancelado' && t.status !== 'cancelled') return false;
      return true;
    });

    const { campo, dir } = this.ordem();
    if (campo === 'padrao') return sortTransactionsForDisplay(filtered);
    const valor = (t: Transaction): string | number => {
      switch (campo) {
        case 'descricao': return this.normalizar(t.description);
        case 'categoria': return this.normalizar(t.category?.name ?? '');
        case 'vencimento': return t.due_date ?? '9999';
        case 'status': return this.isLate(t) ? 0 : t.status === 'pending' ? 1 : t.status === 'paid' ? 2 : 3;
        default: return (t.transaction_type === 'income' ? 1 : -1) * Number(t.amount);
      }
    };
    return [...filtered].sort((a, b) => {
      const va = valor(a), vb = valor(b);
      return (va < vb ? -1 : va > vb ? 1 : 0) * dir;
    });
  });

  // ── Resumo (competência: lançamentos do mês, respeitando o filtro) ────
  private pendente(tipo: TransactionType): number {
    return this.filteredTransactions()
      .filter(t => t.transaction_type === tipo && t.status !== 'paid' && t.status !== 'cancelled')
      .reduce((sum, t) => sum + Number(t.amount), 0);
  }
  private pago(tipo: TransactionType): number {
    return this.filteredTransactions()
      .filter(t => t.transaction_type === tipo && t.status === 'paid')
      .reduce((sum, t) => sum + Number(t.amount), 0);
  }
  readonly realizedIncome = computed(() => this.pago('income'));
  readonly realizedExpense = computed(() => this.pago('expense'));
  readonly totalIncome = computed(() => this.realizedIncome() + this.pendente('income'));
  readonly totalExpense = computed(() => this.realizedExpense() + this.pendente('expense'));
  readonly projectedBalance = computed(() => this.totalIncome() - this.totalExpense());
  readonly realizedBalance = computed(() => this.realizedIncome() - this.realizedExpense());

  // ── Seleção em lote ───────────────────────────────────────────────────
  readonly todosSelecionados = computed(() => {
    const lista = this.filteredTransactions();
    return lista.length > 0 && lista.every(t => this.selecionados().has(t.id));
  });
  readonly algunsSelecionados = computed(() => this.selecionados().size > 0 && !this.todosSelecionados());

  alternarSelecao(id: string): void {
    const s = new Set(this.selecionados());
    s.has(id) ? s.delete(id) : s.add(id);
    this.selecionados.set(s);
  }

  alternarTodos(): void {
    this.selecionados.set(this.todosSelecionados() ? new Set() : new Set(this.filteredTransactions().map(t => t.id)));
  }

  limparSelecao(): void { this.selecionados.set(new Set()); }

  // ── Ciclo de vida ─────────────────────────────────────────────────────
  async ngOnInit(): Promise<void> {
    this.lerFiltrosDaUrl();
    this.currentMonthDate.set(this.monthState.init(this.route));
    await this.loadData();

    // Abrir o formulário via ?new=income|expense (mantido)
    this.route.queryParams.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      if (params['new']) this.openForm(params['new'] as TransactionType);
    });
  }

  async onMonthChanged(date: Date): Promise<void> {
    this.monthState.set(date, this.route);
    this.currentMonthDate.set(this.monthState.month());
    this.limparSelecao();
    await this.loadData();
  }

  private lerFiltrosDaUrl(): void {
    const q = this.route.snapshot.queryParamMap;
    this.busca.set(q.get('busca') ?? '');
    const tipo = q.get('tipo');
    this.tipo.set(tipo === 'entrada' || tipo === 'saida' ? tipo : '');
    const st = q.get('status') as FiltroStatus | null;
    this.status.set(st && ['pago', 'pendente', 'atrasado', 'cancelado'].includes(st) ? st : '');
    const cat = q.get('cat');
    this.categorias.set(new Set(cat ? cat.split(',').filter(Boolean) : []));
    this.conta.set(q.get('conta') ?? '');
  }

  private escreverFiltrosNaUrl(): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      replaceUrl: true,
      queryParamsHandling: 'merge',
      queryParams: {
        busca: this.busca() || null,
        tipo: this.tipo() || null,
        status: this.status() || null,
        cat: this.categorias().size ? [...this.categorias()].join(',') : null,
        conta: this.conta() || null
      }
    });
  }

  private buscaTimer: ReturnType<typeof setTimeout> | null = null;
  onBusca(valor: string): void {
    this.busca.set(valor);
    if (this.buscaTimer) clearTimeout(this.buscaTimer);
    this.buscaTimer = setTimeout(() => this.escreverFiltrosNaUrl(), 300);
  }

  setTipo(t: FiltroTipo): void { this.tipo.set(t); this.escreverFiltrosNaUrl(); }
  setStatus(s: FiltroStatus): void { this.status.set(s); this.escreverFiltrosNaUrl(); }
  setConta(c: string): void { this.conta.set(c); this.escreverFiltrosNaUrl(); }

  alternarCategoria(id: string): void {
    const s = new Set(this.categorias());
    s.has(id) ? s.delete(id) : s.add(id);
    this.categorias.set(s);
    this.escreverFiltrosNaUrl();
  }

  limparFiltros(): void {
    this.busca.set(''); this.tipo.set(''); this.status.set(''); this.categorias.set(new Set()); this.conta.set('');
    this.escreverFiltrosNaUrl();
  }

  ordenarPor(campo: Ordem['campo']): void {
    const atual = this.ordem();
    if (atual.campo !== campo) this.ordem.set({ campo, dir: 1 });
    else if (atual.dir === 1) this.ordem.set({ campo, dir: -1 });
    else this.ordem.set({ campo: 'padrao', dir: 1 });
  }

  ariaSort(campo: Ordem['campo']): 'ascending' | 'descending' | 'none' {
    const o = this.ordem();
    return o.campo !== campo ? 'none' : o.dir === 1 ? 'ascending' : 'descending';
  }

  // ── Dados ─────────────────────────────────────────────────────────────
  private async loadData(): Promise<void> {
    this.loading.set(true);
    try {
      const monthStr = this.transactionService.getReferenceMonthString(this.currentMonthDate());
      const [, , s] = await Promise.all([
        this.transactionService.loadTransactions(monthStr),
        this.categoryService.loadCategories(),
        this.transactionService.getDashboardSummary(monthStr),
        this.accountService.loadAccounts().catch(() => undefined)
      ]);
      this.summary.set(s);
    } catch {
      this.notify.error('Não foi possível carregar as movimentações. Atualize a página.');
    } finally {
      this.loading.set(false);
    }
  }

  openForm(defaultType?: TransactionType, transaction?: Transaction): void {
    this.lancamento.open({
      transaction,
      defaultType,
      defaultMonth: this.transactionService.getReferenceMonthString(this.currentMonthDate())
    }).subscribe();
  }

  confirmDelete(t: Transaction): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Excluir lançamento?',
        message: `"${t.description}" será excluído. Essa ação não pode ser desfeita.`,
        confirmLabel: 'Excluir',
        danger: true
      }
    });
    ref.afterClosed().subscribe(async confirmed => {
      if (!confirmed) return;
      try {
        await this.transactionService.deleteTransaction(t.id);
        this.notify.success('Lançamento excluído.');
        await this.refreshAfterMutation();
      } catch {
        this.notify.error('Não foi possível excluir. Tente de novo.');
      }
    });
  }

  private async refreshTransactionsAndSummary(): Promise<void> {
    const monthStr = this.transactionService.getReferenceMonthString(this.currentMonthDate());
    const [, summary] = await Promise.all([
      this.transactionService.loadTransactions(monthStr),
      this.transactionService.getDashboardSummary(monthStr)
    ]);
    this.summary.set(summary);
  }

  private async refreshAfterMutation(reloadTransactions = false): Promise<void> {
    try {
      if (reloadTransactions) await this.refreshTransactionsAndSummary();
      else await this.refreshSummary();
    } catch {
      this.notify.error('A alteração foi salva, mas os totais não atualizaram. Atualize a página.');
    }
  }

  private async refreshSummary(): Promise<void> {
    const monthStr = this.transactionService.getReferenceMonthString(this.currentMonthDate());
    this.summary.set(await this.transactionService.getDashboardSummary(monthStr));
  }

  togglePago(t: Transaction): void {
    if (t.status === 'paid') void this.markAsPending(t);
    else void this.markAsPaid(t);
  }

  async markAsPaid(t: Transaction): Promise<void> {
    const anterior = t.status;
    try {
      if (t.recurring_transaction_id) {
        const future = await this.transactionService.getFuturePendingInstallments(
          t.recurring_transaction_id,
          t.reference_month
        );

        if (future.length > 0) {
          const ref = this.dialog.open(AmortizationDialogComponent, {
            width: '480px', maxWidth: '96vw', panelClass: 'mp-dialog',
            data: { currentTransaction: t, futureTransactions: future }
          });

          ref.afterClosed().subscribe(async (result: any) => {
            if (!result) return;
            try {
              await this.transactionService.updateStatus(t.id, 'paid');
              if (result.amortizeCount > 0) {
                const idsToAmortize = future.slice(0, result.amortizeCount).map(f => f.id);
                await this.transactionService.amortizeInstallments(idsToAmortize);
              }
              await this.refreshSummary();
              this.notify.success(result.amortizeCount > 0
                ? 'Pagamento e amortização registrados.'
                : `"${t.description}" marcada como paga.`);
            } catch {
              this.notify.error('Não foi possível registrar o pagamento. Tente de novo.');
            }
          });
          return;
        }
      }

      this.processando.set(t.id);
      await this.transactionService.updateStatus(t.id, 'paid');
      await this.refreshSummary();
      this.notify.withUndo(`"${t.description}" marcada como ${t.transaction_type === 'income' ? 'recebida' : 'paga'}.`, async () => {
        try {
          await this.transactionService.updateStatus(t.id, anterior);
          await this.refreshSummary();
        } catch {
          this.notify.error('Não foi possível desfazer. Edite o lançamento.');
        }
      });
    } catch {
      this.notify.error('Não foi possível atualizar o status. Tente de novo.');
    } finally {
      this.processando.set(null);
    }
  }

  async markAsPending(t: Transaction): Promise<void> {
    this.processando.set(t.id);
    try {
      await this.transactionService.updateStatus(t.id, 'pending');
      await this.refreshSummary();
      this.notify.withUndo(`"${t.description}" voltou para pendente.`, async () => {
        try {
          await this.transactionService.updateStatus(t.id, 'paid', t.payment_date);
          await this.refreshSummary();
        } catch {
          this.notify.error('Não foi possível desfazer. Edite o lançamento.');
        }
      });
    } catch {
      this.notify.error('Não foi possível atualizar o status. Tente de novo.');
    } finally {
      this.processando.set(null);
    }
  }

  async duplicate(t: Transaction): Promise<void> {
    try {
      await this.transactionService.duplicateTransaction(t);
      this.notify.success('Lançamento duplicado.');
      await this.refreshAfterMutation();
    } catch {
      this.notify.error('Não foi possível duplicar. Tente de novo.');
    }
  }

  // ── Ações em lote ─────────────────────────────────────────────────────
  private lote(): Transaction[] {
    const ids = this.selecionados();
    return this.transactionService.transactions().filter(t => ids.has(t.id));
  }

  async pagarSelecionados(): Promise<void> {
    const alvo = this.lote().filter(t => t.status !== 'paid' && t.status !== 'cancelled');
    if (!alvo.length) { this.notify.info('Os selecionados já estão pagos.'); return; }
    const anteriores = alvo.map(t => ({ id: t.id, status: t.status }));
    try {
      for (const t of alvo) await this.transactionService.updateStatus(t.id, 'paid');
      await this.refreshSummary();
      this.limparSelecao();
      this.notify.withUndo(`${alvo.length} ${alvo.length === 1 ? 'lançamento marcado' : 'lançamentos marcados'} como pago.`, async () => {
        try {
          for (const a of anteriores) await this.transactionService.updateStatus(a.id, a.status);
          await this.refreshSummary();
        } catch {
          this.notify.error('Não foi possível desfazer tudo. Confira os status.');
        }
      });
    } catch {
      this.notify.error('Alguns lançamentos não foram atualizados. Confira e tente de novo.');
      await this.refreshAfterMutation(true);
    }
  }

  excluirSelecionados(): void {
    const alvo = this.lote();
    if (!alvo.length) return;
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: `Excluir ${alvo.length} ${alvo.length === 1 ? 'lançamento' : 'lançamentos'}?`,
        message: 'Essa ação não pode ser desfeita.',
        confirmLabel: 'Excluir',
        danger: true
      }
    });
    ref.afterClosed().subscribe(async confirmed => {
      if (!confirmed) return;
      try {
        for (const t of alvo) await this.transactionService.deleteTransaction(t.id);
        this.limparSelecao();
        this.notify.success(`${alvo.length} ${alvo.length === 1 ? 'lançamento excluído' : 'lançamentos excluídos'}.`);
      } catch {
        this.notify.error('Alguns lançamentos não foram excluídos. Confira e tente de novo.');
      }
      await this.refreshAfterMutation(true);
    });
  }

  async copyPreviousMonth(): Promise<void> {
    const monthStr = this.transactionService.getReferenceMonthString(this.currentMonthDate());
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Copiar mês anterior?',
        message: 'Os lançamentos do mês anterior serão copiados para este mês como pendentes. Os que já existem não são duplicados.',
        confirmLabel: 'Copiar',
        danger: false
      }
    });
    ref.afterClosed().subscribe(async confirmed => {
      if (!confirmed) return;
      try {
        const count = await this.transactionService.copyPreviousMonth(monthStr);
        if (count > 0) this.notify.success(`${count} ${count === 1 ? 'lançamento copiado' : 'lançamentos copiados'}.`);
        else this.notify.info('Não há lançamentos novos para copiar do mês anterior.');
        await this.refreshAfterMutation(true);
      } catch {
        this.notify.error('Não foi possível copiar. Tente de novo.');
      }
    });
  }

  exportCsv(): void {
    exportTransactionsToCsv(this.filteredTransactions(), 'movimentacoes');
    this.notify.success('CSV exportado.');
  }

  // ── Exibição ──────────────────────────────────────────────────────────
  descricao(t: Transaction): string { return t.description.replace(PARCELA, ''); }
  parcela(t: Transaction): string | null {
    const m = PARCELA.exec(t.description);
    return m ? `${m[1]}/${m[2]}` : null;
  }

  // ── Deslizar para marcar como pago (celular) ──────────────────────────
  readonly arrasto = signal<{ id: string; dx: number } | null>(null);
  private inicioX = 0;
  private inicioY = 0;

  onPointerDown(e: PointerEvent, t: Transaction): void {
    if (e.pointerType === 'mouse' || t.status === 'paid' || t.status === 'cancelled') return;
    this.inicioX = e.clientX;
    this.inicioY = e.clientY;
    this.arrasto.set({ id: t.id, dx: 0 });
  }

  onPointerMove(e: PointerEvent): void {
    const a = this.arrasto();
    if (!a) return;
    const dx = e.clientX - this.inicioX;
    if (Math.abs(e.clientY - this.inicioY) > 24 && Math.abs(dx) < 24) { this.arrasto.set(null); return; }
    this.arrasto.set({ id: a.id, dx: Math.max(0, Math.min(140, dx)) });
  }

  onPointerUp(t: Transaction): void {
    const a = this.arrasto();
    this.arrasto.set(null);
    if (a && a.id === t.id && a.dx > 96) void this.markAsPaid(t);
  }

  deslocamento(t: Transaction): number {
    const a = this.arrasto();
    return a && a.id === t.id ? a.dx : 0;
  }

  mesParam(): string { return format(this.currentMonthDate(), 'yyyy-MM'); }

  private normalizar(v: string | null | undefined): string {
    return (v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  }
}
