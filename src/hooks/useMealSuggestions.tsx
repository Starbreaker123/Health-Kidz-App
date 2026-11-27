import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { searchMealsByNutrients } from '@/services/spoonacularApi';
import { searchMealsByMealType } from '@/services/edamamApi';
import { getEnhancedFallbackSuggestions } from '@/services/api/enhancedFallbackMeals';
import { isLocalWorkspace } from '@/integrations/supabase/client';
import { calculateAge } from '@/utils/dateUtils';
import type { Child } from '@/types';

const getCurrentMealType = (): string => {
  const currentHour = new Date().getHours();

  if (currentHour >= 6 && currentHour < 11) {
    return 'breakfast';
  } else if (currentHour >= 11 && currentHour < 16) {
    return 'lunch';
  } else if (currentHour >= 16 && currentHour < 21) {
    return 'dinner';
  } else {
    return 'snack';
  }
};

const calculateTargetNutrients = (childAge: number, mealType: string): { [key: string]: number } => {
  // Calculate basic nutrient targets based on child age and meal type
  let baseCalories = 0;
  let baseProtein = 0;
  let baseCarbs = 0;
  let baseFat = 0;

  // Age-based daily nutritional needs (simplified)
  if (childAge < 3) {
    baseCalories = 1000;
    baseProtein = 13;
    baseCarbs = 130;
    baseFat = 30;
  } else if (childAge < 6) {
    baseCalories = 1400;
    baseProtein = 19;
    baseCarbs = 130;
    baseFat = 40;
  } else if (childAge < 10) {
    baseCalories = 1800;
    baseProtein = 25;
    baseCarbs = 130;
    baseFat = 50;
  } else {
    baseCalories = 2000;
    baseProtein = 30;
    baseCarbs = 130;
    baseFat = 60;
  }

  // Meal-type multipliers
  let mealMultiplier = 0.25; // Default for snacks
  if (mealType === 'breakfast') {
    mealMultiplier = 0.25;
  } else if (mealType === 'lunch' || mealType === 'dinner') {
    mealMultiplier = 0.35;
  }

  return {
    calories: Math.round(baseCalories * mealMultiplier),
    protein: Math.round(baseProtein * mealMultiplier),
    carbs: Math.round(baseCarbs * mealMultiplier),
    fat: Math.round(baseFat * mealMultiplier)
  };
};

export function useMealSuggestions(child?: Child) {
  const mealType = getCurrentMealType();
  const [dismissed, setDismissed] = useState<Record<string, string[]>>({});
  const [limit, setLimit] = useState(3);
  const key = [child?.id, mealType].join('/');
  const suggestions = useQuery({
    queryKey: ['mealSuggestions', key, child?.birth_date],
    enabled: !!child,
    queryFn: async () => {
      if (isLocalWorkspace) return getEnhancedFallbackSuggestions(mealType, 20);
      const age = calculateAge(child.birth_date);
      const first = await searchMealsByNutrients(calculateTargetNutrients(age, mealType), mealType, age, 6);
      const extra = await searchMealsByMealType(mealType, age, 3, first.map(meal => meal.id));
      return [...first, ...extra];
    },
  });
  const available = useMemo(() => (suggestions.data ?? []).filter(meal => !dismissed[key]?.includes(meal.id)),
    [suggestions.data, dismissed, key]);
  return {
    mealSuggestions: available.slice(0, limit), loading: suggestions.isLoading,
    refreshSuggestions: suggestions.refetch,
    getMoreSuggestions: () => setLimit(count => count + 3),
    hasMore: limit < available.length,
    deleteSuggestion: (id: string) => setDismissed(old => ({ ...old, [key]: [...(old[key] ?? []), id] })),
  };
}
