# Rebranding + repaginação de UI/UX — Meus Pregos

Você vai aplicar a nova identidade visual do **Meus Pregos** (meuspregos.com.br) neste projeto e redesenhar a interface de todas as telas. O app é Angular (com Angular Material) e hoje se chama "Controle Financeiro" em todo lugar. **Não altere regras de negócio, chamadas de API, autenticação, rotas nem o fluxo de pagamento.** É uma mudança de visual, de textos e de usabilidade.

Material de apoio nesta pasta (`docs/marca/`): `logo/` (os SVGs prontos, copie de lá), `MARCA.md` (o manual da marca) e `tokens.json` (as cores em claro e escuro).

## Como trabalhar

1. Antes de editar, leia o projeto: estrutura de pastas, `styles.scss`/tema do Material, layout (shell com a barra lateral), componentes de cada rota (`/`, `/auth/login`, `/auth/register`, `/auth/reset-password`, `/subscription`, `/dashboard`, `/transactions`, `/categories`, `/recurring`, `/settings`) e a biblioteca de gráficos usada. Me mostre um plano curto antes de começar.
2. Faça em fases, com o build passando ao fim de cada uma: **(1) fundação** (tokens, fontes, tema do Material, logo, nome), **(2) shell + telas de autenticação**, **(3) site de vendas + assinatura**, **(4) painel**, **(5) movimentações, categorias, recorrências, configurações**, **(6) revisão** (tema escuro, celular 375px, acessibilidade).
3. Ao fim de cada fase, rode `ng build` e confira as telas no navegador em claro, escuro e 375px.
4. Nada de cor, fonte ou raio fixo nos componentes: tudo sai das variáveis CSS abaixo.

## 1. Identidade

- **Nome**: "Meus Pregos". Substitua "Controle Financeiro" em tudo: `<title>`, meta description, `theme-color`, manifest, barra lateral, telas de autenticação, rodapé, e-mails/templates do front.
- **Slogan**: "Cada real no seu lugar."
- **Conceito**: um **prego fincado no dinheiro**, o dinheiro preso e firme, que não escapa. O tom é firme, caloroso e bem-humorado, brasileiro, e trata o usuário por "você". A cor da marca é o **verde da cédula**, com dourado (latão) de acento e neutros quentes. O prego é grafite (ferro).
- `<title>`: "Meus Pregos — Cada real no seu lugar" (no site) e "Página · Meus Pregos" dentro do app.
- `<meta name="theme-color">`: `#1F1B17`.
- `<meta name="description">`: "Controle suas entradas, saídas, contas e parcelas num painel simples. Cada real no seu lugar. Teste grátis por 3 dias."

### Logo (salve em `src/assets/brand/`)

O símbolo é uma **cédula verde, inclinada −10°, com um prego fincado no topo**. A haste desce até o "$" da nota. Crie estes arquivos exatamente assim:

`meuspregos-simbolo.svg` (padrão, fundo claro):
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Meus Pregos">
  <g transform="rotate(-10 32 38)">
    <path d="M7 22h50v30H13l-6-6z" fill="#13A065"/>
    <path d="M7 46h6v6z" fill="#0B6B42"/>
    <rect x="11.5" y="26.5" width="41" height="21" rx="2" fill="none" stroke="#FFFFFF" stroke-opacity=".55" stroke-width="1.5"/>
    <path d="M37 31.5c-1-1.6-2.8-2.4-4.8-2.4-2.7 0-4.6 1.4-4.6 3.4 0 4.6 9.6 2.6 9.6 7 0 2.1-2 3.5-4.9 3.5-2.2 0-4.1-.9-5-2.6" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"/>
  </g>
  <path d="M29.6 8.5h4.8v21l-2.4 7-2.4-7z" fill="#1F1B17"/>
  <rect x="23" y="4" width="18" height="6" rx="3" fill="#1F1B17"/>
