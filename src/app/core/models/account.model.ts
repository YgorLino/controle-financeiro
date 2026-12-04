// src/app/core/models/account.model.ts
/** Conta/carteira de onde o dinheiro sai ou para onde entra (ex.: Nubank, Dinheiro). */
export interface Account {
  id: string;
  user_id: string;
  name: string;
  color: string;
  initial_balance: number;
  created_at: string;
  updated_at: string;
}

export interface AccountFormData {
  name: string;
  color: string;
}
