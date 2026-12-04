-- ============================================================
-- Corrige reset_my_data(): o banco de produção não tem todas as tabelas
-- do esquema local (ex.: credit_cards), e o DELETE numa tabela inexistente
-- derrubava a função inteira. Agora só apaga das tabelas que existem.
-- Comportamento igual ao anterior: apaga os dados financeiros do usuário
-- logado numa transação só e mantém login, perfil e assinatura/teste grátis.
-- ============================================================

CREATE OR REPLACE FUNCTION public.reset_my_data()
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    uid UUID := auth.uid();
    tabela TEXT;
    apagados INT;
    resultado JSONB := '{}'::jsonb;
BEGIN
    IF uid IS NULL THEN
        RAISE EXCEPTION 'Não autenticado' USING ERRCODE = '42501';
    END IF;

    -- Ordem: filhos antes dos pais (transações apontam para recorrências, categorias e contas).
    FOREACH tabela IN ARRAY ARRAY[
        'transactions', 'recurring_transactions', 'categories', 'accounts', 'credit_cards'
    ] LOOP
        IF to_regclass('public.' || tabela) IS NOT NULL THEN
            EXECUTE format('DELETE FROM public.%I WHERE user_id = $1', tabela) USING uid;
            GET DIAGNOSTICS apagados = ROW_COUNT;
            resultado := resultado || jsonb_build_object(tabela, apagados);
        END IF;
    END LOOP;

    RETURN resultado::json;
END;
$$;

COMMENT ON FUNCTION public.reset_my_data() IS
    'Apaga lançamentos, recorrências, categorias, contas e cartões (as tabelas que existirem) do usuário logado. Mantém perfil e assinatura.';

REVOKE ALL ON FUNCTION public.reset_my_data() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reset_my_data() TO authenticated;
