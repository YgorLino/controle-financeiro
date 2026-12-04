// src/app/core/services/transaction.service.ts
import { Injectable, inject, signal } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { AuthService } from './auth.service';
import {
  Transaction,
  TransactionFormData,
  DashboardSummary,
  TransactionStatus,
  MonthlyTrendPoint
} from '../models/transaction.model';
import { format, startOfMonth, parseISO } from 'date-fns';

@Injectable({ providedIn: 'root' })
export class TransactionService {
  private readonly supabase = inject(SupabaseService);
  private readonly auth = inject(AuthService);

  private readonly _transactions = signal<Transaction[]>([]);
  private readonly _loading = signal<boolean>(false);
  private readonly _currentMonth = signal<Date>(startOfMonth(new Date()));

  readonly transactions = this._transactions.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly currentMonth = this._currentMonth.asReadonly();

  setCurrentMonth(date: Date): void {
    this._currentMonth.set(startOfMonth(date));
  }

  getReferenceMonthString(date?: Date): string {
    return format(date ?? this._currentMonth(), 'yyyy-MM-01');
  }

  async loadTransactions(referenceMonth?: string): Promise<void> {
    this._loading.set(true);
    try {
      const month = referenceMonth ?? this.getReferenceMonthString();
      const { data, error } = await this.supabase.client
        .from('transactions')
        .select(`
          *,
          category:categories!category_id(id, name, color, transaction_type),
          account:accounts!account_id(id, name, color)
        `)
        .eq('reference_month', month)
        .order('created_at', { ascending: false });
      if (error) throw error;
      this._transactions.set(data ?? []);
    } finally {
      this._loading.set(false);
    }
  }

  async createTransaction(formData: TransactionFormData): Promise<Transaction> {
    const user = this.auth.currentUser();
    if (!user) throw new Error('Não autenticado');

    const { is_recurring, ...payload } = formData;

    const { data, error } = await this.supabase.client
      .from('transactions')
      .insert({ ...payload, user_id: user.id, amount: Number(formData.amount), account_id: formData.account_id || null })
      .select(`*, category:categories!category_id(id, name, color, transaction_type), account:accounts!account_id(id, name, color)`)
      .single();
    if (error) throw error;

    this._transactions.update(txns => [data, ...txns]);
    return data;
  }

  async updateTransaction(
    id: string,
    updates: Partial<TransactionFormData>
  ): Promise<Transaction> {
    const { is_recurring, ...payload } = updates as TransactionFormData;
    if ((payload as any).amount !== undefined) {
      (payload as any).amount = Number((payload as any).amount);
    }

    const { data, error } = await this.supabase.client
      .from('transactions')
      // Só mexe na conta quando ela vem no payload (ex.: marcar como pago não pode apagá-la).
      .update('account_id' in payload ? { ...payload, account_id: payload.account_id || null } : payload)
      .eq('id', id)
      .select(`*, category:categories!category_id(id, name, color, transaction_type), account:accounts!account_id(id, name, color)`)
      .single();
    if (error) throw error;

    this._transactions.update(txns => txns.map(t => t.id === id ? data : t));
    return data;
  }

  async deleteTransaction(id: string): Promise<void> {
    const { error } = await this.supabase.client
      .from('transactions')
      .delete()
      .eq('id', id);
    if (error) throw error;
    this._transactions.update(txns => txns.filter(t => t.id !== id));
  }

  async updateStatus(
    id: string,
    status: TransactionStatus,
    paymentDate?: string | null
  ): Promise<void> {
    const updates: Record<string, unknown> = { status };
    if (status === 'paid') {
      updates['payment_date'] = paymentDate ?? format(new Date(), 'yyyy-MM-dd');
    } else if (status === 'pending' || status === 'overdue' || status === 'cancelled') {
      updates['payment_date'] = null;
    }
    await this.updateTransaction(id, updates as Partial<TransactionFormData>);
  }

  async duplicateTransaction(transaction: Transaction): Promise<Transaction> {
    const formData: TransactionFormData = {
      description: `${transaction.description} (cópia)`,
      transaction_type: transaction.transaction_type,
      amount: transaction.amount,
      category_id: transaction.category_id,
      reference_month: transaction.reference_month,
      due_date: transaction.due_date,
      status: 'pending',
      payment_date: null,
      notes: transaction.notes,
      account_id: transaction.account_id,
      is_recurring: false
    };
    return this.createTransaction(formData);
  }

  async getDashboardSummary(referenceMonth: string): Promise<DashboardSummary> {
    const user = this.auth.currentUser();
    
    if (!user) {
      return {
        reference_month: referenceMonth,
        total_income: 0,
        total_expense: 0,
        balance: 0,
        total_paid: 0,
        total_pending: 0,
        pending_count: 0,
        overdue_count: 0,
        total_income_count: 0,
        total_expense_count: 0
      };
    }

    const { data, error } = await this.supabase.client
      .from('dashboard_summary')
      .select('*')
      .eq('reference_month', referenceMonth)
      .eq('user_id', user.id)
      .single();

    const { data: cashFlow } = await this.supabase.client
      .rpc('get_cash_flow_summary', { target_month: referenceMonth })
      .maybeSingle();

    if (error || !data) {
      return {
        reference_month: referenceMonth,
        total_income: 0,
        total_expense: 0,
        balance: 0,
        total_paid: 0,
        total_pending: 0,
        pending_count: 0,
        overdue_count: 0,
        total_income_count: 0,
        total_expense_count: 0,
        realized_income: 0,
        realized_expense: 0
      };
    }

    return {
      ...data,
      total_income: Number(data.total_income),
      total_expense: Number(data.total_expense),
      balance: Number(data.balance),
      total_paid: Number(data.total_paid),
      total_pending: Number(data.total_pending),
      realized_income: cashFlow ? Number((cashFlow as any).realized_income) : 0,
      realized_expense: cashFlow ? Number((cashFlow as any).realized_expense) : 0
    };
  }

