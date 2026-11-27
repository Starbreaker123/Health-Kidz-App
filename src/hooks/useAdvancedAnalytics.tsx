import { useQuery } from '@tanstack/react-query';
import { listMeals, type StoredMeal } from '@/services/familyData';
import { calculateDailyIntakeFromMeals } from '@/utils/dailyIntakeCalculator';
import { calculateNutritionalGoals } from '@/utils/nutritionalGoalsCalculator';
import { daysBefore, localDate } from '@/utils/dateUtils';
import type { Child } from '@/types';

export function useAdvancedAnalytics(child?: Child, days = 14, end = localDate()) {
  const query = useQuery({
    queryKey: ['analytics', child?.id, days, end], enabled: !!child && !!end,
    queryFn: () => listMeals(child.id, daysBefore(end, days - 1), end),
  });
  const byDate = new Map<string, StoredMeal[]>();
  for (const meal of query.data ?? []) {
    const group = byDate.get(meal.date) ?? [];
    group.push(meal);
    byDate.set(meal.date, group);
  }
  const history = [...byDate.keys()].sort().map(date => ({ date, ...calculateDailyIntakeFromMeals(byDate.get(date)) }));
  const goals = calculateNutritionalGoals(child, calculateDailyIntakeFromMeals(byDate.get(end) ?? []));
  const cutoff = end && daysBefore(end, 6);
  const currentWeek = history.filter(day => day.date >= cutoff);
  const previousWeek = history.filter(day => day.date < cutoff);
  const weeklyStats = goals.map(goal => {
    const mean = (week: typeof history) => week.length ? week.reduce((sum, day) => sum + day[goal.nutrient], 0) / week.length : 0;
    const current = mean(currentWeek);
    const previous = mean(previousWeek);
    return { label: 'Average daily ' + goal.displayName.toLowerCase(), current, previous, target: goal.target,
      unit: goal.unit, trend: current > previous ? 'up' : current < previous ? 'down' : 'stable' };
  });
  let streak = 0;
  while (end && byDate.has(daysBefore(end, streak))) streak++;
  const nutritionHistory = history.map(day => ({
    date: day.date, calories: day.calories, protein: day.protein_g, carbs: day.carbs_g, fat: day.fat_g,
  }));
  const insights = history.length ? [{
    type: 'trend', title: 'Meal logging', priority: 'low',
    description: 'Meals logged on ' + history.length + ' of the last ' + days + ' days.',
  }] : [];
  return {
    loading: query.isLoading, nutritionHistory, insights, weeklyStats,
    goalsAchieved: goals.filter(goal => goal.current >= goal.target * 0.8).length,
    totalGoals: goals.length, streak, error: query.error?.message, refetch: query.refetch,
  };
}