</svg>
```

`meuspregos-simbolo-escuro.svg` (fundo escuro, barra lateral, rodapé):
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Meus Pregos">
  <g transform="rotate(-10 32 38)">
    <path d="M7 22h50v30H13l-6-6z" fill="#13A065"/>
    <path d="M7 46h6v6z" fill="#0B6B42"/>
    <rect x="11.5" y="26.5" width="41" height="21" rx="2" fill="none" stroke="#FFFFFF" stroke-opacity=".55" stroke-width="1.5"/>
    <path d="M37 31.5c-1-1.6-2.8-2.4-4.8-2.4-2.7 0-4.6 1.4-4.6 3.4 0 4.6 9.6 2.6 9.6 7 0 2.1-2 3.5-4.9 3.5-2.2 0-4.1-.9-5-2.6" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"/>
  </g>
  <path d="M29.6 8.5h4.8v21l-2.4 7-2.4-7z" fill="#D9D2C8"/>
  <rect x="23" y="4" width="18" height="6" rx="3" fill="#D9D2C8"/>
</svg>
```

`meuspregos-favicon.svg` (versão simplificada para 16–48px):
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Meus Pregos">
  <g transform="rotate(-10 32 38)">
    <rect x="5" y="21" width="54" height="33" rx="4" fill="#13A065"/>
    <path d="M38.5 31c-1.3-2-3.5-3-6-3-3.4 0-5.8 1.8-5.8 4.3 0 5.8 12 3.3 12 8.8 0 2.7-2.5 4.4-6.2 4.4-2.8 0-5.2-1.1-6.3-3.3" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>
  </g>
  <path d="M28.5 9h7v20l-3.5 8-3.5-8z" fill="#1F1B17"/>
  <rect x="21" y="3" width="22" height="8" rx="4" fill="#1F1B17"/>
</svg>
```

`meuspregos-icone-app.svg` (ícone PWA, apple-touch-icon):
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Meus Pregos">
  <rect width="64" height="64" rx="14" fill="#1F1B17"/>
  <g transform="translate(7 8) scale(.78)">
    <g transform="rotate(-10 32 38)">
      <rect x="5" y="21" width="54" height="33" rx="4" fill="#13A065"/>
      <path d="M38.5 31c-1.3-2-3.5-3-6-3-3.4 0-5.8 1.8-5.8 4.3 0 5.8 12 3.3 12 8.8 0 2.7-2.5 4.4-6.2 4.4-2.8 0-5.2-1.1-6.3-3.3" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>
    </g>
    <path d="M28.5 9h7v20l-3.5 8-3.5-8z" fill="#E6DFD5"/>
    <rect x="21" y="3" width="22" height="8" rx="4" fill="#E6DFD5"/>
  </g>
</svg>
```

`meuspregos-mono.svg` (uma cor só):
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Meus Pregos">
  <g transform="rotate(-10 32 38)">
    <rect x="5" y="21" width="54" height="33" rx="4" fill="none" stroke="#1F1B17" stroke-width="4"/>
    <path d="M38.5 31c-1.3-2-3.5-3-6-3-3.4 0-5.8 1.8-5.8 4.3 0 5.8 12 3.3 12 8.8 0 2.7-2.5 4.4-6.2 4.4-2.8 0-5.2-1.1-6.3-3.3" fill="none" stroke="#1F1B17" stroke-width="4" stroke-linecap="round"/>
  </g>
  <path d="M28.5 9h7v20l-3.5 8-3.5-8z" fill="#1F1B17"/>
  <rect x="21" y="3" width="22" height="8" rx="4" fill="#1F1B17"/>
</svg>
```

- Faça um componente `<app-logo [variant]="'claro'|'escuro'" [size]="..." [wordmark]="true|false">`. A **assinatura** é o símbolo + o texto "meus pregos" em minúsculas, Bricolage Grotesque 800, `letter-spacing:-0.03em`, cor `var(--grafite)` (na barra lateral, `var(--ferro-texto)` com o símbolo escuro). Gap de 8–10px e símbolo com ≈1,4× a altura do x. Abaixo de 24px use o favicon no lugar do símbolo completo.
- Troque o favicon atual por `meuspregos-favicon.svg` (+ PNG 32 gerado dele) e use `meuspregos-icone-app.svg` para os PNG 180/192/512 e atualize o `manifest.webmanifest` (name "Meus Pregos", short_name "Meus Pregos", theme/background `#1F1B17`).
- Remova o emoji 💰 e o ícone de carteira usados como logo.
- Microcopy de marca para usar com moderação: "Dinheiro pregado, mês tranquilo." (site), "Nenhum prego solto por aqui." (vazio), "Tudo pregado no lugar ✓" (tudo pago).

