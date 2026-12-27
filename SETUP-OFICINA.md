# Banheza Oficina — como colocar no ar (passo a passo)

App de gestão da **Radiadores Banheza**. Usa o mesmo projeto Supabase do Assist e do Rota
(`cahfugahdvrdpymztyhz`), com tabelas próprias que começam com `of_`.

## 1. Criar as tabelas (uma vez só)

1. Abra o Supabase → **SQL Editor** → **New query**.
2. Cole todo o conteúdo de `supabase-oficina-base.sql` e clique em **Run**.
3. O resultado final deve mostrar **5 linhas com "ok"**.

### 1b. Criar a tabela de produtos e peças (Etapa 1 — complemento)

Rode também `supabase-oficina-produtos.sql` (SQL Editor → New query → cole → Run). Devem aparecer **3 linhas "ok"**.
Depois, no app: **Produtos e peças → Catálogo de fornecedor → Super Soldas → Cadastrar**. Isso traz os cerca de
**1.960 produtos** dos catálogos (Linha Leve 2027, Importada 2026, Pesada 2026 e Acessórios 2026) com o código do
fornecedor, medidas e aplicação, **com estoque zerado e sem preço**. Pode repetir o comando quando quiser: quem já
está cadastrado não é alterado nem duplicado.

### 1c. Criar as tabelas das ordens de serviço (Etapa 2)

Rode `supabase-oficina-os.sql` (SQL Editor → New query → cole → Run). Devem aparecer **4 linhas "ok"**.
Depois, no app: **Ordens de serviço → Nova ordem de serviço**. Fluxo: entrada → orçamento enviado (WhatsApp) →
aprovado → em serviço → pronto → entregue (a garantia começa a contar na entrega). Se o cliente voltar com
problema, abra a ordem entregue e toque em **Abrir retorno (garantia)**.
Para imprimir: botão **Imprimir** (A4) e **Etiqueta** (9 × 5 cm em folha A4 adesiva; toque no lugar livre da folha, entre os 10 disponíveis, imprima em **tamanho real / 100%** e recorte).

### 1d. Criar as tabelas de estoque, compras e balcão (Etapa 3)

Rode `supabase-oficina-estoque.sql` (SQL Editor → New query → cole → Run). Precisa ter rodado antes os arquivos
base, produtos e os (1, 1b e 1c). Devem aparecer **4 linhas "ok"**.
Depois, no app:
- **Estoque**: saldo de cada peça; toque em um produto para dar entrada, saída ou fazer a contagem. O botão
  "Copiar lista de reposição" monta, por fornecedor, o que está abaixo do estoque mínimo.
- **Compras**: quando chegar mercadoria, registre a compra. O estoque aumenta e o preço de custo do produto é atualizado.
- **Balcão (vendas)**: venda de produto pronto sem ordem de serviço; baixa o estoque e imprime recibo.
- **Fornecedores**: cadastro com contato e WhatsApp (os que já aparecem nos produtos entram sozinhos).
- Nas **ordens de serviço**, as peças saem do estoque quando a ordem passa para "Em serviço" e voltam se ela for
  cancelada, reaberta ou excluída.
- Todo movimento fica no histórico do produto e não pode ser apagado.

### 1e. Criar as tabelas do financeiro (Etapa 4)

Rode `supabase-oficina-financeiro.sql` (SQL Editor → New query → cole → Run), depois dos quatro anteriores.
Devem aparecer **4 linhas "ok"**. No app:
- **Financeiro**: o que entrou e saiu no mês, contas **a receber** (ordens entregues e vendas ainda não pagas),
  contas **a pagar** (compras a prazo e despesas) e o **extrato** do mês. Toque em **Receber** ou **Pagar** para
  dar baixa, informando a forma e a data. Dá para desfazer uma baixa.
- **Nova despesa / Receita avulsa**: aluguel, luz, salário, imposto, venda de sucata. Para conta fixa, use
  "Repetir por quantos meses".
- **Relatórios**: faturamento, custo das peças, lucro bruto, resultado estimado, linha leve × pesada, serviços e
  peças mais vendidos, melhores clientes, formas de pagamento e despesas por categoria, por período. Dá para
  baixar em Excel.

### 1f. Notas fiscais pelo Bling (Etapa 5)

O app **prepara** a nota (cliente, itens, valores) e o **Bling emite**. A nota é criada no Bling como
**rascunho**; só é transmitida quando você toca em **Emitir agora** na tela Notas fiscais (ou emite dentro do Bling).
Serviços da ordem viram **NFS-e**; peças da ordem e vendas de balcão viram **NF-e**.

Antes, o Bling precisa estar pronto para emitir (certificado digital, dados da empresa e NFS-e configurados no
próprio Bling). Depois, faça uma vez só:

