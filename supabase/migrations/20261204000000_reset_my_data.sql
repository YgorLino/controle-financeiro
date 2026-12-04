-- ============================================================
-- Zerar conta: apaga todos os dados financeiros do próprio usuário.
-- Mantém login, perfil (nome, tema) e a assinatura/teste grátis,
-- para que zerar não dê um novo período de teste nem perca o que foi pago.
-- ============================================================

CREATE OR REPLACE FUNCTION public.reset_my_data()
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    uid UUID := auth.uid();
    n_transactions INT;
    n_recurring INT;
    n_categories INT;
    n_accounts INT;
    n_cards INT;
BEGIN
    IF uid IS NULL THEN
        RAISE EXCEPTION 'Não autenticado' USING ERRCODE = '42501';
    END IF;

    -- Ordem: filhos antes dos pais (transações apontam para recorrências, categorias e contas).
    DELETE FROM public.transactions WHERE user_id = uid;
    GET DIAGNOSTICS n_transactions = ROW_COUNT;

    DELETE FROM public.recurring_transactions WHERE user_id = uid;
    GET DIAGNOSTICS n_recurring = ROW_COUNT;

    DELETE FROM public.categories WHERE user_id = uid;
    GET DIAGNOSTICS n_categories = ROW_COUNT;

    DELETE FROM public.accounts WHERE user_id = uid;
    GET DIAGNOSTICS n_accounts = ROW_COUNT;

    DELETE FROM public.credit_cards WHERE user_id = uid;
    GET DIAGNOSTICS n_cards = ROW_COUNT;

    RETURN json_build_object(
        'transactions', n_transactions,
        'recurring_transactions', n_recurring,
        'categories', n_categories,
        'accounts', n_accounts,
        'credit_cards', n_cards
    );
END;
$$;

COMMENT ON FUNCTION public.reset_my_data() IS
    'Apaga lançamentos, recorrências, categorias, contas e cartões do usuário logado. Mantém perfil e assinatura.';

REVOKE ALL ON FUNCTION public.reset_my_data() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reset_my_data() TO authenticated;
