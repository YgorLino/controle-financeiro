// src/app/features/dashboard/pages/dashboard/dashboard.component.ts
import {
  Component, ChangeDetectionStrategy, OnInit, inject,
  signal, computed, effect, untracked
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { BaseChartDirective } from 'ng2-charts';
import {
  Chart, ChartData, ChartOptions, Plugin, TooltipItem,
  ArcElement, BarElement, LineElement, PointElement,
  CategoryScale, LinearScale, Tooltip, Legend, Filler,
  BarController, LineController, DoughnutController
} from 'chart.js';
import { TransactionService } from '../../../../core/services/transaction.service';
import { CategoryService } from '../../../../core/services/category.service';
import { AccountService } from '../../../../core/services/account.service';
import { AuthService } from '../../../../core/services/auth.service';
import { ThemeService } from '../../../../core/services/theme.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { MonthStateService } from '../../../../core/services/month-state.service';
import { LancamentosEventsService } from '../../../../core/services/lancamentos-events.service';
import { DashboardSummary, MonthlyTrendPoint, Transaction } from '../../../../core/models/transaction.model';
import { MonthSelectorComponent } from '../../../../shared/components/month-selector/month-selector.component';
import { MoneyComponent, formatBRL } from '../../../../shared/components/money/money.component';
import { SummaryCardComponent } from '../../../../shared/components/summary-card/summary-card.component';
import { StatusChipComponent } from '../../../../shared/components/status-chip/status-chip.component';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state.component';
import { dateBadge, isOverdue } from '../../../../shared/utils/date.utils';
import { categoryColor, CATEGORY_PALETTE } from '../../../../shared/utils/category-color.utils';
import { cssToken, resolveColor, withAlpha } from '../../../../shared/utils/css-tokens';
import { addDays, endOfDay, format, parseISO, startOfDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { MatDialog } from '@angular/material/dialog';
import { InstallService } from '../../../../core/services/install.service';
import { abrirInstalacao } from '../../../../shared/components/install-dialog/install-dialog.component';

Chart.register(
  ArcElement, BarElement, LineElement, PointElement,
  CategoryScale, LinearScale, Tooltip, Legend, Filler,
  BarController, LineController, DoughnutController
);

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const BRL_COMPACT = new Intl.NumberFormat('pt-BR', {
  style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1
});

export interface CategorySlice {
  id: string | null;
  name: string;
  color: string;   // var(--cat-N)
  amount: number;
  pct: number;
  outros?: boolean;
}

interface GrupoContas { titulo: string; itens: Transaction[]; }

interface ResumoConta {
  id: string | null;
  nome: string;
  cor: string;
  entrou: number;
  saiu: number;
  saldo: number;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink, MatIconModule, MatButtonModule, MatTooltipModule,
    BaseChartDirective, MonthSelectorComponent, MoneyComponent,
    SummaryCardComponent, StatusChipComponent, EmptyStateComponent
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit {
  private readonly transactionService = inject(TransactionService);
  private readonly categoryService = inject(CategoryService);
  private readonly accountService = inject(AccountService);
  private readonly auth = inject(AuthService);
  private readonly theme = inject(ThemeService);
  private readonly notify = inject(NotificationService);
  private readonly monthState = inject(MonthStateService);
  private readonly events = inject(LancamentosEventsService);
  private readonly route = inject(ActivatedRoute);
  readonly router = inject(Router);
  readonly install = inject(InstallService);
  private readonly dialog = inject(MatDialog);

  instalarApp(): Promise<void> { return abrirInstalacao(this.install, this.dialog); }

  readonly loading = signal(true);
  readonly summary = signal<DashboardSummary | null>(null);
  readonly trend = signal<MonthlyTrendPoint[]>([]);
  readonly currentMonthDate = signal(this.monthState.month());
  readonly payingId = signal<string | null>(null);

  readonly dateBadge = dateBadge;
  readonly categoryColor = categoryColor;

  readonly firstName = computed(() => (this.auth.profile()?.name ?? '').split(' ')[0]);

  readonly greeting = computed(() => {
    const h = new Date().getHours();
    const s = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
    return this.firstName() ? `${s}, ${this.firstName()}` : s;
  });

  readonly nomeMes = computed(() => format(this.currentMonthDate(), 'MMMM', { locale: ptBR }));

  private readonly isDark = this.theme.isDark;

  constructor() {
    // Recarrega quando um lançamento é criado fora da tela (ex.: barra lateral).
    let primeira = true;
    effect(() => {
      this.events.version();
      if (primeira) { primeira = false; return; }
      untracked(() => void this.loadData(false));
    });
  }

  /** Lançamentos válidos do mês (cancelados não entram em nenhum cálculo). */
  private readonly activeTxns = computed(() =>
    this.transactionService.transactions().filter(t => t.status !== 'cancelled')
  );

  private sum(list: Transaction[]): number {
    return list.reduce((acc, t) => acc + (Number(t.amount) || 0), 0);
  }

  // ── Números do mês ────────────────────────────────────────────────────
  // Regime de competência: o que é do mês (reference_month) conta no mês,
  // não importa em que dia foi pago (ex.: conta de dezembro paga em novembro).
  readonly realizedIncome = computed(() =>
    this.sum(this.activeTxns().filter(t => t.transaction_type === 'income' && t.status === 'paid')));
  readonly realizedExpense = computed(() =>
    this.sum(this.activeTxns().filter(t => t.transaction_type === 'expense' && t.status === 'paid')));

  readonly pendingIncome = computed(() =>
    this.sum(this.activeTxns().filter(t => t.transaction_type === 'income' && t.status !== 'paid')));

  readonly pendingExpenseList = computed(() =>
    this.activeTxns().filter(t => t.transaction_type === 'expense' && t.status !== 'paid'));

  readonly pendingExpense = computed(() => this.sum(this.pendingExpenseList()));

  /** Previsto = já movimentado no caixa do mês + o que ainda falta entrar/sair. */
  readonly totalIncome = computed(() => this.realizedIncome() + this.pendingIncome());
  readonly totalExpense = computed(() => this.realizedExpense() + this.pendingExpense());

  readonly realizedBalance = computed(() => this.realizedIncome() - this.realizedExpense());
  readonly projectedBalance = computed(() => this.totalIncome() - this.totalExpense());

  readonly hasData = computed(() => this.activeTxns().length > 0);
  readonly expenseCount = computed(() => this.activeTxns().filter(t => t.transaction_type === 'expense').length);
  readonly overdueCount = computed(() => this.pendingExpenseList().filter(t => this.isLate(t)).length);

  /** Percentual da renda comprometida; `null` quando há saídas mas nenhuma entrada. */
  readonly committedPct = computed<number | null>(() => {
    const inc = this.totalIncome();
    const exp = this.totalExpense();
    if (inc <= 0) return exp > 0 ? null : 0;
    return Math.round((exp / inc) * 100);
  });

  readonly committedBar = computed(() => {
    const pct = this.committedPct();
    return pct === null ? 100 : Math.min(100, Math.max(0, pct));
  });

  /** Até 70% verde; acima, alerta; acima de 100%, perigo. */
  readonly health = computed<'good' | 'warn' | 'danger'>(() => {
    const pct = this.committedPct();
    if (pct === null || pct > 100) return 'danger';
    if (pct > 70) return 'warn';
    return 'good';
  });

  /** Frase curta que explica o saldo. */
  readonly saldoFrase = computed(() => {
    if (!this.hasData()) return 'Cadastre suas entradas e saídas para ver como fica o mês.';
    const saldo = this.projectedBalance();
    const faltaEntrar = this.pendingIncome();
    if (saldo < 0) {
      return `Faltam ${BRL.format(Math.abs(saldo))} para fechar o mês no azul.`;
    }
    if (faltaEntrar > 0) {
      return `Ainda faltam entrar ${BRL.format(faltaEntrar)}. Sobram ${BRL.format(saldo)} depois de todas as contas.`;
    }
    if (this.expenseCount() > 0 && this.pendingExpenseList().length === 0) return 'Tudo pregado no lugar ✓';
    return `Sobram ${BRL.format(saldo)} depois de todas as contas.`;
  });

  readonly paidPct = computed(() => {
    const total = this.totalExpense();
    return total > 0 ? Math.round((this.realizedExpense() / total) * 100) : 0;
  });

  readonly aPagarLegenda = computed(() => {
    const n = this.pendingExpenseList().length;
    if (n === 0) return 'Nada pendente';
    const atr = this.overdueCount();
    return `${n} ${n === 1 ? 'conta' : 'contas'}${atr ? ` · ${atr} ${atr === 1 ? 'atrasada' : 'atrasadas'}` : ''}`;
  });

  readonly mesParam = computed(() => format(this.currentMonthDate(), 'yyyy-MM'));

  // ── Por conta (o que já entrou e saiu de cada conta no mês) ─────────────
  readonly temContas = computed(() => this.accountService.accounts().length > 0);

  readonly porConta = computed<ResumoConta[]>(() => {
    const contas = this.accountService.accounts();
    if (contas.length === 0) return [];
    const mapa = new Map<string | null, ResumoConta>(
      contas.map(c => [c.id, { id: c.id, nome: c.name, cor: categoryColor(c.color), entrou: 0, saiu: 0, saldo: 0 }])
    );
    // Mesma regra do "Em caixa": o que já foi pago entre os lançamentos do mês.
    for (const t of this.activeTxns()) {
      if (t.status !== 'paid') continue;
      const chave = t.account_id && mapa.has(t.account_id) ? t.account_id : null;
      if (!mapa.has(chave)) {
        mapa.set(null, { id: null, nome: 'Sem conta', cor: CATEGORY_PALETTE[5].token, entrou: 0, saiu: 0, saldo: 0 });
      }
      const r = mapa.get(chave)!;
      const v = Number(t.amount) || 0;
      if (t.transaction_type === 'income') r.entrou += v; else r.saiu += v;
      r.saldo = r.entrou - r.saiu;
    }
    // Contas com movimento primeiro; "Sem conta" sempre no fim.
    return [...mapa.values()].sort((a, b) =>
      (a.id === null ? 1 : 0) - (b.id === null ? 1 : 0)
      || (b.entrou + b.saiu) - (a.entrou + a.saiu)
      || a.nome.localeCompare(b.nome, 'pt-BR'));
  });

  // ── Contas a pagar ────────────────────────────────────────────────────
  readonly gruposContas = computed<GrupoContas[]>(() => {
    const hoje = startOfDay(new Date());
    const fimSemana = endOfDay(addDays(hoje, 7));
    const ordenadas = [...this.pendingExpenseList()]
      .sort((a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999'));
    const atrasadas: Transaction[] = [];
    const semana: Transaction[] = [];
    const depois: Transaction[] = [];
    for (const t of ordenadas) {
      if (this.isLate(t)) atrasadas.push(t);
      else if (t.due_date && parseISO(t.due_date) <= fimSemana) semana.push(t);
      else depois.push(t);
    }
    return [
      { titulo: 'Atrasadas', itens: atrasadas },
      { titulo: 'Esta semana', itens: semana },
      { titulo: 'Depois', itens: depois.slice(0, 6) }
    ].filter(g => g.itens.length > 0);
  });

  readonly contasRestantes = computed(() =>
    Math.max(0, this.pendingExpenseList().length - this.gruposContas().reduce((a, g) => a + g.itens.length, 0)));

  isLate(t: Transaction): boolean {
    return t.status === 'overdue' || isOverdue(t.due_date, t.status);
  }

  // ── Para onde foi o dinheiro ──────────────────────────────────────────
  readonly categorySlices = computed<CategorySlice[]>(() => {
    const map = new Map<string, { id: string | null; color: string; amount: number }>();
    for (const t of this.activeTxns()) {
      if (t.transaction_type !== 'expense') continue;
      const name = t.category?.name ?? 'Sem categoria';
      const entry = map.get(name) ?? { id: t.category_id, color: categoryColor(t.category?.color), amount: 0 };
      entry.amount += Number(t.amount) || 0;
      map.set(name, entry);
    }
    const total = [...map.values()].reduce((a, e) => a + e.amount, 0);
    const all = [...map.entries()]
      .map(([name, e]) => ({ id: e.id, name, color: e.color, amount: e.amount, pct: total > 0 ? (e.amount / total) * 100 : 0 }))
      .filter(s => s.amount > 0)
      .sort((a, b) => b.amount - a.amount);
    if (all.length <= 6) return all;
    const top = all.slice(0, 5);
    const resto = all.slice(5).reduce((a, s) => a + s.amount, 0);
    return [...top, {
      id: null, name: 'Outros', color: CATEGORY_PALETTE[5].token, amount: resto,
      pct: total > 0 ? (resto / total) * 100 : 0, outros: true
    }];
  });

  readonly totalSaidasCategorias = computed(() => this.categorySlices().reduce((a, s) => a + s.amount, 0));

  readonly doughnutData = computed<ChartData<'doughnut'>>(() => {
    this.isDark();
    const slices = this.categorySlices();
    return {
      labels: slices.map(s => s.name),
      datasets: [{
        data: slices.map(s => s.amount),
        backgroundColor: slices.map(s => resolveColor(s.color)),
        hoverBackgroundColor: slices.map(s => resolveColor(s.color)),
        borderColor: cssToken('--superficie'),
        borderWidth: 3,
        hoverOffset: 6,
        spacing: 1
      }]
    };
  });

  readonly doughnutOptions = computed<ChartOptions<'doughnut'>>(() => {
    this.isDark();
    return {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '74%',
      layout: { padding: 6 },
      animation: { duration: 200 },
      onClick: (_e, els) => { if (els.length) this.filtrarCategoria(this.categorySlices()[els[0].index]); },
      onHover: (e, els) => {
        const t = e.native?.target as HTMLElement | undefined;
        if (t) t.style.cursor = els.length ? 'pointer' : 'default';
      },
      plugins: {
        legend: { display: false },
        tooltip: this.tooltipStyle({
          label: (ctx: TooltipItem<'doughnut'>) => {
            const value = Number(ctx.parsed) || 0;
            const total = this.totalSaidasCategorias();
            const pct = total > 0 ? ((value / total) * 100).toFixed(0) : '0';
            return ` ${BRL.format(value)} (${pct}%)`;
          }
        })
      }
    };
  });

  /** Total no centro da rosca. */
  readonly centerTextPlugin: Plugin<'doughnut'> = {
    id: 'mpCenterText',
    afterDraw: (chart) => {
      const arc = chart.getDatasetMeta(0)?.data?.[0] as unknown as { x: number; y: number } | undefined;
      if (!arc) return;
      const { ctx } = chart;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = cssToken('--aco');
      ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Total de saídas', arc.x, arc.y - 13);
      ctx.fillStyle = cssToken('--grafite');
      ctx.font = '700 18px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
      ctx.fillText(BRL.format(this.totalSaidasCategorias()), arc.x, arc.y + 10);
      ctx.restore();
    }
  };
  readonly doughnutPlugins = [this.centerTextPlugin];

  filtrarCategoria(s: CategorySlice | undefined): void {
    if (!s || s.outros) return;
    void this.router.navigate(['/transactions'], {
      queryParams: { mes: this.mesParam(), tipo: 'saida', ...(s.id ? { cat: s.id } : {}) }
    });
  }

  // ── Entradas x Saídas (realizado + pendente) ──────────────────────────
  readonly flowData = computed<ChartData<'bar'>>(() => {
    this.isDark();
    const ent = cssToken('--entrada');
    const sai = cssToken('--grafite');
    return {
      labels: ['Entradas', 'Saídas'],
      datasets: [
        {
          label: 'Realizado',
          data: [this.realizedIncome(), this.realizedExpense()],
          backgroundColor: [ent, sai],
          borderRadius: 6, borderSkipped: false, maxBarThickness: 64
        },
        {
          label: 'Pendente',
          data: [this.pendingIncome(), this.pendingExpense()],
          backgroundColor: [withAlpha(ent, 0.3), withAlpha(sai, 0.25)],
          borderColor: [ent, sai],
          borderWidth: { top: 1, left: 1, right: 1, bottom: 0 },
          borderDash: [4, 3],
          borderRadius: 6, borderSkipped: false, maxBarThickness: 64
        } as any
      ]
    };
  });

  readonly flowOptions = computed<ChartOptions<'bar'>>(() => {
    this.isDark();
    const { grid, tick } = this.eixos();
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 200 },
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position: 'bottom', labels: this.legendaStyle(tick) },
        tooltip: this.tooltipStyle({
          label: (ctx: TooltipItem<'bar'>) => ` ${ctx.dataset.label}: ${BRL.format(Number(ctx.raw) || 0)}`,
          footer: (items: TooltipItem<'bar'>[]) => `Total: ${BRL.format(items.reduce((a, i) => a + (Number(i.raw) || 0), 0))}`
        })
      },
      scales: {
        x: { stacked: true, grid: { display: false }, ticks: { color: tick, font: { family: 'Plus Jakarta Sans', size: 12, weight: 600 } }, border: { display: false } },
        y: {
          stacked: true, beginAtZero: true,
          grid: { color: grid }, border: { display: false },
          ticks: { color: tick, font: { family: 'Plus Jakarta Sans', size: 12 }, callback: (v) => BRL_COMPACT.format(Number(v)) }
        }
      }
    };
  });

  // ── Evolução de 6 meses ───────────────────────────────────────────────
  readonly trendData = computed<ChartData<'line'>>(() => {
    this.isDark();
    const pts = this.trend();
    const ent = cssToken('--entrada');
    const sai = cssToken('--grafite');
    const sup = cssToken('--superficie');
    return {
      labels: pts.map(p => {
        const l = format(parseISO(p.month), 'MMM/yy', { locale: ptBR });
        return l.charAt(0).toUpperCase() + l.slice(1);
      }),
      datasets: [
        {
          label: 'Entradas', data: pts.map(p => p.income),
          borderColor: ent, backgroundColor: withAlpha(ent, 0.08), fill: true,
          tension: 0.35, borderWidth: 2, pointRadius: 3, pointHoverRadius: 5,
          pointBackgroundColor: ent, pointBorderColor: sup, pointBorderWidth: 2
        },
        {
          label: 'Saídas', data: pts.map(p => p.expense),
          borderColor: sai, backgroundColor: 'transparent', fill: false,
          tension: 0.35, borderWidth: 2, pointRadius: 3, pointHoverRadius: 5,
          pointBackgroundColor: sai, pointBorderColor: sup, pointBorderWidth: 2
        }
      ]
    };
  });

  readonly trendOptions = computed<ChartOptions<'line'>>(() => {
    this.isDark();
    const { grid, tick } = this.eixos();
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 200 },
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position: 'bottom', labels: this.legendaStyle(tick) },
        tooltip: this.tooltipStyle({
          label: (ctx: TooltipItem<'line'>) => ` ${ctx.dataset.label}: ${BRL.format(Number(ctx.raw) || 0)}`,
          footer: (items: TooltipItem<'line'>[]) => {
            const inc = Number(items.find(i => i.datasetIndex === 0)?.raw) || 0;
            const exp = Number(items.find(i => i.datasetIndex === 1)?.raw) || 0;
            return `Saldo: ${BRL.format(inc - exp)}`;
          }
        })
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: tick, font: { family: 'Plus Jakarta Sans', size: 12 } }, border: { display: false } },
        y: { beginAtZero: true, grid: { color: grid }, border: { display: false }, ticks: { color: tick, font: { family: 'Plus Jakarta Sans', size: 12 }, callback: (v) => BRL_COMPACT.format(Number(v)) } }
      }
    };
  });

  readonly hasTrendData = computed(() => this.trend().some(p => p.income > 0 || p.expense > 0));

  // ── Ciclo de vida ─────────────────────────────────────────────────────
  async ngOnInit(): Promise<void> {
    this.currentMonthDate.set(this.monthState.init(this.route));
    await this.loadData();
  }

  async onMonthChanged(date: Date): Promise<void> {
    this.monthState.set(date, this.route);
    this.currentMonthDate.set(this.monthState.month());
    await this.loadData();
  }

  async markAsPaid(t: Transaction): Promise<void> {
    const anterior = t.status;
    this.payingId.set(t.id);
    try {
      await this.transactionService.updateStatus(t.id, 'paid');
      await this.refreshSummary();
      this.notify.withUndo(`"${t.description}" marcada como paga.`, async () => {
        try {
          await this.transactionService.updateStatus(t.id, anterior);
          await this.refreshSummary();
        } catch {
          this.notify.error('Não foi possível desfazer. Altere o status em Movimentações.');
        }
      });
    } catch {
      this.notify.error('Não foi possível marcar como paga. Tente de novo.');
    } finally {
      this.payingId.set(null);
    }
  }

  private async refreshSummary(): Promise<void> {
    const monthStr = this.transactionService.getReferenceMonthString(this.currentMonthDate());
    this.summary.set(await this.transactionService.getDashboardSummary(monthStr));
  }

  private async loadData(showSkeleton = true): Promise<void> {
    if (showSkeleton) this.loading.set(true);
    try {
      const monthStr = this.transactionService.getReferenceMonthString(this.currentMonthDate());
      const [, , summary, trend] = await Promise.all([
        this.transactionService.loadTransactions(monthStr),
        this.categoryService.loadCategories(),
        this.transactionService.getDashboardSummary(monthStr),
        this.transactionService.getMonthlyTrend(monthStr, 6).catch(() => [] as MonthlyTrendPoint[]),
        this.accountService.loadAccounts().catch(() => undefined)
      ]);
      this.summary.set(summary);
      this.trend.set(trend);
    } catch {
      this.notify.error('Não foi possível carregar o mês. Atualize a página.');
    } finally {
      this.loading.set(false);
    }
  }

  // ── Helpers de gráfico ────────────────────────────────────────────────
  private eixos() {
    return { grid: cssToken('--borda'), tick: cssToken('--aco') };
  }

  private legendaStyle(color: string) {
    return {
      color, usePointStyle: true, pointStyle: 'rectRounded' as const, padding: 16,
      font: { family: 'Plus Jakarta Sans', size: 12, weight: 600 as const }
    };
  }

  private tooltipStyle(callbacks: Record<string, unknown>): any {
    return {
      backgroundColor: cssToken('--grafite'),
      titleColor: cssToken('--papel'),
      bodyColor: cssToken('--papel'),
      footerColor: cssToken('--papel'),
      padding: 10,
      cornerRadius: 8,
      boxPadding: 6,
      usePointStyle: true,
      titleFont: { family: 'Plus Jakarta Sans', weight: 700 },
      bodyFont: { family: 'Plus Jakarta Sans', weight: 500 },
      footerFont: { family: 'Plus Jakarta Sans', weight: 700 },
      callbacks
    };
  }

  formatBRL = formatBRL;
}