1. **Banco:** rode `supabase-oficina-fiscal.sql` (SQL Editor → New query → cole → Run). Devem aparecer **4 linhas "ok"**.
2. **Aplicativo no Bling** (na conta do Bling que emite as notas da oficina): em developer.bling.com.br →
   *Meus aplicativos* → *Criar aplicativo*. Nome: `Banheza Oficina`. Link de redirecionamento, **exatamente**:
   `https://cahfugahdvrdpymztyhz.supabase.co/functions/v1/oficina-bling-callback`
   Escopos (leitura e escrita): **Contatos**, **Naturezas de operações**, **Notas fiscais** e
   **Notas fiscais de serviço**. Anote o **Client ID** e o **Client Secret**.
3. **Duas funções no Supabase** (Edge Functions → *Deploy a new function* → *Via Editor*; copie o código dos arquivos):
   - `oficina-bling-callback` ← `supabase/functions/oficina-bling-callback/index.ts`, com **Verify JWT DESLIGADO**.
   - `oficina-bling` ← `supabase/functions/oficina-bling/index.ts`, com **Verify JWT LIGADO**.
   (Se o Bling recusar o link de redirecionamento no passo 2, publique primeiro a função callback e tente de novo.)
4. **Secrets** (Edge Functions → Secrets): `BLING_OFICINA_CLIENT_ID` e `BLING_OFICINA_CLIENT_SECRET`.
   Cole o Secret você mesma; ele nunca deve ir para o GitHub nem para o chat.
5. No app: **Notas fiscais → Conectar ao Bling**. Depois de voltar, confira se o nome e o CNPJ da conta estão certos.
6. Ainda em Notas fiscais, preencha os **Dados fiscais** com o seu contador: natureza de operação (toque em
   *Buscar no Bling*), código do serviço da NFS-e e NCM padrão das peças. Cada produto pode ter o seu NCM.
7. **Primeiro teste:** abra uma ordem entregue → *Criar NFS-e* (ou *Criar NF-e*). Confira o rascunho dentro do Bling
   antes de emitir. O cliente precisa ter CPF/CNPJ, bairro, cidade e UF (para NF-e, também o endereço).

### 1g. Fotos nas ordens de serviço (Etapa 6)

Rode `supabase-oficina-fotos.sql` (SQL Editor → New query → cole → Run). Devem aparecer **4 linhas "ok"**.
Isso cria a tabela das fotos e um espaço de armazenamento **privado** (`of-fotos`): só quem está logado vê as fotos.
No app, em cada ordem de serviço há o cartão **Fotos**: **Tirar foto** (abre a câmera do celular) ou
**Escolher da galeria**. Cada foto é reduzida antes de enviar (cerca de 200 a 400 KB), então cabem milhares no
plano gratuito (1 GB). Toque numa foto para ampliar, mudar o momento (entrada, durante o serviço, entrega),
escrever uma legenda ou excluir. Ao excluir a ordem, as fotos dela também são apagadas.
As fotos **não entram no backup em Excel**; para uma cópia, baixe a pasta `of-fotos` pelo Supabase (Storage).

### 1h. Fotos dos produtos do catálogo

Não precisa fazer nada no Supabase. As fotos dos catálogos da Super Soldas estão na pasta `fotos-produtos/`
(uma imagem por código do fornecedor) e aparecem sozinhas na lista de produtos, na ficha do produto, no estoque e
nas telas de busca de peças das ordens de serviço e do balcão, para todo produto cujo fornecedor é "Super Soldas"
e cujo código tem foto. Produtos sem foto continuam com o ícone padrão.

### 1i. Numeração própria dos produtos

Rode `supabase-oficina-numeracao.sql` (SQL Editor → New query → cole → Run). Devem aparecer **3 linhas "ok"**.
Cada produto ganha um **Meu número** (0001, 0002…). Os novos recebem o número sozinhos ao salvar; ele não muda
e não é reaproveitado. O código do fornecedor continua separado, então dois fornecedores podem usar o mesmo código.

### 1j. Vencimento nas vendas e ordens de serviço

Rode `supabase-oficina-vencimento.sql` (SQL Editor → New query → cole → Run). Deve aparecer **1 linha "ok"**.
Ao escolher **Boleto / a prazo**, o app pede a data de vencimento, e o Financeiro avisa o que está vencido.

### 1k. Painel do mês, DRE e balanço

Rode `supabase-oficina-resultados.sql` (SQL Editor → New query → cole → Run). Devem aparecer **3 linhas "ok"**.
No app, menu **Painel, DRE e balanço** (ou o botão **Painel do mês** na tela Início):
- **Painel**: faturamento do mês, ordens entregues, vendas de balcão, últimos 12 meses e ordens em andamento.
- **DRE**: receitas, impostos, custo das peças, despesas e resultado do mês, do mês anterior e do ano.
  Ordens contam na data da entrega e despesas na data do vencimento, pagas ou não.
- **Balanço**: posição de hoje. Informe o **saldo de caixa e bancos**, os **bens** e os **empréstimos**; o restante
  (contas a receber, estoque, contas a pagar) o app calcula.

São demonstrativos gerenciais, para acompanhar a oficina. Não substituem a contabilidade.

### 1l. Dados para a nota (sem Bling)