  /**
   * Totais por mês de referência (competência) para os `months` meses que
   * terminam em `endMonth`, ignorando lançamentos cancelados.
   */
  async getMonthlyTrend(endMonth: string, months = 6): Promise<MonthlyTrendPoint[]> {
    const end = parseISO(endMonth);
    const start = new Date(end.getFullYear(), end.getMonth() - (months - 1), 1);
    const startStr = format(start, 'yyyy-MM-01');

    const { data, error } = await this.supabase.client
      .from('transactions')
      .select('reference_month, transaction_type, amount, status')
      .gte('reference_month', startStr)
      .lte('reference_month', endMonth)
      .neq('status', 'cancelled');
    if (error) throw error;

    const points: MonthlyTrendPoint[] = [];
    for (let i = 0; i < months; i++) {
      const d = new Date(start.getFullYear(), start.getMonth() + i, 1);
      points.push({ month: format(d, 'yyyy-MM-01'), income: 0, expense: 0 });
    }
    const byMonth = new Map(points.map(p => [p.month, p]));

    for (const row of data ?? []) {
      const point = byMonth.get(String(row.reference_month).slice(0, 10));
      if (!point) continue;
      const amount = Number(row.amount) || 0;
      if (row.transaction_type === 'income') point.income += amount;
      else point.expense += amount;
    }
    return points;
  }

  async copyPreviousMonth(targetMonth: string): Promise<number> {
    const targetDate = parseISO(targetMonth);
    const prevMonth = new Date(targetDate.getFullYear(), targetDate.getMonth() - 1, 1);
    const prevMonthStr = format(prevMonth, 'yyyy-MM-01');

    const { data: prevTransactions, error } = await this.supabase.client
      .from('transactions')
      .select('*')
      .eq('reference_month', prevMonthStr);

    if (error) throw error;
    if (!prevTransactions || prevTransactions.length === 0) return 0;

    const user = this.auth.currentUser();
    if (!user) throw new Error('Não autenticado');

    const recurringIds = [
      ...new Set(
        prevTransactions
          .map((t: Transaction) => t.recurring_transaction_id)
          .filter((id): id is string => Boolean(id))
      )
    ];

    const existingRecurringIds = new Set<string>();
    if (recurringIds.length > 0) {
      const { data: existingRecurring, error: existingError } = await this.supabase.client
        .from('transactions')
        .select('recurring_transaction_id')
        .eq('reference_month', targetMonth)
        .in('recurring_transaction_id', recurringIds);

      if (existingError) throw existingError;
      for (const transaction of existingRecurring ?? []) {
        if (transaction.recurring_transaction_id) {
          existingRecurringIds.add(transaction.recurring_transaction_id);
        }
      }
    }

    const transactionsToCopy = prevTransactions.filter(
      (t: Transaction) => !t.recurring_transaction_id || !existingRecurringIds.has(t.recurring_transaction_id)
    );
    if (transactionsToCopy.length === 0) return 0;

    const newTransactions = transactionsToCopy.map((t: Transaction) => ({
      description: t.description,
      transaction_type: t.transaction_type,
      amount: t.amount,
      category_id: t.category_id,
      reference_month: targetMonth,
      due_date: this.moveDueDateToMonth(t.due_date, targetDate),
      status: 'pending' as TransactionStatus,
      payment_date: null,
      notes: t.notes,
      recurring_transaction_id: t.recurring_transaction_id,
      account_id: t.account_id,
      user_id: user.id
    }));

    const { error: insertError } = await this.supabase.client
      .from('transactions')
      .insert(newTransactions);

    if (insertError) throw insertError;
    return newTransactions.length;
  }

  private moveDueDateToMonth(dueDate: string | null, targetMonth: Date): string | null {
    if (!dueDate) return null;

    const sourceDay = parseISO(dueDate).getDate();
    const lastDayOfTargetMonth = new Date(
      targetMonth.getFullYear(),
      targetMonth.getMonth() + 1,
      0
    ).getDate();
    const targetDueDate = new Date(
      targetMonth.getFullYear(),
      targetMonth.getMonth(),
      Math.min(sourceDay, lastDayOfTargetMonth)
    );

    return format(targetDueDate, 'yyyy-MM-dd');
  }

  async getFuturePendingInstallments(recurringId: string, currentReferenceMonth: string): Promise<Transaction[]> {
    const { data, error } = await this.supabase.client
      .from('transactions')
      .select('*')
      .eq('recurring_transaction_id', recurringId)
      .in('status', ['pending', 'overdue'])
      .gt('reference_month', currentReferenceMonth)
      .order('reference_month', { ascending: true });
    
    if (error) throw error;
    return data ?? [];
  }

  async amortizeInstallments(transactionIds: string[]): Promise<void> {
    if (!transactionIds.length) return;
    const paymentDate = format(new Date(), 'yyyy-MM-dd');
    const updates = transactionIds.map(id => 
      this.supabase.client
        .from('transactions')
        .update({ status: 'paid', payment_date: paymentDate })
        .eq('id', id)
    );
    await Promise.all(updates);
  }

  /**
   * Zera a conta: apaga lançamentos, recorrências, categorias, contas e cartões
   * do usuário logado (tudo numa transação só, no banco). Perfil e assinatura ficam.
   */
  async resetAllData(): Promise<void> {
    const { error } = await this.supabase.client.rpc('reset_my_data');
    if (error) throw error;
    this._transactions.set([]);
  }
}
