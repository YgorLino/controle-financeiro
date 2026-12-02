-- ============================================================
-- CONTROLE MAGUINHO — Categorias Padrão + Seed de Teste
-- seed.sql — Execute APENAS em ambiente de desenvolvimento
-- ============================================================

-- Cria um usuário de teste FICTÍCIO (só no Supabase local, via `supabase start`
-- ou `supabase db reset`). Nunca rode em produção.
--   E-mail: teste@meuspregos.local
--   Senha:  teste123456
-- O perfil é criado pelo gatilho on_auth_user_created; o teste grátis começa
-- no primeiro login, como para qualquer usuário.

INSERT INTO auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, recovery_token,
    email_change_token_new, email_change
) VALUES (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-4111-8111-111111111111',
    'authenticated', 'authenticated',
    'teste@meuspregos.local',
    crypt('teste123456', gen_salt('bf')),
    NOW(),
    '{"provider":"email","providers":["email"]}',
    '{"name":"Ana Teste"}',
    NOW(), NOW(), '', '', '', ''
) ON CONFLICT (id) DO NOTHING;

INSERT INTO auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
) VALUES (
    gen_random_uuid(),
    '11111111-1111-4111-8111-111111111111',
    '11111111-1111-4111-8111-111111111111',
    '{"sub":"11111111-1111-4111-8111-111111111111","email":"teste@meuspregos.local","email_verified":true}',
    'email', NOW(), NOW(), NOW()
) ON CONFLICT DO NOTHING;

DO $$
DECLARE
    v_user_id UUID := '11111111-1111-4111-8111-111111111111'::UUID; -- usuário de teste acima
    v_agosto DATE := DATE_TRUNC('month', CURRENT_DATE)::DATE;      -- mês atual, para já abrir com dados

    -- IDs das categorias para referência nos lançamentos
    cat_salario          UUID;
    cat_vale_alimentacao UUID;
    cat_renda_extra      UUID;
    cat_reembolso        UUID;
    cat_outros_rec       UUID;
    cat_moradia          UUID;
    cat_alimentacao      UUID;
    cat_transporte       UUID;
    cat_saude            UUID;
    cat_educacao         UUID;
    cat_assinaturas      UUID;
    cat_cartao           UUID;
    cat_financiamento    UUID;
    cat_lazer            UUID;
    cat_compras          UUID;
    cat_impostos         UUID;
    cat_outras_desp      UUID;
BEGIN

-- ============================================================
-- CATEGORIAS PADRÃO (income)
-- ============================================================

INSERT INTO public.categories (id, user_id, name, color, transaction_type, is_default)
VALUES
    (gen_random_uuid(), v_user_id, 'Salário',              '#10B981', 'income', TRUE),
    (gen_random_uuid(), v_user_id, 'Vale-alimentação',     '#34D399', 'income', TRUE),
    (gen_random_uuid(), v_user_id, 'Renda extra',          '#6EE7B7', 'income', TRUE),
    (gen_random_uuid(), v_user_id, 'Reembolso',            '#A7F3D0', 'income', TRUE),
    (gen_random_uuid(), v_user_id, 'Outros recebimentos',  '#D1FAE5', 'income', TRUE)
ON CONFLICT (user_id, name) DO NOTHING;

-- Recuperar IDs gerados
SELECT id INTO cat_salario          FROM public.categories WHERE user_id = v_user_id AND name = 'Salário';
SELECT id INTO cat_vale_alimentacao FROM public.categories WHERE user_id = v_user_id AND name = 'Vale-alimentação';
SELECT id INTO cat_renda_extra      FROM public.categories WHERE user_id = v_user_id AND name = 'Renda extra';
SELECT id INTO cat_reembolso        FROM public.categories WHERE user_id = v_user_id AND name = 'Reembolso';
SELECT id INTO cat_outros_rec       FROM public.categories WHERE user_id = v_user_id AND name = 'Outros recebimentos';

-- ============================================================
-- CATEGORIAS PADRÃO (expense)
-- ============================================================