## 2. Tokens (crie `src/styles/_tokens.scss` e importe em `styles.scss`)

```css
:root {
  /* marca */
  --verde: #0E7A4C;        /* marca na UI: botão primário, link, item ativo, foco, valores de ENTRADA */
  --verde-forte: #0B6640;  /* hover/pressed */
  --verde-suave: #E2F4EA;  /* fundo de item ativo, seleção, chip Pago/Recebido */
  --verde-cedula: #13A065; /* verde da nota no logo e em ilustrações grandes. Nunca texto */
  --latao: #C99A2E;        /* acento dourado (selo "Mais escolhido", plano anual), nunca texto pequeno */
  /* neutros quentes */
  --grafite: #1F1B17;      /* texto principal, valores de saída */
  --aco: #5E646C;          /* texto secundário */
  --papel: #F7F4EF;        /* fundo da página */
  --superficie: #FFFFFF;   /* cards, modais, campos */
  --superficie-2: #F1ECE4; /* hover de linha, grupos de filtro */
  --borda: #E6DFD5;        /* bordas 1px */
  --borda-forte: #8C847A;  /* borda de campo (3:1) */
  --ferro: #1F1B17;        /* barra lateral, painel escuro do login */
  --ferro-texto: #D9D2C8;  /* texto sobre ferro */
  --verde-no-ferro: #3DCB8A;
  /* semântica */
  --entrada: var(--verde);  --entrada-suave: var(--verde-suave);
  --alerta: #8F5B0A;   --alerta-suave: #FDF1D8;
  --perigo: #B3261E;   --perigo-suave: #FBE4E1;
  /* gráficos e cores de categoria (nesta ordem) */
  --cat-1: #0E7A4C; --cat-2: #2F6690; --cat-3: #C99A2E; --cat-4: #B04A14; --cat-5: #7A4E7E; --cat-6: #8A8178;
  /* forma */
  --radius-sm: 6px; --radius-md: 10px; --radius-lg: 16px; --radius-pill: 999px;
  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px; --space-6: 24px; --space-8: 32px; --space-12: 48px; --space-24: 96px;
  --shadow-card: 0 1px 2px rgba(31,27,23,.06);
  --shadow-pop: 0 12px 32px rgba(31,27,23,.14);
  /* tipografia */
  --font-display: "Bricolage Grotesque", "Plus Jakarta Sans", system-ui, sans-serif;
  --font-sans: "Plus Jakarta Sans", system-ui, sans-serif;
}
[data-theme="dark"] {
  --verde: #3DCB8A; --verde-forte: #6FDCA8; --verde-suave: #12301F; --latao: #E0B65A;
  --grafite: #F4EFE8; --aco: #A9A39A; --papel: #16130F; --superficie: #211D18; --superficie-2: #2A251F;
  --borda: #3A332B; --borda-forte: #7A7268; --ferro: #0F0D0B; --ferro-texto: #D9D2C8;
  --alerta: #F0B95A; --alerta-suave: #3A2C12;
  --perigo: #FF8A80; --perigo-suave: #3D1A17;
  --cat-1: #3DCB8A; --cat-2: #6FA8D6; --cat-3: #E0B65A; --cat-4: #F07A3E; --cat-5: #B88BBC; --cat-6: #A9A39A;
  --shadow-card: 0 1px 2px rgba(0,0,0,.4); --shadow-pop: 0 12px 32px rgba(0,0,0,.5);
}
```
Use o mecanismo de tema que o app já tem em Configurações (Claro/Escuro/Sistema) para aplicar `data-theme` no `<html>`. Todos os pares de texto acima passam em 4.5:1.

