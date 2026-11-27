import { useQuery } from '@tanstack/react-query';
import { parseISO, isWeekend } from 'date-fns';
import { listMeals, type StoredMeal } from '@/services/familyData';
import { calculateDailyIntakeFromMeals } from '@/utils/dailyIntakeCalculator';
import { calculateNutritionalGoals } from '@/utils/nutritionalGoalsCalculator';
import { daysBefore, localDate } from '@/utils/dateUtils';
import type { Child } from '@/types';

export function useAdvancedInsights(child?: Child, days = 30, end = localDate()) {
  const query = useQuery({
    queryKey: ['meal-patterns', child?.id, days, end], enabled: !!child && !!end,
    queryFn: () => listMeals(child.id, daysBefore(end, Math.max(60, days) - 1), end),
  });
  const all = query.data ?? [];
  function period(first: number, last: number) {
    if (!end) return [];
    const from = daysBefore(end, last);
    const until = daysBefore(end, first);
    return all.filter(meal => meal.date >= from && meal.date <= until);
  }
  const recent = period(0, days - 1);
  const loggedDays = (meals: StoredMeal[]) => new Set(meals.map(meal => meal.date)).size;
  function compare(label: string, data: StoredMeal[]) {
    const count = loggedDays(data);
    const intake = calculateDailyIntakeFromMeals(data);
    const goals = calculateNutritionalGoals(child, intake);
    return {
      period: label, calories: Math.round(intake.calories / count), protein: Math.round(intake.protein_g / count),
      goalsMet: Math.round(100 * goals.filter(goal => goal.current / count >= goal.target * 0.8).length / goals.length),
      variety: new Set(data.flatMap(meal => meal.food_items.map(food => food.name.toLowerCase()))).size,
    };
  }
  function comparisons(length: number) {
    return [period(length, length * 2 - 1), period(0, length - 1)].flatMap((data, index) =>
      data.length ? [compare((index ? 'Latest ' : 'Previous ') + length + ' days', data)] : []);
  }
  const mealPatterns = [...new Set(recent.map(meal => meal.meal_type))].map(mealType => {
    const group = recent.filter(meal => meal.meal_type === mealType);
    const counts = new Map<string, number>();
    group.forEach(meal => meal.food_items.forEach(food => counts.set(food.name, (counts.get(food.name) ?? 0) + 1)));
    return {
      mealType, averageCalories: Math.round(group.reduce((sum, meal) => sum + meal.total_calories, 0) / group.length),
      frequency: +(7 * loggedDays(group) / days).toFixed(1),
      commonFoods: [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a)),
    };
  });
  function average(group: StoredMeal[]) {
    return group.length ? Math.round(group.reduce((sum, meal) => sum + meal.total_calories, 0) / loggedDays(group)) : null;
  }
  const weekday = average(recent.filter(meal => !isWeekend(parseISO(meal.date))));
  const weekend = average(recent.filter(meal => isWeekend(parseISO(meal.date))));
  const advancedInsights = recent.length ? [{
    id: 'logged-foods', type: 'trend', category: 'nutrition', title: 'Food variety',
    description: 'Your meal log includes ' + compare('', recent).variety + ' distinct foods in the last ' + days + ' days.',
  }] : [];
  return {
    loading: query.isLoading, advancedInsights, mealPatterns, eatingPatterns: { weekday, weekend },
    weeklyComparisons: comparisons(7), monthlyComparisons: comparisons(30), error: query.error?.message, refetch: query.refetch,
  };
}
