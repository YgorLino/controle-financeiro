// src/app/features/recurring-transactions/pages/recurring-transactions.component.ts
import {
  Component, ChangeDetectionStrategy, OnInit, inject,
  signal, computed, TemplateRef, viewChild
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialogModule, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { RecurringTransactionService } from '../../../core/services/recurring-transaction.service';
import { TransactionService } from '../../../core/services/transaction.service';
import { CategoryService } from '../../../core/services/category.service';
import { NotificationService } from '../../../core/services/notification.service';
import { RecurringTransaction, RecurringFormData, RecurringFrequency } from '../../../core/models/recurring-transaction.model';
import { TransactionType } from '../../../core/models/transaction.model';
import { DeleteRecurringDialogComponent } from '../../../shared/components/delete-recurring-dialog/delete-recurring-dialog.component';
import { CategoryFormComponent } from '../../categories/components/category-form/category-form.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { MonthSelectorComponent } from '../../../shared/components/month-selector/month-selector.component';
import { MoneyComponent, formatBRL } from '../../../shared/components/money/money.component';
import { MonthStateService } from '../../../core/services/month-state.service';
import { LancamentosEventsService } from '../../../core/services/lancamentos-events.service';
import { categoryColor, categoryTint } from '../../../shared/utils/category-color.utils';
import { differenceInCalendarMonths, format, parseISO, startOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';

/** Situação de uma compra parcelada no mês selecionado (calculada pelas datas). */
interface Parcelamento {
  atual: number;
  total: number;
  faltam: number;
  pct: number;
  fase: 'antes' | 'andamento' | 'quitada';
}

/** Quanto uma recorrência pesa por mês, conforme a frequência. */
const POR_MES: Record<string, number> = { monthly: 1, weekly: 52 / 12, yearly: 1 / 12 };

const FREQ_LABELS: Record<string, string> = {
  monthly: 'Mensal',
  weekly: 'Semanal',
  yearly: 'Anual'
};

@Component({
  selector: 'app-recurring-transactions',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule, NgTemplateOutlet,
    MatButtonModule, MatIconModule, MatDialogModule, MatMenuModule,
    MatTooltipModule,
    MatFormFieldModule, MatInputModule, MatSelectModule,
    MatProgressSpinnerModule, MatDatepickerModule,
    MatNativeDateModule, MatSlideToggleModule,
    EmptyStateComponent, MonthSelectorComponent, MoneyComponent
  ],
  templateUrl: './recurring-transactions.component.html',
  styleUrl: './recurring-transactions.component.scss'
})
export class RecurringTransactionsComponent implements OnInit {
  readonly recurringService = inject(RecurringTransactionService);
  readonly categoryService = inject(CategoryService);
  private readonly transactionService = inject(TransactionService);
  private readonly notify = inject(NotificationService);
  private readonly dialog = inject(MatDialog);
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly monthState = inject(MonthStateService);
  private readonly events = inject(LancamentosEventsService);

  readonly categoryColor = categoryColor;
  readonly categoryTint = categoryTint;
  readonly formatBRL = formatBRL;

  readonly loading = signal(false);
  readonly generating = signal(false);
  readonly formLoading = signal(false);
  readonly editingRecurring = signal<RecurringTransaction | null>(null);
  readonly currentMonthDate = signal(this.monthState.month());

  private readonly formTpl = viewChild.required<TemplateRef<unknown>>('formTpl');
  private formRef: MatDialogRef<unknown> | null = null;

  readonly recurring = this.recurringService.recurring;

  readonly assinaturas = computed(() =>
    this.recurring().filter(r => r.recurrence_type !== 'installment')
      .sort((a, b) => Number(b.is_active) - Number(a.is_active) || a.due_day - b.due_day));
  readonly parceladas = computed(() =>
    this.recurring().filter(r => r.recurrence_type === 'installment')
      .sort((a, b) => Number(b.is_active) - Number(a.is_active) || a.due_day - b.due_day));

  /** Total mensal das contas fixas (saídas ativas), já convertido para "por mês". */
  readonly totalFixasMes = computed(() =>
    this.assinaturas()
      .filter(r => r.is_active && r.transaction_type === 'expense')
      .reduce((s, r) => s + Number(r.amount) * (POR_MES[r.frequency] ?? 1), 0));

  /** Parcelas que caem no mês selecionado. */
  readonly totalParcelasMes = computed(() =>
    this.parceladas()
      .filter(r => r.is_active && r.transaction_type === 'expense' && this.parcelamento(r)?.fase === 'andamento')
      .reduce((s, r) => s + Number(r.amount), 0));

  readonly mesRotulo = computed(() => format(this.currentMonthDate(), "MMMM 'de' yyyy", { locale: ptBR }));

  readonly form = this.fb.group({
    recurrence_type: ['subscription' as 'subscription' | 'installment', Validators.required],
    installments: [null as number | null],
    transaction_type: ['expense' as TransactionType, Validators.required],
    frequency: ['monthly' as RecurringFrequency, Validators.required],
    description: ['', Validators.required],
    amount: [null as number | null, [Validators.required, Validators.min(0.01)]],
    due_day: [1, [Validators.required, Validators.min(1), Validators.max(28)]],
    category_id: [''],
    start_date_obj: [new Date(), Validators.required],
    end_date_obj: [null as Date | null],
    notes: ['']
  });

  async ngOnInit(): Promise<void> {
    this.currentMonthDate.set(this.monthState.init(this.route));
    this.loading.set(true);
    try {
      await Promise.all([
        this.recurringService.loadRecurring(),
        this.categoryService.loadCategories()
      ]);
    } finally {
      this.loading.set(false);
    }
  }

  onMonthChanged(date: Date): void {
    this.monthState.set(date, this.route);
    this.currentMonthDate.set(this.monthState.month());
  }

  /** Parcela do mês selecionado, contada a partir da data de início. */
  parcelamento(r: RecurringTransaction): Parcelamento | null {
    if (r.recurrence_type !== 'installment' || !r.installments) return null;
    const total = r.installments;
    const atual = differenceInCalendarMonths(this.currentMonthDate(), startOfMonth(parseISO(r.start_date))) + 1;
    const fase = atual < 1 ? 'antes' : atual > total ? 'quitada' : 'andamento';
    const n = Math.min(Math.max(atual, 0), total);
    return {
      atual: n,
      total,
      faltam: (total - n) * Number(r.amount),
      pct: Math.round((n / total) * 100),
      fase
    };
  }

  inicioRotulo(r: RecurringTransaction): string {
    return format(parseISO(r.start_date), 'MMM/yy', { locale: ptBR });
  }

  freqTexto(r: RecurringTransaction): string {
    return r.frequency === 'monthly' ? `Todo dia ${r.due_day}` : `${this.freqLabel(r.frequency)} · dia ${r.due_day}`;
  }

  openForm(recurring?: RecurringTransaction): void {
    this.editingRecurring.set(recurring ?? null);
    if (recurring) {
      this.form.patchValue({
        recurrence_type: recurring.recurrence_type ?? 'subscription',
        installments: recurring.installments ?? null,
        transaction_type: recurring.transaction_type,
        frequency: recurring.frequency,
        description: recurring.description,
        amount: recurring.recurrence_type === 'installment' ? recurring.amount * (recurring.installments || 1) : recurring.amount,
        due_day: recurring.due_day,
        category_id: recurring.category_id ?? '',
        start_date_obj: new Date(recurring.start_date + 'T12:00:00'),
        end_date_obj: recurring.end_date ? new Date(recurring.end_date + 'T12:00:00') : null,
        notes: recurring.notes ?? ''
      });
    } else {
      this.form.reset({
        recurrence_type: 'subscription',
        installments: null,
        transaction_type: 'expense',
        frequency: 'monthly',
        due_day: 1,
        start_date_obj: new Date()
      });
    }
    const mobile = window.innerWidth < 768;
    this.formRef = this.dialog.open(this.formTpl(), {
      width: mobile ? '100vw' : '560px',
      maxWidth: mobile ? '100vw' : '96vw',
      maxHeight: mobile ? '92vh' : '90vh',
      position: mobile ? { bottom: '0' } : undefined,
      panelClass: mobile ? ['mp-dialog', 'mp-sheet'] : ['mp-dialog'],
      autoFocus: '#rec-desc'
    });
    this.formRef.afterClosed().subscribe(() => {
      this.formRef = null;
      this.editingRecurring.set(null);
    });
  }

  closeForm(): void {
    this.formRef?.close();
  }

  async onSave(): Promise<void> {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    
    const v = this.form.value;
    if (v.recurrence_type === 'installment' && (!v.installments || v.installments <= 0)) {
      this.notify.error('Por favor, informe um número válido de parcelas.');
      return;
    }

    this.formLoading.set(true);
    try {
      const payload: RecurringFormData = {
        recurrence_type: v.recurrence_type as 'subscription' | 'installment',
        installments: v.installments ? Number(v.installments) : null,
        transaction_type: v.transaction_type as TransactionType,
        frequency: v.frequency as RecurringFrequency,
        description: v.description!,
        amount: v.recurrence_type === 'installment' && v.installments ? Number(v.amount) / Number(v.installments) : Number(v.amount),
        due_day: Number(v.due_day),
        category_id: v.category_id || null,
        start_date: format(v.start_date_obj as Date, 'yyyy-MM-dd'),
        end_date: v.end_date_obj ? format(v.end_date_obj as Date, 'yyyy-MM-dd') : null,
        notes: v.notes || null
      };

      const editing = this.editingRecurring();
      if (editing) {
        await this.recurringService.update(editing.id, payload);
        this.notify.success('Recorrência atualizada.');
      } else {
        await this.recurringService.create(payload);
        this.notify.success('Recorrência criada.');
      }
      this.events.changed();
      this.closeForm();
    } catch (err: any) {
      this.notify.error(err?.message ?? 'Não foi possível salvar a recorrência.');
    } finally {
      this.formLoading.set(false);
    }
  }

  async toggleActive(r: RecurringTransaction, isActive: boolean, chave?: { checked: boolean }): Promise<void> {
    try {
      await this.recurringService.toggleActive(r.id, isActive);
      this.notify.success(isActive ? `"${r.description}" voltou a valer.` : `"${r.description}" pausada.`);
    } catch {
      // A chave já mudou na tela; volta para o estado real.
      if (chave) chave.checked = !isActive;
      this.notify.error('Não foi possível alterar o status da recorrência.');
    }
  }

  openCategoryForm(): void {
    const dialogRef = this.dialog.open(CategoryFormComponent, {
      width: '480px',
      maxWidth: '96vw',
      panelClass: 'mp-dialog',
      data: { defaultType: this.form.get('transaction_type')?.value }
    });

    dialogRef.afterClosed().subscribe((newCategoryId: any) => {
      if (newCategoryId) {
        this.form.patchValue({ category_id: newCategoryId });
      }
    });
  }

  confirmDelete(r: RecurringTransaction): void {
    const ref = this.dialog.open(DeleteRecurringDialogComponent, {
      width: '480px',
      maxWidth: '96vw',
      panelClass: 'mp-dialog',
      data: { recurring: r }
    });
    
    ref.afterClosed().subscribe(async (result: any) => {
      if (!result) return;
      try {
        await this.recurringService.delete(r.id, result.deleteFuture);
        this.events.changed();
        this.notify.success('Recorrência excluída.');
      } catch {
        this.notify.error('Não foi possível excluir a recorrência.');
      }
    });
  }

  async generateForMonth(): Promise<void> {
    this.generating.set(true);
    try {
      const monthStr = format(startOfMonth(this.currentMonthDate()), 'yyyy-MM-01');
      const count = await this.recurringService.generateForMonth(monthStr);
      if (count > 0) {
        this.events.changed();
        this.notify.success(count === 1 ? '1 lançamento criado neste mês.' : `${count} lançamentos criados neste mês.`);
      } else {
        this.notify.info('Tudo em dia: as contas fixas deste mês já estão lançadas.');
      }
    } catch {
      this.notify.error('Não foi possível criar os lançamentos. Tente de novo.');
    } finally {
      this.generating.set(false);
    }
  }

  freqLabel(freq: string): string {
    return FREQ_LABELS[freq] ?? freq;
  }

  formatDate(date: string | null): string {
    if (!date) return '—';
    return new Date(date + 'T12:00:00').toLocaleDateString('pt-BR');
  }

  readonly installmentTexto = () => formatBRL(this.installmentValue);

  get installmentValue(): number {
    const amount = Number(this.form.get('amount')?.value) || 0;
    const installments = Number(this.form.get('installments')?.value) || 1;
    return amount / installments;
  }
}
