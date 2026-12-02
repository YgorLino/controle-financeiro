# Meus Pregos

**Cada real no seu lugar.**

Meus Pregos é um app brasileiro de controle financeiro pessoal: entradas, saídas, contas a pagar, parcelas e recorrências num painel só. A marca é **um prego fincado no dinheiro**: o dinheiro preso, firme, que não escapa. O nome também brinca com o "prego" do linguajar popular, aquele aperto de fim de mês que o app existe para evitar. O tom é **firme, caloroso e bem-humorado**. Fala como alguém de confiança que entende de dinheiro, não como um banco.

## Logo

O símbolo é uma **cédula verde com um prego fincado no topo**. A haste do prego desce até o "$" da nota, e o canto dobrado dá volume.

| Arquivo | Uso |
| --- | --- |
| `meuspregos-simbolo.svg` | Padrão, sobre fundo claro (prego grafite). Assinatura, login, site. |
| `meuspregos-simbolo-escuro.svg` | Sobre fundo escuro: barra lateral, rodapé (prego cinza claro). |
| `meuspregos-favicon.svg` | Versão simplificada para 16–48px: sem moldura interna, "$" e prego mais grossos. |
| `meuspregos-icone-app.svg` | Ícone do app/PWA e apple-touch-icon: símbolo simplificado sobre ferro. |
| `meuspregos-mono.svg` | Uma cor só (impressão, carimbo, marca d'água). |

- **Assinatura**: símbolo + "meus pregos" em minúsculas, Bricolage Grotesque 800, `letter-spacing: -0.03em`, texto em `grafite` (sobre ferro, `#F4EFE8`). O símbolo tem ≈1,4× a altura do x e fica a 8–10px do texto. O texto é HTML vivo.
- Área de respiro: ½ da altura do símbolo. Mínimo: 16px com o favicon e 24px com o símbolo completo.
- Não pode: endireitar a nota (a inclinação de −10° faz parte), trocar o verde, tirar o prego, aplicar sombra ou gradiente, voltar ao emoji 💰.

## Cor

O verde da nota é a marca, e verde também é o dinheiro que entra. Por isso o verde é **reservado**: ação principal, item ativo e entradas. O resto da interface é neutro e quente.

- `verde` marca o botão primário (no máximo **um** por tela), os links, o item ativo, o foco e os valores de **entrada com "+"**. O texto sobre o botão é branco no claro e `ferro` no escuro.
- `verde-cedula` aparece só no logo e em ilustrações grandes, nunca em texto.
- `latao` é o dourado de acento: selo "Mais escolhido", plano anual, conquistas ("Mês fechado no azul!").
- **Saídas** em `grafite` com "−", nunca vermelhas. O `perigo` fica para **atrasado, saldo negativo, erro e ação destrutiva**.
- Status são chips com ícone + texto: Recebido/Pago (`verde` sobre `verde-suave`), Pendente (`alerta` sobre `alerta-suave`), Atrasado (`perigo` sobre `perigo-suave`).
- Gráficos e categorias usam `cat-1` … `cat-6`, nessa ordem.
- A barra lateral fica em `ferro` com texto `ferro-texto`. O item ativo leva fundo branco a 8% e ícone + barra de 3px em `verde-no-ferro`.
- Todo token tem valor no tema escuro. Nada de cor fixa no código.

## Tipografia

- **Bricolage Grotesque** (Google Fonts, 700/800) em títulos, valores de destaque e na assinatura.
- **Plus Jakarta Sans** (400–700) no resto. **Todo valor em R$ usa `tabular-nums`.**
- Nenhum título pode cair em Roboto/Arial (hoje cai): defina a família em `h1–h6` e no tema do Angular Material.
- Escala: display 56 · h1 32 · h2 22 · valor-destaque 40 · h3 16 · body 15 · legenda 13 · rótulo 12 (MAIÚSCULAS só nos rótulos).

## Forma

Cantos `radius-md` (10px) em controles e `radius-lg` (16px) em cards. Bordas de 1px em `borda`, com no máximo `shadow-card`. Não use card com borda colorida à esquerda, gradiente em texto nem emoji como ícone. Os ícones são de uma família de traço só (Lucide ou Material Symbols Rounded, 20px, traço 1.75).

## Voz

- Brasileiro, direto e gentil, tratando por "você". O número vem antes da explicação: "Sobram R$ 412 até o fim do mês."
- Bom humor com o nome, nunca na hora de um erro: "Nenhum prego solto por aqui." (vazio) / "Tudo pregado no lugar ✓" (tudo pago) / "Dinheiro pregado, mês tranquilo." (site).
- Erros dizem o que fazer: "Esse e-mail não está cadastrado. Quer criar uma conta?"
- Evite: "Controle Financeiro" como nome, jargão de banco e culpa ("você gastou demais!").

## Referências

Copilot Money (saídas neutras, calma visual) · Monarch Money (cards do painel, contas a pagar) · YNAB ("cada real tem um trabalho") · Linear e Stripe (acabamento de landing e login) · Nubank, Organizze e Mobills (contexto brasileiro: PIX, parcelas, linguagem).
