// src/app/core/services/account.service.ts
import { Injectable, inject, signal } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { AuthService } from './auth.service';
import { Account, AccountFormData } from '../models/account.model';

@Injectable({ providedIn: 'root' })
export class AccountService {
  private readonly supabase = inject(SupabaseService);
  private readonly auth = inject(AuthService);

  private readonly _accounts = signal<Account[]>([]);
  readonly accounts = this._accounts.asReadonly();

  private ordenar(lista: Account[]): Account[] {
    return [...lista].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }

  async loadAccounts(): Promise<void> {
    const { data, error } = await this.supabase.client
      .from('accounts')
      .select('*')
      .order('name');
    if (error) throw error;
    this._accounts.set(data ?? []);
  }

  async createAccount(form: AccountFormData): Promise<Account> {
    const user = this.auth.currentUser();
    if (!user) throw new Error('Não autenticado');
    const { data, error } = await this.supabase.client
      .from('accounts')
      .insert({ ...form, name: form.name.trim(), user_id: user.id })
      .select()
      .single();
    if (error) throw error;
    this._accounts.update(l => this.ordenar([...l, data]));
    return data;
  }

  async updateAccount(id: string, form: Partial<AccountFormData>): Promise<Account> {
    const payload = form.name !== undefined ? { ...form, name: form.name.trim() } : form;
    const { data, error } = await this.supabase.client
      .from('accounts')
      .update(payload)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    this._accounts.update(l => this.ordenar(l.map(a => a.id === id ? data : a)));
    return data;
  }

  /** Os lançamentos da conta continuam existindo, só ficam sem conta. */
  async deleteAccount(id: string): Promise<void> {
    const { error } = await this.supabase.client
      .from('accounts')
      .delete()
      .eq('id', id);
    if (error) throw error;
    this._accounts.update(l => l.filter(a => a.id !== id));
  }

  getById(id: string | null | undefined): Account | undefined {
    if (!id) return undefined;
    return this._accounts().find(a => a.id === id);
  }
}
