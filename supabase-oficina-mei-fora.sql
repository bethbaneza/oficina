-- =====================================================================
-- BANHEZA OFICINA — receita do mesmo MEI que NÃO é da oficina
-- (por exemplo, um contrato de outra atividade). Conta só para o limite do MEI:
-- não entra na DRE, no financeiro nem nos relatórios da oficina.
-- Rode DEPOIS do supabase-oficina-base.sql. Pode rodar mais de uma vez.
--
-- Para desfazer (apaga só o que foi informado aqui):
--   drop table if exists of_mei_fora;
-- =====================================================================

create table if not exists of_mei_fora (
  id         uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default of_minha_empresa() references of_empresas(id) on delete cascade,
  descricao  text not null default '',
  valor      numeric(12,2) not null default 0 check (valor >= 0),   -- por mês
  inicio     date not null,                                        -- primeiro dia do mês inicial
  fim        date,                                                 -- primeiro dia do último mês; vazio = sem prazo
  com_nota   boolean not null default true,
  criado_em  timestamptz not null default now()
);
create index if not exists of_mei_fora_emp_idx on of_mei_fora (empresa_id);

alter table of_mei_fora enable row level security;
drop policy if exists of_mei_fora_all on of_mei_fora;
create policy of_mei_fora_all on of_mei_fora for all to authenticated
  using (empresa_id = of_minha_empresa()) with check (empresa_id = of_minha_empresa());
revoke all on of_mei_fora from anon;
grant select, insert, update, delete on of_mei_fora to authenticated;

-- conferência: devem aparecer 3 linhas "ok"
select 'tabela criada' as item,
       case when to_regclass('public.of_mei_fora') is not null then 'ok' else 'FALHOU' end as resultado
union all
select 'segurança (RLS) ligada',
       case when (select relrowsecurity from pg_class where oid = to_regclass('public.of_mei_fora')) then 'ok' else 'FALHOU' end
union all
select 'visitante sem acesso',
       case when not has_table_privilege('anon', 'public.of_mei_fora', 'select') then 'ok' else 'FALHOU' end;