**Regras de cor (importantes):**
- **O verde é reservado**: ação principal, item ativo, links e **entradas**. No máximo um botão verde (primário) por tela. O resto da interface é neutro (grafite, aço, papel). Texto sobre o botão verde: branco no tema claro e `--ferro` no escuro.
- **Dinheiro**: entrada em `--entrada` com "+"; **saída em `--grafite` com "−"**. Saída não é vermelha. O vermelho (`--perigo`) fica só para **atrasado, saldo negativo, erros e ações destrutivas**.
- Status são chips com ícone + texto: Recebido/Pago (`--verde` sobre `--verde-suave`, ícone check), Pendente (`--alerta` sobre `--alerta-suave`, ícone relógio), Atrasado (`--perigo` sobre `--perigo-suave`, ícone alerta).
- Cores de categoria: o usuário escolhe só entre `--cat-1`…`--cat-6`. Mapeie as cores já salvas para a mais próxima, só na exibição, sem migrar dados.

## 3. Tipografia

- Carregue do Google Fonts: **Bricolage Grotesque** (opsz 12..96, pesos 700 e 800) e **Plus Jakarta Sans** (400, 500, 600, 700, já usada). Use `display=swap` e preconnect.
- **Bug atual**: os títulos (`h1`, `h2`, títulos de card) caem em Roboto/Arial. Defina `font-family` em `h1–h6` e configure a tipografia do tema do Angular Material (`mat.define-typography-config` ou tokens M3) para usar `--font-sans`. Não pode sobrar nenhum Roboto/Arial.
- Escala: display 56/1.02 800 · h1 32/1.1 700 · h2 22/1.2 700 (todos Bricolage) · valor-destaque 40/1 700 (Bricolage) · h3 16/22 700 · body 15/22 400 · legenda 13/18 500 · rótulo 12/16 600, maiúsculas e tracking .04em (Plus Jakarta).
- **Todo valor em R* usa `font-variant-numeric: tabular-nums`. Crie um pipe/componente `<app-money [value] [type]="'entrada'|'saida'|'saldo'">` que formata, aplica sinal e cor e é usado em todo lugar.

## 4. Componentes base

- **Botões**: primário (fundo `--verde`, texto branco/ferro, raio md, altura 44, hover `--verde-forte`), secundário (superfície + borda-forte, texto grafite), fantasma (só texto cobre), destrutivo (texto perigo, preenchido só na confirmação). Foco visível: `outline: 2px solid var(--verde); outline-offset: 2px`.
- **Campos**: label acima do campo (não só placeholder flutuante), altura 44, borda `--borda-forte`, raio md, foco com anel verde. Erro: borda e texto `--perigo`, mensagem abaixo dizendo o que fazer.
- **Cards**: superfície, borda 1px `--borda`, raio lg, padding 24 (16 no celular), `--shadow-card`. **Proibido**: cards com borda colorida à esquerda (as categorias usam isso hoje), gradiente em texto, emoji como ícone.
- **Ícones**: uma família só, Lucide (`lucide-angular`) ou Material Symbols Rounded, 20px, traço 1.75. Troque os emojis 📊🔄🔒📱 do login.
- **Estados vazios** com tom da marca: "Nenhum prego solto por aqui." + ação. Quando tudo estiver pago: "Tudo pregado no lugar ✓".
- **Skeletons** em vez de tela em branco ao trocar de rota (hoje a página fica vazia por 1–2s).
- **Toasts** curtos, em português, com ação "Desfazer" quando fizer sentido (excluir, marcar como pago).

## 5. Telas

