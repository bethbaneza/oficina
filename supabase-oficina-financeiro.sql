-- =====================================================================
-- BANHEZA OFICINA — Etapa 4: financeiro (contas a pagar e a receber, caixa) e relatórios
-- Rode DEPOIS dos arquivos base, produtos, os e estoque. Pode rodar mais de uma vez.
--
-- Para desfazer (apaga só os lançamentos avulsos e a data de pagamento; o resto fica):
--   drop table if exists of_lancamentos cascade;
--   alter table of_os drop column if exists pago_em;
--   alter table of_vendas drop column if exists pago_em;
--   alter table of_compras drop column if exists pago_em;
-- =====================================================================

-- data em que o dinheiro realmente entrou/saiu (para o caixa do mês)
alter table of_os      add column if not exists pago_em date;
alter table of_vendas  add column if not exists pago_em date;
alter table of_compras add column if not exists pago_em date;

-- despesas e receitas avulsas (aluguel, luz, salário, imposto, venda de sucata...)
create table if not exists of_lancamentos (
  id         uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default of_minha_empresa() references of_empresas(id) on delete cascade,
  tipo       text not null check (tipo in ('receita','despesa')),
  descricao  text not null,
  categoria  text not null default '',
  valor      numeric(12,2) not null check (valor > 0),
  data       date not null default current_date,      -- vencimento
  pago       boolean not null default false,
  pago_em    date,
  forma_pgto text not null default '',
  obs        text not null default '',
  grupo_id   uuid,                                    -- liga os lançamentos repetidos todo mês
  criado_em  timestamptz not null default now()
);
create index if not exists of_lancamentos_emp_idx  on of_lancamentos (empresa_id, data);
create index if not exists of_lancamentos_grp_idx  on of_lancamentos (grupo_id);

-- ---------- segurança (igual às outras tabelas) ----------
alter table of_lancamentos enable row level security;
drop policy if exists of_lancamentos_all on of_lancamentos;
create policy of_lancamentos_all on of_lancamentos for all to authenticated
  using (empresa_id = of_minha_empresa()) with check (empresa_id = of_minha_empresa());
revoke all on of_lancamentos from anon;
grant select, insert, update, delete on of_lancamentos to authenticated;

-- conferência: devem aparecer 4 linhas "ok"
select 'tabela criada' as item,
       case when to_regclass('public.of_lancamentos') is not null then 'ok' else 'FALHOU' end as resultado
union all
select 'data de pagamento nas 3 tabelas',
       case when (select count(*) from information_schema.columns
                  where table_schema = 'public' and column_name = 'pago_em'
                    and table_name in ('of_os','of_vendas','of_compras')) = 3 then 'ok' else 'FALHOU' end
union all
select 'segurança (RLS) ligada',
       case when (select relrowsecurity from pg_class where oid = to_regclass('public.of_lancamentos')) then 'ok' else 'FALHOU' end
union all
select 'visitante sem acesso',
       case when not has_table_privilege('anon', 'public.of_lancamentos', 'select') then 'ok' else 'FALHOU' end;
