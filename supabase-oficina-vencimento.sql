-- =====================================================================
-- BANHEZA OFICINA — data de vencimento nas vendas e nas ordens de serviço
-- Rode DEPOIS dos arquivos os, estoque e financeiro. Pode rodar mais de uma vez.
--
-- Para desfazer (apaga as datas de vencimento de vendas e ordens):
--   alter table of_os drop column if exists vencimento;
--   alter table of_vendas drop column if exists vencimento;
-- =====================================================================

alter table of_os     add column if not exists vencimento date;
alter table of_vendas add column if not exists vencimento date;

-- conferência: deve aparecer 1 linha "ok"
select 'vencimento nas vendas e nas ordens' as item,
       case when (select count(*) from information_schema.columns
                   where table_schema = 'public' and column_name = 'vencimento'
                     and table_name in ('of_os','of_vendas')) = 2 then 'ok' else 'FALHOU' end as resultado;
