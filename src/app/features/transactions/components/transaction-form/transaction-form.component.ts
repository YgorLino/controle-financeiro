// src/app/features/transactions/components/transaction-form/transaction-form.component.ts
import {
  Component, ChangeDetectionStrategy, inject, signal, computed, OnInit
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef, MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatChipsModule } from '@angular/material/chips';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RecurringTransactionService } from '../../../../core/services/recurring-transaction.service';
import { categoryColor } from '../../../../shared/utils/category-color.utils';
import { formatBRL } from '../../../../shared/components/money/money.component';
import { TransactionService } from '../../../../core/services/transaction.service';
import { CategoryService } from '../../../../core/services/category.service';
import { AccountService } from '../../../../core/services/account.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { Transaction, TransactionStatus, TransactionType } from '../../../../core/models/transaction.model';
import { Category } from '../../../../core/models/category.model';
import { CategoryFormComponent } from '../../../categories/components/category-form/category-form.component';
import { format, startOfMonth } from 'date-fns';

const FORMATO = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export interface TransactionFormDialogData {
  transaction?: Transaction;
  defaultType?: TransactionType;
  defaultMonth?: string;
}

@Component({
  selector: 'app-transaction-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule, ReactiveFormsModule, MatDialogModule,
    MatFormFieldModule, MatInputModule, MatSelectModule,
    MatButtonModule, MatIconModule, MatDatepickerModule,
    MatNativeDateModule, MatProgressSpinnerModule,
    MatCheckboxModule, MatChipsModule, MatDividerModule, MatTooltipModule
  ],
  templateUrl: './transaction-form.component.html',
  styleUrl: './transaction-form.component.scss'
})
export class TransactionFormComponent implements OnInit {
  private readonly dialogRef = inject(MatDialogRef<TransactionFormComponent>);
  private readonly transactionService = inject(TransactionService);
  private readonly categoryService = inject(CategoryService);
  private readonly notify = inject(NotificationService);
  private readonly fb = inject(FormBuilder);
  private readonly dialog = inject(MatDialog);
  private readonly recurringService = inject(RecurringTransactionService);
  private readonly accountService = inject(AccountService);
  readonly contas = this.accountService.accounts;

  readonly categoryColor = categoryColor;
  readonly formatBRL = formatBRL;
  /** Texto exibido no campo de valor (máscara R$). */
  readonly valorTexto = signal('');
  /** Como o lançamento se repete (só na criação). */
  readonly repeticao = signal<'nao' | 'mensal' | 'parcelado'>('nao');
  readonly parcelas = signal(2);

  readonly data: TransactionFormDialogData = inject(MAT_DIALOG_DATA) ?? {};

  readonly loading = signal(false);
  readonly showPaymentDate = signal(false);
  readonly availableCategories = signal<Category[]>([]);
  get isEdit(): boolean {
    return !!this.data.transaction;
  }

  readonly form = this.fb.group({
    transaction_type: [this.data.defaultType ?? 'expense', Validators.required],
    description: ['', [Validators.required, Validators.minLength(1)]],
    amount: [null as number | null, [Validators.required, Validators.min(0.01)]],
    category_id: [null as string | null],
    account_id: [null as string | null],
    reference_month_date: [null as Date | null, Validators.required],
    due_date_obj: [null as Date | null],
    status: ['pending' as TransactionStatus, Validators.required],
    payment_date_obj: [null as Date | null],
    notes: ['']
  });

  readonly tipoAtual = toSignal(this.form.controls.transaction_type.valueChanges, { initialValue: this.form.controls.transaction_type.value });
  readonly valorAtual = toSignal(this.form.controls.amount.valueChanges, { initialValue: null as number | null });
  readonly valorParcela = computed(() => {
    const v = Number(this.valorAtual()) || 0;
    return v / Math.max(1, this.parcelas());
  });

  setTipo(tipo: TransactionType): void {
    if (this.form.controls.transaction_type.value === tipo) return;
    this.form.patchValue({ transaction_type: tipo });
    this.onTypeChange();
  }

  /** Máscara de moeda: os dígitos digitados viram centavos. */
  onValorInput(ev: Event): void {
    const el = ev.target as HTMLInputElement;
    const digitos = el.value.replace(/\D/g, '').slice(0, 11);
    const numero = digitos ? Number(digitos) / 100 : null;
    this.form.controls.amount.setValue(numero);
    this.form.controls.amount.markAsDirty();
    const texto = numero === null ? '' : FORMATO.format(numero);
    this.valorTexto.set(texto);
    el.value = texto;
  }

  setParcelas(v: string): void {
    const n = Math.round(Number(v));
    this.parcelas.set(Number.isFinite(n) ? Math.min(120, Math.max(2, n)) : 2);
  }

