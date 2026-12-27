# Banheza Oficina

Sistema de gestão da **Radiadores Banheza** (linha leve e linha pesada).

- Página única (`index.html`), sem build; Supabase (Auth + RLS) e GitHub Pages.
- Tabelas `of_*` no mesmo projeto Supabase do Assist/Rota; acesso por lista de e-mails liberados.
- Etapa 1: clientes, veículos/máquinas, serviços e preços por linha, importação de planilha, backup.
- Produtos e peças: cadastro com código do fornecedor, estoque inicial zerado e catálogo da Super Soldas
  (`produtos-super-soldas.json`, ~1.960 itens) que o app importa com um clique.
- Etapa 2: ordens de serviço e orçamentos (quadro por situação, orçamento e aviso por WhatsApp, garantia e
  retorno, impressão A4 e etiqueta). Tabelas `of_os` e `of_os_itens` (`supabase-oficina-os.sql`).
- Etapa 3: estoque com histórico de movimentos, fornecedores, compras (entrada de mercadoria e custo), vendas de
  balcão e baixa automática de peças nas ordens de serviço (`supabase-oficina-estoque.sql`).
- Etapa 4: financeiro (a receber, a pagar, despesas, caixa do mês) e relatórios por período
  (`supabase-oficina-financeiro.sql`).
- Etapa 5: notas fiscais pelo Bling (NFS-e dos serviços e NF-e das peças), criadas como rascunho e emitidas só
  com confirmação. Duas Edge Functions em `supabase/functions/` e `supabase-oficina-fiscal.sql`.
- Etapa 6: fotos nas ordens de serviço (câmera do celular ou galeria), em espaço privado do Supabase Storage
  (`supabase-oficina-fotos.sql`).
- Consulta CNPJ: dados públicos da Receita Federal (API gratuita publica.cnpj.ws, até 3 consultas por minuto),
  com cadastro de cliente ou fornecedor em um toque e botão "Buscar CNPJ na Receita" nos formulários de cliente,
  fornecedor e Minha empresa. As 10 últimas consultas ficam guardadas no aparelho por 7 dias.
- Fotos dos produtos: miniaturas extraídas dos catálogos da Super Soldas em `fotos-produtos/<código>.jpg`
  (lista em `fotos-produtos/indice.json`); aparecem sozinhas nos produtos pelo código do fornecedor.
- Documentos impressos (ordem de serviço/orçamento, recibo, consulta CNPJ e relatório) com a logo e as cores da
  marca; o relatório tem o botão "Imprimir / PDF" (`assets/logo-radiadores.jpg`).
- Matéria-prima: material de uso da oficina (caixinha no cadastro do produto); fica em compras e estoque, mas não
  aparece para vender no balcão nem nas ordens de serviço.
- Meu número: numeração própria dos produtos, automática e imutável, separada do código do fornecedor
  (`supabase-oficina-numeracao.sql`).
- Painel do mês, DRE e balanço gerenciais, com impressão em PDF (`supabase-oficina-resultados.sql`).
- Dados para a nota: na ordem de serviço e na venda, campos prontos para copiar e colar em um emissor de fora.
- Controle do MEI: anotação de nota emitida, aviso de limite de faturamento e relatório mensal de receitas
  (`supabase-oficina-mei.sql`).
- Dois CNPJs MEI no mesmo login: cadastro em Minha empresa, escolha em cada ordem e venda, número e data da nota,
  limite separado (proporcional no ano de abertura), impressos e relatórios por CNPJ
  (`supabase-oficina-dois-cnpjs.sql`). A escolha é sempre manual e o que é faturado sem nota também conta.
- Compra pelo XML da nota (NF-e): preenche fornecedor, itens, custos e vencimento e cadastra os produtos novos.

Instalação: veja [SETUP-OFICINA.md](SETUP-OFICINA.md).
