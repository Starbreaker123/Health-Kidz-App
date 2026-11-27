import { isLocalWorkspace, supabase } from '@/integrations/supabase/client';
import type { Child, FoodItem } from '@/types';
import { accessWorkspace } from './localWorkspace';

type ChildInput = Omit<Child, 'id'>;
export interface MealInput {
  child_id: string;
  name: string;
  meal_type: string;
  date: string;
  notes?: string;
  water_glasses?: number;
}
export interface StoredMeal extends MealInput {
  id: string;
  created_at: string;
  total_calories: number;
  food_items: (FoodItem & { meal_id: string })[];
}

export async function listChildren(parentId: string): Promise<Child[]> {
  if (isLocalWorkspace) return accessWorkspace('readonly', family => family.children);
  const { data, error } = await supabase.from('children').select('*').eq('parent_id', parentId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function saveChild(child: ChildInput, id?: string) {
  if (isLocalWorkspace) return accessWorkspace('readwrite', family => {
    if (!id) {
      family.children.unshift({ ...child, id: crypto.randomUUID() });
      return;
    }
    const existing = family.children.find(row => row.id === id);
    if (!existing) throw new Error('Child profile was removed.');
    Object.assign(existing, child);
  });
  const { error } = id
    ? await supabase.from('children').update(child).eq('id', id).select('id').single()
    : await supabase.from('children').insert({ ...child, parent_id: child.parent_id });
  if (error) throw error;
}

export async function deleteChild(id: string) {
  if (isLocalWorkspace) return accessWorkspace('readwrite', family => {
    family.children = family.children.filter(child => child.id !== id);
    family.meals = family.meals.filter(meal => meal.child_id !== id);
  });
  const { error } = await supabase.from('children').delete().eq('id', id);
  if (error) throw error;
}

export async function listMeals(childId: string, start: string, end = start): Promise<StoredMeal[]> {
  if (isLocalWorkspace) return accessWorkspace('readonly', family =>
    family.meals.filter(meal => meal.child_id === childId && meal.date >= start && meal.date <= end));
  const { data, error } = await supabase.from('meals').select('*, food_items!food_items_meal_id_fkey(*)')
    .eq('child_id', childId).gte('date', start).lte('date', end).order('date', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function saveMeal(meal: MealInput, items: Omit<FoodItem, 'id'>[], id?: string) {
  if (!meal.date || !meal.name.trim() || !items.length) throw new Error('Enter a date, meal name and at least one food.');
  for (const food of items) {
    const values = [food.calories_per_unit, food.protein_g ?? 0, food.carbs_g ?? 0, food.fat_g ?? 0];
    if (!food.name.trim() || !Number.isFinite(food.quantity) || food.quantity <= 0 ||
        values.some(value => !Number.isFinite(value) || value < 0)) {
      throw new Error('Each food needs a name, a positive quantity and nonnegative nutrition values.');
    }
  }
  const foods = items.map(({ name, quantity, unit, calories_per_unit, protein_g, carbs_g, fat_g }) => ({
    name, quantity, unit, calories_per_unit: +calories_per_unit.toFixed(4), protein_g, carbs_g, fat_g,
  }));
  const total = Math.round(foods.reduce((sum, item) => sum + item.quantity * item.calories_per_unit, 0));
  if (isLocalWorkspace) return accessWorkspace('readwrite', family => {
    if (!family.children.some(child => child.id === meal.child_id)) throw new Error('Child profile was removed.');
    const existing = family.meals.find(row => row.id === id);
    if (id && !existing) throw new Error('Meal was removed.');
    const mealId = id ?? crypto.randomUUID();
    const record = {
      ...meal, id: mealId, total_calories: total, created_at: existing?.created_at ?? new Date().toISOString(),
      food_items: foods.map(food => ({ ...food, id: crypto.randomUUID(), meal_id: mealId })),
    };
    if (existing) Object.assign(existing, record);
    else family.meals.unshift(record);
  });
  const { error } = await supabase.rpc('save_family_meal', {
    meal_id_to_edit: id ?? null, meal_data: { ...meal, total_calories: total }, foods,
  });
  if (error) throw error;
}

export async function removeMeal(id: string) {
  if (isLocalWorkspace) return accessWorkspace('readwrite', family => {
    family.meals = family.meals.filter(meal => meal.id !== id);
  });
  const { error } = await supabase.from('meals').delete().eq('id', id);
  if (error) throw error;
}