### 5.1 Site de vendas (`/`)
Referências: Linear e Stripe (acabamento), Copilot Money e Monarch (como mostram o produto), Nubank (tom brasileiro).
- **Header** fixo e translúcido sobre papel: assinatura à esquerda; Recursos, Como funciona, Preços e Dúvidas no centro; "Entrar" (secundário) e "Testar grátis" (primário) à direita. No celular, menu em sheet.
- **Hero** sobre `--papel`: título em Bricolage display: **"Cada real no seu lugar."**, com subtítulo "Registre entradas e saídas, acompanhe contas e parcelas e saiba quanto sobra no mês, num painel simples feito para a sua rotina." CTA primário "Testar grátis por 3 dias", secundário "Ver como funciona". Abaixo, a frase de confiança "Sem cartão. Sem cobrança automática. Paga só se gostar, via PIX." Remova o gradiente de texto atual.
- **Mockup do produto**: use prints reais do app **no tema claro novo** (hoje o mockup é escuro e o app é claro, o que confunde), em moldura de navegador + um celular sobreposto. Os dados são fictícios e bem escolhidos (saldo positivo).
- **Prova/benefícios**: 3 blocos grandes em vez da grade de 6 cards genéricos: "Veja o mês inteiro em segundos", "Nunca mais esqueça uma conta" (contas a pagar + recorrências + parcelas), "Planeje antes de gastar" (renda comprometida). Cada bloco tem um recorte real da UI.
- **Como funciona**: 3 passos (Crie a conta → Prenda suas contas → Acompanhe o que sobra), com números em Bricolage verde.
- **Preços**: ordem **Teste grátis · Mensal · Anual (destaque)**. Anual com borda `--verde` 2px, selo "Mais escolhido" em latão, "R$ 80/ano · equivale a R$ 6,67/mês · economize R$ 38,80". Mensal: R$ 9,90/mês. Teste: 3 dias, acesso completo, sem cartão. Pagamento via PIX com ícone do PIX. Mantenha os valores reais que estão no código.
- **FAQ** em accordion acessível (`<details>` ou `mat-expansion-panel`), **CTA final** em bloco ferro com símbolo escuro grande, **rodapé** com a assinatura, "© Meus Pregos" e links (termos, privacidade, contato).
- Performance: imagens em WebP/AVIF com `width/height`, lazy abaixo da dobra, LCP < 2,5s.

### 5.2 Login, Cadastro e Esqueci a senha (`/auth/*`)
Referências: Linear, Stripe, Revolut. As três telas usam **o mesmo layout**, e hoje "Recuperar senha" está sem card, diferente do login.
- **Desktop**: duas colunas. À esquerda (45%), painel `--ferro` com o símbolo escuro grande, o slogan "Cada real no seu lugar." em Bricolage, 3 benefícios com ícones de traço (sem emoji) e um padrão sutil de "cabeças de prego" (círculos de 8px em grade de 48px, `--ferro-texto` a 10% de opacidade, lembrando pregos numa parede) no lugar das bolinhas verdes. À direita, o formulário centralizado, com largura máxima de 400px e sem card (o fundo papel já separa).
- **Celular**: só o formulário, com a assinatura no topo. Nada de card flutuando com sombra.
- **Login**: título "Que bom te ver de novo", subtítulo "Entre para ver como está o seu mês." Campos E-mail e Senha (com mostrar/ocultar acessível: `aria-label` "Mostrar senha"), "Esqueci minha senha" alinhado à direita, acima do botão. Botão "Entrar" largura total com estado de carregamento. Rodapé: "Ainda não tem conta? Criar conta grátis". `autocomplete="email"` / `"current-password"`, Enter envia, foco inicial no e-mail.
- **Cadastro**: "Crie sua conta grátis", "3 dias de acesso completo. Sem cartão." Campos Nome, E-mail, Senha (com medidor de força simples e regra visível) e Confirmar senha. `autocomplete="new-password"`. Depois de enviar, mostre uma tela de sucesso ("Confira seu e-mail" com ícone, o e-mail usado, "Reenviar" e "Voltar ao login") em vez de só um toast.
- **Esqueci a senha**: "Esqueceu a senha? Acontece." / "Digite seu e-mail e enviamos um link para criar uma nova." Botão "Enviar link". Depois de enviar, troque o formulário pela confirmação ("Se houver uma conta com esse e-mail, o link chega em alguns minutos. Confira também o spam."), com reenvio liberado após 60s e "← Voltar ao login". Se houver tela de **definir nova senha** (link do e-mail), aplique o mesmo layout.
- Mensagens de erro claras e em português, perto do campo; erros de servidor num alerta `--perigo-suave` acima do botão.