Não precisa rodar nada. Na ordem de serviço ou na venda, toque em **Dados para a nota**: aparecem os dados do
cliente, a descrição e o valor, cada um com um botão **Copiar**, para colar no emissor de nota do governo.

### 1m. Faturamento do MEI e "emitiu nota?"

Rode `supabase-oficina-mei.sql` (SQL Editor → New query → cole → Run). Devem aparecer **3 linhas "ok"**.
- Na entrega da ordem, na venda e nas telas de cada uma, o app pergunta se **saiu nota** (serviço e peças separados).
- A tela **Início** mostra o faturamento do ano contra o limite e avisa a partir de 80%.
- Em **Painel, DRE e balanço → Faturamento MEI**: mês a mês, quanto ainda pode faturar, previsão de 2027 e o
  **relatório mensal de receitas** para imprimir.
- Limites usados: R$ 81 mil (até 2026), R$ 110 mil (2027) e R$ 140 mil (2028 em diante), conforme a LC 238/2026.

### 1n. Receita do mesmo MEI que não é da oficina

Rode `supabase-oficina-mei-fora.sql` (SQL Editor → New query → cole → Run). Devem aparecer **3 linhas "ok"**.
Em **Faturamento MEI → Fora da oficina → Adicionar**, informe o valor por mês e o primeiro mês. O valor é
descontado do limite que sobra para a oficina e entra no relatório mensal do MEI (que é do CNPJ inteiro), mas
não aparece na DRE, no Financeiro nem nos relatórios da oficina.

### 1o. Importar a compra pelo XML da nota

Não precisa de SQL. Em **Compras → Registrar compra**, toque em **Importar XML da nota** e escolha o arquivo `.xml`
que o fornecedor enviou por e-mail. O app preenche fornecedor, data, número, itens, custo (já com frete, IPI e
desconto) e vencimento. Confira os itens: os produtos desse fornecedor são reconhecidos pelo código e os que não
existirem são cadastrados quando você tocar em **Salvar compra** (o preço de venda fica para você definir). A mesma
nota não entra duas vezes. Só o XML é lido: PDF e nota em papel continuam sendo lançados à mão.

### 1p. Dois CNPJs MEI no mesmo login

Rode `supabase-oficina-dois-cnpjs.sql` (SQL Editor → New query → cole → Run). Devem aparecer **5 linhas "ok"**.
Tudo o que já existe fica ligado ao CNPJ atual. Depois, no app:
- **Minha empresa → CNPJs da oficina**: complete o CNPJ atual (titular e data de abertura) e adicione o segundo.
- **Ordens, vendas e receitas avulsas**: escolha o CNPJ que de fato faz o trabalho. O app não escolhe nem troca sozinho.
- **Emitiu nota?**: ao responder Sim, anote o número e a data. Com nota emitida, o CNPJ fica travado.
- **Início, Painel e Financeiro**: faturado, limite e quanto falta de cada CNPJ. O que saiu sem nota também conta.
- **Relatórios**: filtro por CNPJ. Despesas e compras são da oficina toda.
- **Bling**: conecta uma conta, de um CNPJ só. Nota de trabalho do outro CNPJ é recusada.

Cada MEI precisa ser um negócio de verdade do seu titular. Fale com um contador antes de usar o segundo CNPJ.

## 2. Liberar o seu e-mail (ANTES de criar o usuário)

Use um e-mail só da oficina (não o mesmo login do Assist/H2O). No SQL Editor:

```sql
select of_liberar_email('SEU-EMAIL-DA-OFICINA@exemplo.com');
```

## 3. Criar o usuário de login

1. Supabase → **Authentication → Users → Add user → Create new user**.
2. Digite o mesmo e-mail do passo 2 e uma senha forte (mínimo 8 caracteres).
3. Marque **Auto Confirm User**.

Só e-mails liberados no passo 2 conseguem entrar. O app não tem tela de cadastro.

## 4. Link de recuperação de senha

Supabase → **Authentication → URL Configuration** → em **Redirect URLs**, adicione:
`https://oficina.banheza.com.br`

## 5. Endereço oficina.banheza.com.br

1. No Wix (DNS do domínio): criar registro **CNAME**, nome `oficina`, valor `bethbaneza.github.io`.
2. No GitHub: repositório `bethbaneza/oficina` → **Settings → Pages** → branch `main`, pasta `/ (root)`,
   domínio personalizado `oficina.banheza.com.br` e marcar **Enforce HTTPS** quando liberar.

## 6. Primeiro uso

1. Entre com o e-mail e a senha.
2. **Minha empresa**: telefone, CNPJ, endereço, prazo e termo de garantia.
3. **Serviços e preços**: toque em "Serviços comuns" e preencha os preços (linha leve e linha pesada).
4. **Importar planilha**: traga os clientes (CSV ou Excel; aceita a exportação de contatos do Bling).
5. **Backup**: baixe a primeira cópia. O plano gratuito do Supabase não faz backup automático —
   repita pelo menos uma vez por mês (o app lembra).

## Desfazer tudo

As instruções para remover as tabelas estão no cabeçalho de `supabase-oficina-base.sql`.