INSERT INTO public.categories (id, user_id, name, color, transaction_type, is_default)
VALUES
    (gen_random_uuid(), v_user_id, 'Moradia',          '#6366F1', 'expense', TRUE),
    (gen_random_uuid(), v_user_id, 'Alimentação',      '#F59E0B', 'expense', TRUE),
    (gen_random_uuid(), v_user_id, 'Transporte',       '#3B82F6', 'expense', TRUE),
    (gen_random_uuid(), v_user_id, 'Saúde',            '#EC4899', 'expense', TRUE),
    (gen_random_uuid(), v_user_id, 'Educação',         '#8B5CF6', 'expense', TRUE),
    (gen_random_uuid(), v_user_id, 'Assinaturas',      '#14B8A6', 'expense', TRUE),
    (gen_random_uuid(), v_user_id, 'Cartão de crédito','#EF4444', 'expense', TRUE),
    (gen_random_uuid(), v_user_id, 'Financiamento',    '#F97316', 'expense', TRUE),
    (gen_random_uuid(), v_user_id, 'Lazer',            '#A855F7', 'expense', TRUE),
    (gen_random_uuid(), v_user_id, 'Compras',          '#84CC16', 'expense', TRUE),
    (gen_random_uuid(), v_user_id, 'Impostos',         '#64748B', 'expense', TRUE),
    (gen_random_uuid(), v_user_id, 'Outras despesas',  '#94A3B8', 'expense', TRUE)
ON CONFLICT (user_id, name) DO NOTHING;

SELECT id INTO cat_moradia       FROM public.categories WHERE user_id = v_user_id AND name = 'Moradia';
SELECT id INTO cat_alimentacao   FROM public.categories WHERE user_id = v_user_id AND name = 'Alimentação';
SELECT id INTO cat_transporte    FROM public.categories WHERE user_id = v_user_id AND name = 'Transporte';
SELECT id INTO cat_saude         FROM public.categories WHERE user_id = v_user_id AND name = 'Saúde';
SELECT id INTO cat_educacao      FROM public.categories WHERE user_id = v_user_id AND name = 'Educação';
SELECT id INTO cat_assinaturas   FROM public.categories WHERE user_id = v_user_id AND name = 'Assinaturas';
SELECT id INTO cat_cartao        FROM public.categories WHERE user_id = v_user_id AND name = 'Cartão de crédito';
SELECT id INTO cat_financiamento FROM public.categories WHERE user_id = v_user_id AND name = 'Financiamento';
SELECT id INTO cat_lazer         FROM public.categories WHERE user_id = v_user_id AND name = 'Lazer';
SELECT id INTO cat_compras       FROM public.categories WHERE user_id = v_user_id AND name = 'Compras';
SELECT id INTO cat_impostos      FROM public.categories WHERE user_id = v_user_id AND name = 'Impostos';
SELECT id INTO cat_outras_desp   FROM public.categories WHERE user_id = v_user_id AND name = 'Outras despesas';

-- ============================================================
-- LANÇAMENTOS DE DEMONSTRAÇÃO — Agosto/2026
-- ============================================================

INSERT INTO public.transactions
    (user_id, description, transaction_type, amount, category_id, reference_month, due_date, status, notes)
VALUES
    -- Entradas
    (v_user_id, 'Salário',              'income',  4733.00, cat_salario,          v_agosto, (v_agosto + (05 - 1)), 'paid',    'Salário mensal'),
    (v_user_id, 'Vale-alimentação',     'income',   550.00, cat_vale_alimentacao, v_agosto, (v_agosto + (05 - 1)), 'paid',    'VA mensal'),

    -- Saídas — Cartões
    (v_user_id, 'Cartão Nubank',        'expense', 1902.22, cat_cartao,           v_agosto, (v_agosto + (15 - 1)), 'pending', 'Fatura Nubank do mês'),
    (v_user_id, 'Cartão Inter',         'expense',  762.38, cat_cartao,           v_agosto, (v_agosto + (20 - 1)), 'pending', 'Fatura Inter do mês'),

    -- Saídas — Saúde
    (v_user_id, 'Uniodonto',            'expense',   68.00, cat_saude,            v_agosto, (v_agosto + (10 - 1)), 'pending', 'Plano odontológico'),

    -- Saídas — Assinaturas / Internet
    (v_user_id, 'Internet residencial', 'expense',   93.00, cat_assinaturas,      v_agosto, (v_agosto + (10 - 1)), 'pending', 'Provedor residencial'),
    (v_user_id, 'Internet celular',     'expense',   50.00, cat_assinaturas,      v_agosto, (v_agosto + (10 - 1)), 'pending', 'Plano celular'),

    -- Saídas — Moradia
    (v_user_id, 'Condomínio',           'expense',  260.00, cat_moradia,          v_agosto, (v_agosto + (10 - 1)), 'pending', 'Taxa condominial'),
    (v_user_id, 'Financiamento entrada','expense',  239.80, cat_financiamento,    v_agosto, (v_agosto + (15 - 1)), 'pending', 'Parcela entrada imóvel'),
    (v_user_id, 'Taxa de obra',         'expense',  487.73, cat_moradia,          v_agosto, (v_agosto + (15 - 1)), 'pending', 'Taxa de obra do condomínio')
;

RAISE NOTICE '✅ Seed concluído! Categorias e lançamentos de demonstração inseridos para o usuário %', v_user_id;

END $$;