### 5.3 Assinatura (`/subscription`)
Hoje são dois cards soltos com um ícone preto. Refaça no layout de autenticação (coluna ferro + conteúdo): título "Escolha seu plano para continuar", aviso de status ("Seu teste grátis terminou" / "Sua assinatura vence em X dias"), os planos Mensal e Anual (anual em destaque, como no site), lista do que está incluso, "Pagamento via PIX — liberação imediata" com o ícone do PIX, link de suporte e "Sair da conta" discreto. A tela do QR Code PIX (se existir) ganha código copia-e-cola com botão "Copiar", contador de expiração e estado "Pagamento confirmado ✓".

### 5.4 Shell (barra lateral + topo)
- Barra lateral `--ferro`, 248px: assinatura no topo (versão escura), menu com ícones de traço, texto `--ferro-texto` e item ativo com fundo `rgba(255,255,255,.08)` + barra de 3px e ícone em `--verde-no-ferro`. Embaixo, o cartão do usuário (avatar com inicial, nome, e-mail truncado) com menu (Configurações, Tema, Sair) e o status do plano ("Plano anual · até 05/10/2028").
- Botão fixo **"+ Novo lançamento"** (primário) logo abaixo da assinatura, abrindo o diálogo com abas Entrada/Saída. Atalho de teclado `N`.
- **Celular (< 768px)**: troque a barra lateral por uma **barra inferior** com 4 itens (Início, Movimentações, + central, Recorrências) e o resto num menu "Mais". O conteúdo ganha padding 16px.
- O seletor de mês (‹ Dezembro 2026 ›) vira um componente único, em pílula, reutilizado em Início, Movimentações e Recorrências, com o mês sincronizado entre as telas (query param `?mes=2026-12`).

### 5.5 Início (`/dashboard`)
Referências: Copilot Money e Monarch.
- Cabeçalho: "Boa tarde, Ygor" (legenda), título "Seu mês em resumo" (h1), seletor de mês à direita.
- **Card de saldo** (hoje é um bloco vermelho enorme que assusta até quando o mês só começou): card em **superfície** com o rótulo "Saldo previsto de dezembro", o valor em valor-destaque (`<app-money type="saldo">`, vermelho **só se negativo**) e uma frase contextual curta ("Ainda faltam entrar R$ 3.707,74 do salário." / "Sobram R$ 412 depois de todas as contas."). À direita, a barra **Renda comprometida** em `--verde`, com marcador de 70%; acima disso fica `--alerta` e, acima de 100%, `--perigo`. O chip "Em caixa: R$ X" vai junto.
- **4 indicadores** (Entradas previstas, Saídas previstas, Já pago, A pagar) em linha, com ícones neutros em `--superficie-2`. Valor em grafite (entradas em verde com "+"), legenda em aço e mini barra de progresso onde fizer sentido. Clicar leva a Movimentações já filtrado.
- **Contas a pagar** sobe para logo depois dos indicadores (é o que o usuário mais age): lista com data em destaque (ex.: "10 DEZ" em caixinha), nome, categoria, valor, chip de status e botão "Marcar como pago" com desfazer. Agrupe em "Atrasadas", "Esta semana" e "Depois".
- **Para onde foi o dinheiro**: rosca + lista com `--cat-*`, top 5 + "Outros", total no centro e clique que filtra.
- **Entradas x Saídas** e **Evolução de 6 meses**: entradas em `--entrada`, saídas em `--grafite` (ou `--cat-6`), pendente em versão hachurada/clara da mesma cor, grade em `--borda` e eixos em `--aco` 12px. Tooltip com valores formatados.
- Remova a faixa de 4 atalhos do fim da página (passam para o "+ Novo lançamento" e para a navegação).

