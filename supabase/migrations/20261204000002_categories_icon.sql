-- ============================================================
-- Coluna "icon" das categorias.
-- O app grava o ícone escolhido no formulário de categoria, e o banco de
-- produção já tem essa coluna, mas ela nunca entrou nas migrations: num
-- banco criado do zero (ex.: ambiente local), criar categoria falhava com
-- "Could not find the 'icon' column of 'categories'".
-- IF NOT EXISTS: em produção não muda nada.
-- ============================================================

ALTER TABLE public.categories
    ADD COLUMN IF NOT EXISTS icon TEXT;

COMMENT ON COLUMN public.categories.icon IS 'Nome do ícone Material escolhido para a categoria (ex.: shopping_cart).';

-- Faz a API do Supabase (PostgREST) enxergar a coluna nova na hora.
NOTIFY pgrst, 'reload schema';
