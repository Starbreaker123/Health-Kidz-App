-- Preserve per-gram values until the total for a meal is rounded.
alter table public.food_items
  alter column calories_per_unit type numeric,
  alter column protein_g type numeric,
  alter column carbs_g type numeric,
  alter column fat_g type numeric;

-- Save the meal and all of its foods together under the caller's row policies.
create function public.save_family_meal(meal_id_to_edit uuid, meal_data jsonb, foods jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  saved_id uuid;
begin
  if coalesce(jsonb_array_length(foods), 0) = 0 or nullif(trim(meal_data->>'name'), '') is null then
    raise exception 'Provide a meal name and at least one food item';
  end if;

  if meal_id_to_edit is null then
    insert into public.meals (child_id, name, meal_type, date, total_calories, notes, water_glasses)
    values ((meal_data->>'child_id')::uuid, meal_data->>'name', meal_data->>'meal_type',
      (meal_data->>'date')::date, (meal_data->>'total_calories')::int, meal_data->>'notes',
      coalesce((meal_data->>'water_glasses')::int, 0))
    returning id into saved_id;
  else
    update public.meals set name = meal_data->>'name', meal_type = meal_data->>'meal_type',
      notes = meal_data->>'notes', total_calories = (meal_data->>'total_calories')::int,
      water_glasses = coalesce((meal_data->>'water_glasses')::int, water_glasses), updated_at = now()
    where id = meal_id_to_edit and child_id = (meal_data->>'child_id')::uuid
    returning id into strict saved_id;
    delete from public.food_items where meal_id = saved_id;
  end if;

  insert into public.food_items (meal_id, name, quantity, unit, calories_per_unit, protein_g, carbs_g, fat_g)
  select saved_id, f.name, f.quantity, f.unit, f.calories_per_unit, f.protein_g, f.carbs_g, f.fat_g
  from jsonb_to_recordset(foods) as f(name text, quantity numeric, unit text, calories_per_unit numeric,
    protein_g numeric, carbs_g numeric, fat_g numeric);
  return saved_id;
end;
$$;

revoke all on function public.save_family_meal(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.save_family_meal(uuid, jsonb, jsonb) to authenticated;