### 5.6 Movimentações (`/transactions`)
- Topo: título, seletor de mês, botão "+ Novo lançamento" (primário) e menu "⋯" com "Exportar CSV" e "Copiar mês anterior".
- Resumo em 4 mini cards iguais aos do Início (reaproveite o componente).
- Filtros numa barra única: busca com ícone, chips de Tipo (Todas/Entradas/Saídas), Status e Categoria (multi-seleção), "Limpar filtros". Os filtros vão para a URL.
- **Tabela**: troque as colunas separadas "Entrada" e "Saída" (quase sempre com "—") por **uma coluna Valor** alinhada à direita com sinal e cor. Colunas: Descrição (com parcela "1/10" em chip discreto), Categoria (ponto de cor + nome, sem pílula colorida), Vencimento, Status (chip com ícone), Valor, Ações. Linha com hover `--superficie-2`, altura 52. Checkbox de "pago" à esquerda com desfazer. Ordenação por coluna. Agrupar por data é opcional.
- Seleção múltipla com ações em lote (marcar como pago, excluir com confirmação).
- **Celular**: cada linha vira um item de lista (descrição + categoria à esquerda, valor + status à direita), com deslizar para marcar como pago.
- Diálogo de novo lançamento/edição: abas Entrada/Saída, valor grande primeiro (teclado numérico no celular, máscara R$), descrição, categoria, data, "Repetir" (vira recorrência) e "Parcelar em X vezes". Abre como bottom sheet no celular.

### 5.7 Categorias (`/categories`)
- Grade de cards simples: ícone em círculo com a cor da categoria a 14% e o ícone na cor cheia, nome, tipo (Entrada/Saída/Ambos) como texto aço, **total do mês e nº de lançamentos** (informação útil que hoje falta), e menu "⋯" (Editar, Excluir) no lugar dos dois ícones soltos. **Sem borda colorida à esquerda e sem pílula vermelha "Saída" em cada card.**
- Filtro por tipo em segmented control. Botão "+ Nova categoria".
- Diálogo: nome, tipo, paleta `--cat-1…6` e seletor de ícone (grade de ícones de traço).

### 5.8 Recorrências (`/recurring`)
- Lista agrupada por "Assinaturas fixas" e "Parceladas". Cada item mostra ícone da categoria, nome, valor, "todo dia 10", a próxima data e, nas parceladas, barra de progresso "3 de 10 parcelas · faltam R$ 2.037". Switch Ativa/Pausada acessível com rótulo visível e menu "⋯".
- Topo: total mensal comprometido com recorrências ("R$ 1.770/mês em contas fixas"), "Gerar para este mês" como secundário com explicação em tooltip, e "+ Nova recorrência".
- Reduza os chips (hoje há "Saída", "Mensal" e "Assinatura Fixa" em todo card): mostre só o que diferencia.

### 5.9 Configurações (`/settings`)
- Layout em seções empilhadas com títulos à esquerda (padrão Stripe/Linear): Perfil, Segurança (alterar senha, com senha atual se a API suportar), Aparência (segmented Claro/Escuro/Sistema com prévia), Plano e assinatura (status, vencimento, "Gerenciar assinatura") e Zona de perigo (Sair da conta e, se existir, excluir conta, ambos em `--perigo` e com confirmação).
- O botão "Salvar" só fica ativo quando há alteração. Feedback com toast.

## 6. Acessibilidade e qualidade

- Contraste AA em claro e escuro, foco visível em tudo, navegação completa por teclado, `aria-label` em botões só de ícone, `role="status"` nos toasts, `prefers-reduced-motion` respeitado.
- Áreas de toque ≥ 44px. Nada de informação só por cor (status sempre com ícone + texto).
- Animações curtas (150–200ms, `cubic-bezier(.2,.8,.2,1)`), sem animar números grandes na carga.
- Formatação brasileira em todo lugar: `R$ 1.234,56`, datas "10 dez" na lista e "10/12/2026" em detalhes.

## 7. Entrega

Ao terminar cada fase, me diga o que mudou e o que ficou de fora. No final, faça uma lista do que precisa de decisão minha (por exemplo: trocar a biblioteca de ícones, criar a tela de nova senha se não existir, imagens do site de vendas).