  async ngOnInit(): Promise<void> {
    await Promise.all([
      this.categoryService.loadCategories(),
      this.accountService.loadAccounts().catch(() => undefined)
    ]);
    this.updateAvailableCategories();

    if (this.data.transaction) {
      const t = this.data.transaction;
      this.form.patchValue({
        transaction_type: t.transaction_type,
        description: t.description,
        amount: t.amount,
        category_id: t.category_id,
        account_id: t.account_id,
        reference_month_date: t.reference_month ? new Date(t.reference_month + 'T12:00:00') : null,
        due_date_obj: t.due_date ? new Date(t.due_date + 'T12:00:00') : null,
        status: t.status,
        payment_date_obj: t.payment_date ? new Date(t.payment_date + 'T12:00:00') : null,
        notes: t.notes ?? ''
      });
      this.updateAvailableCategories();
      this.valorTexto.set(FORMATO.format(Number(t.amount) || 0));
      this.showPaymentDate.set(t.status === 'paid');
    } else if (this.data.defaultMonth) {
      this.form.patchValue({
        reference_month_date: new Date(this.data.defaultMonth + 'T12:00:00')
      });
    } else {
      this.form.patchValue({
        reference_month_date: startOfMonth(new Date())
      });
    }

    this.onStatusChange();
  }

  onTypeChange(): void {
    this.form.patchValue({ category_id: null });
    this.updateAvailableCategories();
  }

  onStatusChange(): void {
    const status = this.form.get('status')?.value;
    const isPaid = status === 'paid';
    this.showPaymentDate.set(isPaid);
    
    if (isPaid) {
      if (!this.form.get('payment_date_obj')?.value) {
        this.form.patchValue({ payment_date_obj: new Date() });
      }
    }
  }

  onMonthSelected(event: Date, picker: any): void {
    const d = startOfMonth(event);
    this.form.patchValue({ reference_month_date: d });
    picker.close();
  }

  private updateAvailableCategories(): void {
    const type = this.form.get('transaction_type')?.value;
    if (type === 'income') {
      this.availableCategories.set(this.categoryService.incomeCategories());
    } else if (type === 'expense') {
      this.availableCategories.set(this.categoryService.expenseCategories());
    } else {
      this.availableCategories.set(this.categoryService.categories());
    }
  }

  openCategoryForm(): void {
    const dialogRef = this.dialog.open(CategoryFormComponent, {
      width: '440px',
      maxWidth: '96vw',
      panelClass: 'mp-dialog',
      data: { defaultType: this.form.get('transaction_type')?.value }
    });

    dialogRef.afterClosed().subscribe((newCategoryId: any) => {
      if (newCategoryId) {
        this.updateAvailableCategories();
        this.form.patchValue({ category_id: newCategoryId });
      }
    });
  }

  async onSave(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    try {
      const v = this.form.value;
      const refDate = v.reference_month_date as Date;
      const referenceMonth = format(startOfMonth(refDate), 'yyyy-MM-01');
      const dueDate = v.due_date_obj ? format(v.due_date_obj as Date, 'yyyy-MM-dd') : null;
      const paymentDate = v.payment_date_obj ? format(v.payment_date_obj as Date, 'yyyy-MM-dd') : null;

      const payload = {
        description: v.description as string,
        transaction_type: v.transaction_type as 'income' | 'expense',
        amount: Number(v.amount),
        category_id: (v.category_id as string | null) || null,
        account_id: (v.account_id as string | null) || null,
        reference_month: referenceMonth,
        due_date: dueDate,
        status: v.status as TransactionStatus,
        payment_date: paymentDate,
        notes: v.notes || null,
        is_recurring: false
      };

      const repeticao = this.repeticao();
      if (this.isEdit && this.data.transaction) {
        await this.transactionService.updateTransaction(this.data.transaction.id, payload);
        this.notify.success('Lançamento atualizado.');
      } else if (repeticao === 'nao') {
        await this.transactionService.createTransaction(payload);
        this.notify.success('Lançamento salvo.');
      } else {
        // Repetir/parcelar usa as recorrências que o app já tem.
        const diaVenc = v.due_date_obj ? (v.due_date_obj as Date).getDate() : 10;
        const base = {
          transaction_type: payload.transaction_type,
          frequency: 'monthly' as const,
          description: payload.description,
          due_day: Math.min(28, Math.max(1, diaVenc)),
          category_id: payload.category_id,
          start_date: referenceMonth,
          end_date: null,
          notes: payload.notes
        };
        if (repeticao === 'parcelado') {
          const n = this.parcelas();
          await this.recurringService.create({ ...base, recurrence_type: 'installment', installments: n, amount: payload.amount / n });
          this.notify.success(`Compra parcelada em ${n}x salva.`);
        } else {
          await this.recurringService.create({ ...base, recurrence_type: 'subscription', installments: null, amount: payload.amount });
          await this.recurringService.generateForMonth(referenceMonth);
          this.notify.success('Lançamento salvo. Ele vai se repetir todo mês.');
        }
      }

      this.dialogRef.close(true);
    } catch (err: any) {
      this.notify.error(err?.message ?? 'Não foi possível salvar o lançamento. Tente de novo.');
    } finally {
      this.loading.set(false);
    }
  }
}
