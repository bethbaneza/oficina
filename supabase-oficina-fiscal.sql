-- =====================================================================
-- BANHEZA OFICINA — Etapa 5: notas fiscais pelo Bling (NFS-e de serviço e NF-e de peças)
-- Rode DEPOIS dos arquivos base, produtos, os, estoque e financeiro. Pode rodar mais de uma vez.
--
-- Para desfazer:
--   drop table if exists of_notas, of_bling_conexoes cascade;
--   alter table of_empresas drop column if exists fiscal_natureza_id, drop column if exists fiscal_natureza_nome,
--     drop column if exists fiscal_servico_codigo, drop column if exists fiscal_servico_desc, drop column if exists fiscal_ncm_padrao;
--   alter table of_produtos drop column if exists ncm;
-- =====================================================================

-- configuração fiscal da empresa (a Beth preenche na tela Notas fiscais)
alter table of_empresas add column if not exists fiscal_natureza_id    bigint;
alter table of_empresas add column if not exists fiscal_natureza_nome  text not null default '';
alter table of_empresas add column if not exists fiscal_servico_codigo text not null default '';
alter table of_empresas add column if not exists fiscal_servico_desc   text not null default '';
alter table of_empresas add column if not exists fiscal_ncm_padrao     text not null default '';

-- NCM de cada peça (obrigatório na NF-e)
alter table of_produtos add column if not exists ncm text not null default '';

-- conexão com o Bling: guarda as chaves de acesso. NINGUÉM do app lê esta tabela, só as funções do servidor.
create table if not exists of_bling_conexoes (
  empresa_id    uuid primary key references of_empresas(id) on delete cascade,
  access_token  text,
  refresh_token text,
  expira_em     timestamptz,
  state         text,
  state_expira  timestamptz,
  conta_nome    text,
  conta_cnpj    text,
  conectado_em  timestamptz,
  ultimo_erro   text,
  atualizado_em timestamptz not null default now()
);
alter table of_bling_conexoes enable row level security;     -- sem nenhuma policy: bloqueada para o app
revoke all on of_bling_conexoes from anon, authenticated;

-- notas criadas no Bling a partir de ordens de serviço e vendas
create table if not exists of_notas (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null references of_empresas(id) on delete cascade,
  tipo        text not null check (tipo in ('nfse','nfe')),
  origem      text not null check (origem in ('os','venda')),
  origem_id   uuid not null,
  bling_id    bigint,
  numero      text not null default '',
  situacao    text not null default 'rascunho'
              check (situacao in ('rascunho','enviando','emitida','rejeitada','cancelada','outra')),
  link        text not null default '',
  valor       numeric(12,2) not null default 0,
  erro        text not null default '',
  criado_em   timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists of_notas_emp_idx on of_notas (empresa_id, criado_em desc);
-- uma nota ativa por ordem/venda e tipo (cancelada ou descartada libera uma nova)
create unique index if not exists of_notas_uk on of_notas (empresa_id, tipo, origem, origem_id) where situacao <> 'cancelada';

alter table of_notas enable row level security;
drop policy if exists of_notas_sel on of_notas;
create policy of_notas_sel on of_notas for select to authenticated using (empresa_id = of_minha_empresa());
revoke all on of_notas from anon, authenticated;
grant select on of_notas to authenticated;                   -- só as funções do servidor criam e alteram notas

-- conferência: devem aparecer 4 linhas "ok"
select 'tabelas criadas' as item,
       case when to_regclass('public.of_notas') is not null and to_regclass('public.of_bling_conexoes') is not null then 'ok' else 'FALHOU' end as resultado
union all
select 'colunas novas (empresa e produtos)',
       case when (select count(*) from information_schema.columns where table_schema = 'public'
                  and ((table_name = 'of_empresas' and column_name like 'fiscal\_%')
                    or (table_name = 'of_produtos' and column_name = 'ncm'))) = 6 then 'ok' else 'FALHOU' end
union all
select 'chaves do Bling protegidas',
       case when (select relrowsecurity from pg_class where oid = to_regclass('public.of_bling_conexoes'))
             and not has_table_privilege('authenticated', 'public.of_bling_conexoes', 'select')
             and not has_table_privilege('anon', 'public.of_bling_conexoes', 'select') then 'ok' else 'FALHOU' end
union all
select 'notas: só leitura no app',
       case when has_table_privilege('authenticated', 'public.of_notas', 'select')
             and not has_table_privilege('authenticated', 'public.of_notas', 'insert')
             and not has_table_privilege('authenticated', 'public.of_notas', 'update')
             and not has_table_privilege('authenticated', 'public.of_notas', 'delete')
             and not has_table_privilege('anon', 'public.of_notas', 'select') then 'ok' else 'FALHOU' end;
