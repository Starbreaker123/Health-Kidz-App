import { useLocation } from 'react-router-dom';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useChildrenData } from './useChildrenData';
import { useAdvancedAnalytics } from './useAdvancedAnalytics';
import { useAdvancedInsights } from './useAdvancedInsights';
import { listMeals } from '@/services/familyData';
import { calculateDailyIntakeFromMeals } from '@/utils/dailyIntakeCalculator';
import { calculateNutritionalGoals } from '@/utils/nutritionalGoalsCalculator';
import { processMacroData } from '@/utils/macroDataProcessor';
import { analyzeNutrientGaps } from '@/services/spoonacularApi';
import { localDate } from '@/utils/dateUtils';

export function useEnhancedProgressData(user: { id: string }) {
  const { state } = useLocation();
  const [selectedDate, selectDate] = useState<string>(() => state?.date || localDate());
  const profiles = useChildrenData(user, state?.childId);
  const { selectedChild, selectedChildId } = profiles;
  const meals = useQuery({
    queryKey: ['meals', user?.id, selectedChildId, selectedDate],
    enabled: !!selectedChildId && !!selectedDate,
    queryFn: () => listMeals(selectedChildId, selectedDate),
  });
  const dailyIntake = calculateDailyIntakeFromMeals(meals.data ?? []);
  const nutritionalGoals = calculateNutritionalGoals(selectedChild, dailyIntake);
  const targets = Object.fromEntries(nutritionalGoals.map(goal => [goal.nutrient, goal.target]));
  const analytics = useAdvancedAnalytics(selectedChild, 14, selectedDate);
  const patterns = useAdvancedInsights(selectedChild, 30, selectedDate);

  return {
    ...profiles, ...analytics, ...patterns, selectedDate, setSelectedDate: (date: string) => selectDate(date || localDate()), dailyIntake, nutritionalGoals,
    nutrientGaps: selectedChild ? analyzeNutrientGaps(dailyIntake, selectedChild, targets) : [],
    macroData: processMacroData(dailyIntake), enhancedNutritionHistory: analytics.nutritionHistory,
    loading: profiles.loading || meals.isLoading || analytics.loading || patterns.loading,
    errors: { children: profiles.error, dailyIntake: meals.error?.message, general: analytics.error || patterns.error },
    refetch: { children: profiles.refetch, dailyIntake: () => meals.refetch(), history: () => { analytics.refetch(); patterns.refetch(); } },
  };
}
