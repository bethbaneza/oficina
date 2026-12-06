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
Para imprimir: botão **Imprimir** (A4) e **Etiqueta** (100 × 60 mm; ajuste o tamanho do papel na janela de impressão).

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
