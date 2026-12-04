// src/app/features/auth/pages/auth-errors.ts
/** Traduz erros comuns do Supabase Auth para mensagens que dizem o que fazer. */
export function mensagemErroAuth(err: any, padrao: string): string {
  const msg: string = (err?.message ?? '').toString();
  const m = msg.toLowerCase();
  if (m.includes('invalid login credentials')) return 'E-mail ou senha incorretos. Confira e tente de novo.';
  if (m.includes('email not confirmed') || m.includes('verifique seu e-mail')) {
    return 'Seu e-mail ainda não foi confirmado. Abra o link que enviamos para sua caixa de entrada.';
  }
  if (m.includes('user already registered') || m.includes('already been registered')) {
    return 'Esse e-mail já tem conta. Entre ou recupere a senha.';
  }
  if (m.includes('email rate limit') || m.includes('over_email_send_rate_limit')) {
    return 'Muitos e-mails enviados na última hora. Tente de novo mais tarde.';
  }
  if (m.includes('rate limit') || m.includes('too many') || m.includes('security purposes')) {
    return 'Muitas tentativas seguidas. Espere um minuto e tente de novo.';
  }
  if (m.includes('password should be') || m.includes('weak password')) {
    return 'A senha é fraca demais. Use pelo menos 6 caracteres, misturando letras e números.';
  }
  if (m.includes('same password') || m.includes('different from the old')) {
    return 'A nova senha precisa ser diferente da anterior.';
  }
  if (m.includes('failed to fetch') || m.includes('network')) {
    return 'Sem conexão com o servidor. Verifique sua internet e tente de novo.';
  }
  return msg && /[à-úç]/i.test(msg) ? msg : padrao;
}

/** Força simples da senha (0–4). */
export function forcaSenha(senha: string): number {
  if (!senha) return 0;
  let n = 0;
  if (senha.length >= 6) n++;
  if (senha.length >= 10) n++;
  if (/[a-z]/i.test(senha) && /\d/.test(senha)) n++;
  if (/[^a-z0-9]/i.test(senha) || (/[a-z]/.test(senha) && /[A-Z]/.test(senha))) n++;
  return Math.min(4, n);
}

export const ROTULO_FORCA = ['', 'Fraca', 'Razoável', 'Boa', 'Forte'];
