// src/app/features/categories/pages/categories/categories.component.ts
import {
  Component, ChangeDetectionStrategy, OnInit, inject, signal, computed, effect, untracked
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatMenuModule } from '@angular/material/menu';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { CategoryService } from '../../../../core/services/category.service';
import { TransactionService } from '../../../../core/services/transaction.service';
import { MonthStateService } from '../../../../core/services/month-state.service';
import { LancamentosEventsService } from '../../../../core/services/lancamentos-events.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { Category } from '../../../../core/models/category.model';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog.component';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state.component';
import { MoneyComponent } from '../../../../shared/components/money/money.component';
import { categoryColor, categoryTint } from '../../../../shared/utils/category-color.utils';
import { CategoryFormComponent } from '../../components/category-form/category-form.component';

type Filtro = 'todas' | 'expense' | 'income';

const TYPE_LABELS: Record<string, string> = {
  income: 'Entrada',
  expense: 'Saída',
  both: 'Entrada e saída'
};

interface CategoriaResumo {
  cat: Category;
  total: number;
  qtd: number;
}

@Component({
  selector: 'app-categories',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink, MatButtonModule, MatIconModule, MatDialogModule, MatMenuModule,
    EmptyStateComponent, MoneyComponent
  ],
  templateUrl: './categories.component.html',
  styleUrl: './categories.component.scss'
})
export class CategoriesComponent implements OnInit {
  readonly categoryService = inject(CategoryService);
  private readonly transactionService = inject(TransactionService);
  private readonly monthState = inject(MonthStateService);
  private readonly events = inject(LancamentosEventsService);
  private readonly notify = inject(NotificationService);
  private readonly dialog = inject(MatDialog);

  readonly categoryColor = categoryColor;
  readonly categoryTint = categoryTint;

  readonly loading = signal(true);
  readonly filtro = signal<Filtro>('todas');

  readonly mesRotulo = computed(() => format(this.monthState.month(), 'MMMM', { locale: ptBR }));
  readonly mesParams = computed(() => {
    this.monthState.month();
    return this.monthState.queryParams();
  });

  /** Total e quantidade de lançamentos do mês por categoria (cancelados ficam de fora). */
  private readonly porCategoria = computed(() => {
    const mapa = new Map<string, { total: number; qtd: number }>();
    for (const t of this.transactionService.transactions()) {
      if (!t.category_id || t.status === 'cancelled') continue;
      const atual = mapa.get(t.category_id) ?? { total: 0, qtd: 0 };
      atual.total += Number(t.amount) || 0;
      atual.qtd += 1;
      mapa.set(t.category_id, atual);
    }
    return mapa;
  });

  readonly itens = computed<CategoriaResumo[]>(() => {
    const f = this.filtro();
    const mapa = this.porCategoria();
    return this.categoryService.categories()
      .filter(c => f === 'todas' || c.transaction_type === f || c.transaction_type === 'both')
      .map(cat => ({ cat, ...(mapa.get(cat.id) ?? { total: 0, qtd: 0 }) }))
      .sort((a, b) => b.total - a.total || a.cat.name.localeCompare(b.cat.name, 'pt-BR'));
  });

  constructor() {
    // Recarrega os totais quando um lançamento muda em outra tela.
    effect(() => {
      this.events.version();
      untracked(() => void this.carregarMes());
    });
  }

  async ngOnInit(): Promise<void> {
    try {
      await Promise.all([this.categoryService.loadCategories(), this.carregarMes()]);
    } finally {
      this.loading.set(false);
    }
  }

  private async carregarMes(): Promise<void> {
    try {
      await this.transactionService.loadTransactions(format(this.monthState.month(), 'yyyy-MM-01'));
    } catch {
      // Sem os totais a tela continua útil; o erro aparece nas telas de lançamentos.
    }
  }

  openForm(category?: Category): void {
    this.dialog.open(CategoryFormComponent, {
      width: '480px',
      maxWidth: '96vw',
      panelClass: 'mp-dialog',
      data: { category, defaultType: this.filtro() === 'todas' ? undefined : this.filtro() }
    });
  }

  confirmDelete(cat: Category): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      panelClass: 'mp-dialog',
      data: {
        title: `Excluir "${cat.name}"?`,
        message: 'Os lançamentos desta categoria continuam salvos, mas ficam sem categoria.',
        confirmLabel: 'Excluir categoria',
        danger: true
      }
    });
    ref.afterClosed().subscribe(async confirmed => {
      if (!confirmed) return;
      try {
        await this.categoryService.deleteCategory(cat.id);
        this.notify.success('Categoria excluída.');
      } catch (err: any) {
        this.notify.error(err?.message ?? 'Não foi possível excluir a categoria. Tente de novo.');
      }
    });
  }

  typeLabel(type: string): string {
    return TYPE_LABELS[type] ?? type;
  }
}
