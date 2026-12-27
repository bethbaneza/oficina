-- =====================================================================
-- BANHEZA OFICINA — dois CNPJs MEI no mesmo login
-- Rode DEPOIS dos arquivos base, os, estoque, financeiro, mei, mei-fora e fiscal.
-- Pode rodar mais de uma vez. Não apaga nenhum dado.
--
-- O que faz:
--   1) Cria a tabela of_meis (razão social, CNPJ, titular, abertura e limite de cada MEI).
--   2) Cadastra nela o CNPJ que já está em "Minha empresa".
--   3) Liga a esse CNPJ tudo o que já existe: ordens, vendas, receitas avulsas,
--      receitas de fora da oficina e notas do Bling. Isso acontece só na primeira vez:
--      rodar de novo não escolhe CNPJ por ninguém.
--   4) Cria os campos de número e data da nota.
--
-- Despesas e compras não ficam ligadas a um CNPJ: são da oficina toda.
--
-- Para desfazer (apaga o cadastro dos CNPJs e os números de nota anotados):
--   alter table of_os           drop column if exists mei_id, drop column if exists nota_servico_num, drop column if exists nota_servico_data,
--                               drop column if exists nota_pecas_num, drop column if exists nota_pecas_data;
--   alter table of_vendas       drop column if exists mei_id, drop column if exists nota_pecas_num, drop column if exists nota_pecas_data;
--   alter table of_lancamentos  drop column if exists mei_id;
--   alter table of_mei_fora     drop column if exists mei_id;
--   alter table of_notas        drop column if exists mei_id;
--   drop table if exists of_meis;
-- =====================================================================

begin;

-- ---------- 1. cadastro dos CNPJs ----------
create table if not exists of_meis (
  id           uuid primary key default gen_random_uuid(),
  empresa_id   uuid not null default of_minha_empresa() references of_empresas(id) on delete cascade,
  principal    boolean not null default false,        -- o CNPJ que a oficina já usava (só este arquivo marca)
  apelido      text not null default '',              -- nome curto que aparece nas telas
  razao_social text not null default '',
  cnpj         text not null default '',
  titular      text not null default '',
  ie           text not null default '',
  telefone     text not null default '',              -- vazio = usa o da oficina nos documentos
  endereco     text not null default '',              -- vazio = usa o da oficina nos documentos
  abertura     date,                                  -- no ano de abertura o limite é proporcional
  limite       numeric(12,2) check (limite > 0),      -- vazio = limite da lei
  ativo        boolean not null default true,
  criado_em    timestamptz not null default now(),
  constraint of_meis_emp_id_uk unique (empresa_id, id)
);
create unique index if not exists of_meis_cnpj_uk      on of_meis (empresa_id, cnpj) where cnpj <> '';
create unique index if not exists of_meis_principal_uk on of_meis (empresa_id) where principal;

-- ---------- 2. o CNPJ atual vira o primeiro da lista ----------
insert into of_meis (empresa_id, principal, razao_social, cnpj, ie)
select e.id, true, e.razao_social, regexp_replace(e.cnpj, '\D', '', 'g'), e.ie
from of_empresas e
where not exists (select 1 from of_meis m where m.empresa_id = e.id and m.principal);

-- ---------- 3. liga o que já existe ao CNPJ atual (só quando a coluna é criada) ----------
do $$
declare t text;
begin
  foreach t in array array['of_os','of_vendas','of_lancamentos','of_mei_fora','of_notas'] loop
    if not exists (select 1 from information_schema.columns
                   where table_schema = 'public' and table_name = t and column_name = 'mei_id') then
      execute format('alter table public.%I add column mei_id uuid', t);
      execute format('update public.%I x set mei_id = m.id from public.of_meis m
                      where m.empresa_id = x.empresa_id and m.principal %s', t,
                     case when t = 'of_lancamentos' then 'and x.tipo = ''receita''' else '' end);
      -- a dupla empresa + CNPJ garante que ninguém ligue um registro ao CNPJ de outra empresa,
      -- e um CNPJ com registros não pode ser apagado
      execute format('alter table public.%I add constraint %I foreign key (empresa_id, mei_id)
                      references public.of_meis (empresa_id, id)', t, t || '_mei_fk');
      execute format('create index %I on public.%I (empresa_id, mei_id)', t || '_mei_idx', t);
    end if;
  end loop;
end $$;

-- ---------- 4. número e data das notas ----------
alter table of_os     add column if not exists nota_servico_num  text not null default '';
alter table of_os     add column if not exists nota_servico_data date;
alter table of_os     add column if not exists nota_pecas_num    text not null default '';
alter table of_os     add column if not exists nota_pecas_data   date;
alter table of_vendas add column if not exists nota_pecas_num    text not null default '';
alter table of_vendas add column if not exists nota_pecas_data   date;

-- ---------- 5. segurança (igual às outras tabelas) ----------
alter table of_meis enable row level security;
drop policy if exists of_meis_all on of_meis;
create policy of_meis_all on of_meis for all to authenticated
  using (empresa_id = of_minha_empresa()) with check (empresa_id = of_minha_empresa());
revoke all on of_meis from anon, authenticated;
grant select on of_meis to authenticated;                  -- sem delete: CNPJ que saiu de uso é só desativado
grant insert (apelido, razao_social, cnpj, titular, ie, telefone, endereco, abertura, limite, ativo),
      update (apelido, razao_social, cnpj, titular, ie, telefone, endereco, abertura, limite, ativo) on of_meis to authenticated;

commit;

notify pgrst, 'reload schema';

-- conferência: devem aparecer 5 linhas "ok"
select 'cadastro dos CNPJs' as item,
       case when to_regclass('public.of_meis') is not null
             and not exists (select 1 from of_empresas e where not exists (select 1 from of_meis m where m.empresa_id = e.id and m.principal))
            then 'ok' else 'FALHOU' end as resultado
union all
select 'ligação nas 5 tabelas',
       case when (select count(*) from information_schema.columns where table_schema = 'public' and column_name = 'mei_id'
                  and table_name in ('of_os','of_vendas','of_lancamentos','of_mei_fora','of_notas')) = 5 then 'ok' else 'FALHOU' end
union all
select 'número e data das notas',
       case when (select count(*) from information_schema.columns where table_schema = 'public'
                  and table_name in ('of_os','of_vendas')
                  and column_name in ('nota_servico_num','nota_servico_data','nota_pecas_num','nota_pecas_data')) = 6 then 'ok' else 'FALHOU' end
union all
select 'segurança (RLS) ligada',
       case when (select relrowsecurity from pg_class where oid = to_regclass('public.of_meis'))
             and exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'of_meis' and policyname = 'of_meis_all')
            then 'ok' else 'FALHOU' end
union all
select 'visitante sem acesso',
       case when not has_table_privilege('anon', 'public.of_meis', 'select')
             and not has_table_privilege('authenticated', 'public.of_meis', 'delete') then 'ok' else 'FALHOU' end;
