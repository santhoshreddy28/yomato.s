-- Persist the optional kitchen note entered during checkout.
alter table public.orders add column if not exists order_note text;

-- Patch the current place_order implementation without changing its pricing,
-- game or stock logic. This keeps the migration compatible with the latest
-- deployed function version.
do $$
declare
  definition text;
begin
  select pg_get_functiondef('public.place_order(uuid,jsonb,jsonb,uuid)'::regprocedure)
    into definition;
  definition := replace(definition,
    'v_shift smallint := case when v_section = ''rice'' then 1 else null end;',
    'v_shift smallint := case when v_section = ''rice'' then 1 else null end; v_note text := left(coalesce(p_details->>''note'', ''''), 300);');
  definition := replace(definition,
    'v_shift smallint := null;',
    'v_shift smallint := null; v_note text := left(coalesce(p_details->>''note'', ''''), 300);');
  definition := replace(definition,
    'shift, idempotency_key, game_challenge_id, business, section)',
    'shift, order_note, idempotency_key, game_challenge_id, business, section)');
  definition := replace(definition,
    'v_sub, v_disc, v_sub-v_disc, v_shift, p_key,',
    'v_sub, v_disc, v_sub-v_disc, v_shift, v_note, p_key,');
  execute definition;
end;
$$;
