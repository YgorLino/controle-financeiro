// src/app/features/dashboard/pages/dashboard/dashboard.component.ts
import {
  Component, ChangeDetectionStrategy, OnInit, inject,
  signal, computed, ViewChild
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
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
import { AuthService } from '../../../../core/services/auth.service';
import { ThemeService } from '../../../../core/services/theme.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { DashboardSummary, MonthlyTrendPoint, Transaction } from '../../../../core/models/transaction.model';
import { MonthSelectorComponent } from '../../../../shared/components/month-selector/month-selector.component';
import { SkeletonLoaderComponent } from '../../../../shared/components/skeleton-loader/skeleton-loader.component';
import { CurrencyBrPipe } from '../../../../shared/pipes/currency-br.pipe';
import { ReferenceMonthPipe } from '../../../../shared/pipes/reference-month.pipe';
import { formatDatePtBr, isOverdue } from '../../../../shared/utils/date.utils';
import { startOfMonth, format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

Chart.register(
  ArcElement, BarElement, LineElement, PointElement,
  CategoryScale, LinearScale, Tooltip, Legend, Filler,
  BarController, LineController, DoughnutController
);

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const BRL_COMPACT = new Intl.NumberFormat('pt-BR', {
  style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1
});
const FALLBACK_COLOR = '#94a3b8';

/** Converte qualquer cor de categoria em hex de 6 dígitos (aceita #abc, #aabbcc, #aabbccdd). */
function normalizeHex(color: string | null | undefined): string {
  if (!color) return FALLBACK_COLOR;
  const c = color.trim();
  if (/^#[0-9a-f]{3}$/i.test(c)) return '#' + c.slice(1).split('').map(ch => ch + ch).join('');
  if (/^#[0-9a-f]{6}$/i.test(c)) return c;
  if (/^#[0-9a-f]{8}$/i.test(c)) return c.slice(0, 7);
  return FALLBACK_COLOR;
}

function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

export interface CategorySlice {
  name: string;
  color: string;
  amount: number;
  pct: number;
  hidden: boolean;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule, RouterLink,
    MatIconModule, MatButtonModule, MatTooltipModule,
    BaseChartDirective,
    MonthSelectorComponent, SkeletonLoaderComponent, CurrencyBrPipe, ReferenceMonthPipe
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit {
  private readonly transactionService = inject(TransactionService);
  private readonly categoryService = inject(CategoryService);
  private readonly auth = inject(AuthService);
  private readonly theme = inject(ThemeService);
  private readonly notify = inject(NotificationService);

  @ViewChild('doughnutChart', { read: BaseChartDirective }) doughnutChart?: BaseChartDirective;

  readonly loading = signal(true);
  readonly summary = signal<DashboardSummary | null>(null);
  readonly trend = signal<MonthlyTrendPoint[]>([]);
  readonly currentMonthDate = signal(startOfMonth(new Date()));
  readonly hiddenCategories = signal<ReadonlySet<string>>(new Set());
  readonly payingId = signal<string | null>(null);

  readonly formatDate = formatDatePtBr;

  readonly firstName = computed(() => (this.auth.profile()?.name ?? '').split(' ')[0] || 'por aqui');

  readonly greeting = computed(() => {
    const h = new Date().getHours();
    if (h < 12) return 'Bom dia';
    if (h < 18) return 'Boa tarde';
    return 'Boa noite';
  });

  private readonly isDark = computed(() => {
    const t = this.theme.theme();
    return t === 'dark' || (t === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  });

  /** Lançamentos válidos do mês (cancelados não entram em nenhum cálculo). */
  private readonly activeTxns = computed(() =>
    this.transactionService.transactions().filter(t => t.status !== 'cancelled')
  );

  private sum(list: Transaction[]): number {
    return list.reduce((acc, t) => acc + (Number(t.amount) || 0), 0);
  }

  // ── Números do mês ────────────────────────────────────────────────────
  readonly realizedIncome = computed(() => this.summary()?.realized_income ?? 0);
  readonly realizedExpense = computed(() => this.summary()?.realized_expense ?? 0);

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
  readonly isDeficit = computed(() => this.projectedBalance() < 0);

  readonly incomeCount = computed(() => this.activeTxns().filter(t => t.transaction_type === 'income').length);
  readonly expenseCount = computed(() => this.activeTxns().filter(t => t.transaction_type === 'expense').length);
  readonly overdueCount = computed(() =>
    this.pendingExpenseList().filter(t => t.status === 'overdue' || isOverdue(t.due_date, t.status)).length);

  /**
   * Percentual da renda comprometida. Pode passar de 100% (gastou mais do que
   * recebeu) e é `null` quando não há entradas mas existem saídas.
   */
  readonly committedPct = computed<number | null>(() => {
    const inc = this.totalIncome();
    const exp = this.totalExpense();
    if (inc <= 0) return exp > 0 ? null : 0;
    return Math.round((exp / inc) * 100);
  });

  /** Largura visual da barra (sempre entre 0 e 100). */
  readonly committedBar = computed(() => {
    const pct = this.committedPct();
    return pct === null ? 100 : Math.min(100, Math.max(0, pct));
  });

  readonly health = computed<'good' | 'warn' | 'danger'>(() => {
    const pct = this.committedPct();
    if (pct === null || pct > 100) return 'danger';
    if (pct > 80) return 'warn';
    return 'good';
  });

  readonly healthMessage = computed(() => {
    const pct = this.committedPct();
    const diff = Math.abs(this.projectedBalance());
    if (pct === null) return `Ainda não há entradas neste mês e as saídas somam ${BRL.format(this.totalExpense())}.`;
    if (pct > 100) return `Você vai gastar ${BRL.format(diff)} a mais do que recebe neste mês.`;
    if (pct > 80) return `Atenção: sobram só ${BRL.format(diff)} depois de pagar tudo.`;
    if (this.totalIncome() === 0) return 'Cadastre suas entradas e saídas para acompanhar o mês.';
    return `Ótimo! Devem sobrar ${BRL.format(diff)} no fim do mês.`;
  });

  readonly paidPct = computed(() => {
    const total = this.totalExpense();
    return total > 0 ? Math.round((this.realizedExpense() / total) * 100) : 0;
  });

  // ── Categorias ────────────────────────────────────────────────────────
  readonly categorySlices = computed<CategorySlice[]>(() => {
    const map = new Map<string, { color: string; amount: number }>();
    for (const t of this.activeTxns()) {
      if (t.transaction_type !== 'expense') continue;
      const name = t.category?.name ?? 'Sem categoria';
      const entry = map.get(name) ?? { color: normalizeHex(t.category?.color), amount: 0 };
      entry.amount += Number(t.amount) || 0;
      map.set(name, entry);
    }
    const total = [...map.values()].reduce((a, e) => a + e.amount, 0);
    const hidden = this.hiddenCategories();
    return [...map.entries()]
      .map(([name, e]) => ({
        name, color: e.color, amount: e.amount,
        pct: total > 0 ? (e.amount / total) * 100 : 0,
        hidden: hidden.has(name)
      }))
      .filter(s => s.amount > 0)
      .sort((a, b) => b.amount - a.amount);
  });

  readonly visibleCategoryTotal = computed(() =>
    this.categorySlices().filter(s => !s.hidden).reduce((a, s) => a + s.amount, 0));

  readonly doughnutData = computed<ChartData<'doughnut'>>(() => {
    const slices = this.categorySlices();
    return {
      labels: slices.map(s => s.name),
      datasets: [{
        data: slices.map(s => (s.hidden ? 0 : s.amount)),
        backgroundColor: slices.map(s => s.color),
        hoverBackgroundColor: slices.map(s => withAlpha(s.color, 0.85)),
        borderColor: this.isDark() ? '#16161d' : '#ffffff',
        borderWidth: 3,
        borderRadius: 6,
        hoverOffset: 10,
        spacing: 2
      }]
    };
  });

  readonly doughnutOptions = computed<ChartOptions<'doughnut'>>(() => ({
    responsive: true,
    maintainAspectRatio: false,
    cutout: '72%',
    layout: { padding: 8 },
    plugins: {
      legend: { display: false },
      tooltip: this.tooltipStyle({
        label: (ctx: TooltipItem<'doughnut'>) => {
          const value = Number(ctx.parsed) || 0;
          const total = this.visibleCategoryTotal();
          const pct = total > 0 ? ((value / total) * 100).toFixed(1).replace('.', ',') : '0';
          return ` ${BRL.format(value)} (${pct}%)`;
        }
      })
    }
  }));

  /** Total no centro da rosca. */
  readonly centerTextPlugin: Plugin<'doughnut'> = {
    id: 'cmCenterText',
    afterDraw: (chart) => {
      const meta = chart.getDatasetMeta(0);
      const arc = meta?.data?.[0] as unknown as { x: number; y: number } | undefined;
      if (!arc) return;
      const { ctx } = chart;
      const dark = this.isDark();
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = dark ? '#a1a1aa' : '#64748b';
      ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Total de saídas', arc.x, arc.y - 14);
      ctx.fillStyle = dark ? '#fafafa' : '#0f172a';
      ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(BRL.format(this.visibleCategoryTotal()), arc.x, arc.y + 10);
      ctx.restore();
    }
  };
  readonly doughnutPlugins = [this.centerTextPlugin];

  // ── Fluxo do mês (barras empilhadas: realizado + pendente) ─────────────
  readonly flowData = computed<ChartData<'bar'>>(() => ({
    labels: ['Entradas', 'Saídas'],
    datasets: [
      {
        label: 'Realizado',
        data: [this.realizedIncome(), this.realizedExpense()],
        backgroundColor: ['#10b981', '#f43f5e'],
        borderRadius: 10,
        borderSkipped: false,
        maxBarThickness: 72
      },
      {
        label: 'Pendente',
        data: [this.pendingIncome(), this.pendingExpense()],
        backgroundColor: ['rgba(16,185,129,.28)', 'rgba(244,63,94,.28)'],
        borderRadius: 10,
        borderSkipped: false,
        maxBarThickness: 72
      }
    ]
  }));

  readonly flowOptions = computed<ChartOptions<'bar'>>(() => {
    const grid = this.isDark() ? 'rgba(255,255,255,.06)' : 'rgba(15,23,42,.06)';
    const tick = this.isDark() ? '#a1a1aa' : '#64748b';
    return {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: tick, usePointStyle: true, pointStyle: 'rectRounded', padding: 18, font: { family: 'Plus Jakarta Sans', weight: 600 } }
        },
        tooltip: this.tooltipStyle({
          label: (ctx: TooltipItem<'bar'>) => ` ${ctx.dataset.label}: ${BRL.format(Number(ctx.raw) || 0)}`,
          footer: (items: TooltipItem<'bar'>[]) => `Total: ${BRL.format(items.reduce((a, i) => a + (Number(i.raw) || 0), 0))}`
        })
      },
      scales: {
        x: { stacked: true, grid: { display: false }, ticks: { color: tick, font: { family: 'Plus Jakarta Sans', weight: 700 } }, border: { display: false } },
        y: {
          stacked: true, beginAtZero: true,
          grid: { color: grid }, border: { display: false },
          ticks: { color: tick, callback: (v) => BRL_COMPACT.format(Number(v)) }
        }
      }
    };
  });

  // ── Tendência 6 meses ──────────────────────────────────────────────────
  readonly trendData = computed<ChartData<'line'>>(() => {
    const pts = this.trend();
    return {
      labels: pts.map(p => {
        const l = format(parseISO(p.month), 'MMM/yy', { locale: ptBR });
        return l.charAt(0).toUpperCase() + l.slice(1);
      }),
      datasets: [
        {
          label: 'Entradas',
          data: pts.map(p => p.income),
          borderColor: '#10b981',
          backgroundColor: (ctx) => this.gradient(ctx.chart, '16,185,129'),
          fill: true, tension: 0.4, borderWidth: 3,
          pointRadius: 4, pointHoverRadius: 7, pointBackgroundColor: '#10b981', pointBorderColor: '#fff', pointBorderWidth: 2
        },
        {
          label: 'Saídas',
          data: pts.map(p => p.expense),
          borderColor: '#f43f5e',
          backgroundColor: (ctx) => this.gradient(ctx.chart, '244,63,94'),
          fill: false, tension: 0.4, borderWidth: 3,
          pointRadius: 4, pointHoverRadius: 7, pointBackgroundColor: '#f43f5e', pointBorderColor: '#fff', pointBorderWidth: 2
        }
      ]
    };
  });

  readonly trendOptions = computed<ChartOptions<'line'>>(() => {
    const grid = this.isDark() ? 'rgba(255,255,255,.06)' : 'rgba(15,23,42,.06)';
    const tick = this.isDark() ? '#a1a1aa' : '#64748b';
    return {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: tick, usePointStyle: true, pointStyle: 'circle', padding: 18, font: { family: 'Plus Jakarta Sans', weight: 600 } }
        },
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
        x: { grid: { display: false }, ticks: { color: tick }, border: { display: false } },
        y: { beginAtZero: true, grid: { color: grid }, border: { display: false }, ticks: { color: tick, callback: (v) => BRL_COMPACT.format(Number(v)) } }
      }
    };
  });

  readonly hasTrendData = computed(() => this.trend().some(p => p.income > 0 || p.expense > 0));

  // ── Próximos vencimentos ───────────────────────────────────────────────
  readonly upcoming = computed(() =>
    [...this.pendingExpenseList()]
      .sort((a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999'))
      .slice(0, 6)
  );

  isLate(t: Transaction): boolean {
    return t.status === 'overdue' || isOverdue(t.due_date, t.status);
  }

  // ── Ciclo de vida ─────────────────────────────────────────────────────
  async ngOnInit(): Promise<void> {
    const serviceMonth = this.transactionService.currentMonth();
    this.currentMonthDate.set(startOfMonth(serviceMonth));
    await this.loadData();
  }

  async onMonthChanged(date: Date): Promise<void> {
    this.currentMonthDate.set(date);
    this.transactionService.setCurrentMonth(date);
    this.hiddenCategories.set(new Set());
    await this.loadData();
  }

  toggleCategory(index: number): void {
    const slice = this.categorySlices()[index];
    if (!slice) return;
    const next = new Set(this.hiddenCategories());
    if (next.has(slice.name)) next.delete(slice.name);
    else next.add(slice.name);
    // Não deixa esconder todas as fatias de uma vez
    if (next.size >= this.categorySlices().length) return;
    this.hiddenCategories.set(next);
  }

  highlightCategory(index: number | null): void {
    const chart = this.doughnutChart?.chart;
    if (!chart) return;
    if (index === null || this.categorySlices()[index]?.hidden) {
      chart.setActiveElements([]);
      chart.tooltip?.setActiveElements([], { x: 0, y: 0 });
    } else {
      const el = [{ datasetIndex: 0, index }];
      chart.setActiveElements(el);
      chart.tooltip?.setActiveElements(el, { x: 0, y: 0 });
    }
    chart.update();
  }

  async markAsPaid(t: Transaction): Promise<void> {
    this.payingId.set(t.id);
    try {
      await this.transactionService.updateStatus(t.id, 'paid');
      const monthStr = this.transactionService.getReferenceMonthString(this.currentMonthDate());
      this.summary.set(await this.transactionService.getDashboardSummary(monthStr));
      this.notify.success(`"${t.description}" marcada como paga`);
    } catch {
      this.notify.error('Não foi possível atualizar o lançamento');
    } finally {
      this.payingId.set(null);
    }
  }

  private async loadData(): Promise<void> {
    this.loading.set(true);
    try {
      const monthStr = this.transactionService.getReferenceMonthString(this.currentMonthDate());
      const [, , summary, trend] = await Promise.all([
        this.transactionService.loadTransactions(monthStr),
        this.categoryService.loadCategories(),
        this.transactionService.getDashboardSummary(monthStr),
        this.transactionService.getMonthlyTrend(monthStr, 6).catch(() => [] as MonthlyTrendPoint[])
      ]);
      this.summary.set(summary);
      this.trend.set(trend);
    } catch {
      this.notify.error('Erro ao carregar os dados do mês');
    } finally {
      this.loading.set(false);
    }
  }

  // ── Helpers de gráfico ────────────────────────────────────────────────
  private tooltipStyle(callbacks: Record<string, unknown>): any {
    const dark = this.isDark();
    return {
      backgroundColor: dark ? 'rgba(39,39,42,.96)' : 'rgba(15,23,42,.94)',
      titleColor: '#fff',
      bodyColor: '#e2e8f0',
      footerColor: '#fff',
      padding: 12,
      cornerRadius: 12,
      boxPadding: 6,
      usePointStyle: true,
      titleFont: { family: 'Plus Jakarta Sans', weight: 700 },
      bodyFont: { family: 'Plus Jakarta Sans', weight: 500 },
      footerFont: { family: 'Plus Jakarta Sans', weight: 700 },
      callbacks
    };
  }

  private gradient(chart: Chart, rgb: string): CanvasGradient | string {
    const { ctx, chartArea } = chart;
    if (!chartArea) return `rgba(${rgb},.15)`;
    const g = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
    g.addColorStop(0, `rgba(${rgb},.22)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    return g;
  }
}
