-- =====================================================================
-- BANHEZA OFICINA — anotar se saiu nota fiscal (controle do MEI)
-- Rode DEPOIS do supabase-oficina-os.sql e do supabase-oficina-estoque.sql.
-- Pode rodar mais de uma vez. Não apaga nem altera nenhum dado.
--
-- vazio = ainda não respondido · true = nota emitida · false = sem nota
--
-- Para desfazer:
--   alter table of_os drop column if exists nota_servico, drop column if exists nota_pecas;
--   alter table of_vendas drop column if exists nota_pecas;
-- =====================================================================

alter table of_os     add column if not exists nota_servico boolean;
alter table of_os     add column if not exists nota_pecas   boolean;
alter table of_vendas add column if not exists nota_pecas   boolean;

-- conferência: devem aparecer 3 linhas "ok"
select c.item,
       case when exists (select 1 from information_schema.columns
                         where table_schema = 'public' and table_name = c.tabela and column_name = c.coluna)
            then 'ok' else 'FALHOU' end as resultado
from (values ('ordens: nota do serviço', 'of_os',     'nota_servico'),
             ('ordens: nota das peças',  'of_os',     'nota_pecas'),
             ('vendas: nota',            'of_vendas', 'nota_pecas')) as c(item, tabela, coluna);
