-- =====================================================================
-- BANHEZA OFICINA — dados para o balanço: saldo de caixa, bens e empréstimos
-- Rode DEPOIS do supabase-oficina-base.sql. Pode rodar mais de uma vez.
--
-- Para desfazer (apaga só o que foi informado para o balanço):
--   drop table if exists of_patrimonio;
-- =====================================================================

create table if not exists of_patrimonio (
  id         uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default of_minha_empresa() references of_empresas(id) on delete cascade,
  tipo       text not null check (tipo in ('caixa','bem','divida')),
  descricao  text not null default '',
  valor      numeric(12,2) not null default 0,   -- caixa pode ser negativo (cheque especial)
  data       date not null default current_date,
  criado_em  timestamptz not null default now()
);
create index if not exists of_patrimonio_emp_idx on of_patrimonio (empresa_id);

alter table of_patrimonio enable row level security;
drop policy if exists of_patrimonio_all on of_patrimonio;
create policy of_patrimonio_all on of_patrimonio for all to authenticated
  using (empresa_id = of_minha_empresa()) with check (empresa_id = of_minha_empresa());
revoke all on of_patrimonio from anon;
grant select, insert, update, delete on of_patrimonio to authenticated;

-- conferência: devem aparecer 3 linhas "ok"
select 'tabela criada' as item,
       case when to_regclass('public.of_patrimonio') is not null then 'ok' else 'FALHOU' end as resultado
union all
select 'segurança (RLS) ligada',
       case when (select relrowsecurity from pg_class where oid = to_regclass('public.of_patrimonio')) then 'ok' else 'FALHOU' end
union all
select 'visitante sem acesso',
       case when not has_table_privilege('anon', 'public.of_patrimonio', 'select') then 'ok' else 'FALHOU' end;
