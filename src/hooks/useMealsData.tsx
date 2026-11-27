import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { listChildren, listMeals, removeMeal } from '@/services/familyData';

export function useMealsData(childId: string, date: string) {
  const { user } = useAuth();
  const { toast } = useToast();
  const children = useQuery({
    queryKey: ['children', user?.id], queryFn: () => listChildren(user.id), enabled: !!user,
  });
  const meals = useQuery({
    queryKey: ['meals', user?.id, childId, date],
    queryFn: () => listMeals(childId, date),
    enabled: !!user && !!childId && !!date,
  });
  const foodItems = useMemo(() => Object.fromEntries((meals.data ?? []).map(meal => [meal.id, meal.food_items])), [meals.data]);

  async function deleteMeal(id: string) {
    try {
      await removeMeal(id);
      await meals.refetch();
      toast({ title: 'Meal deleted' });
    } catch {
      toast({ title: 'Unable to delete meal', variant: 'destructive' });
    }
  }

  return {
    children: children.data ?? [], meals: meals.data ?? [], foodItems,
    loading: children.isLoading || meals.isLoading, error: children.error || meals.error,
    deleteMeal, refreshData: meals.refetch,
  };
}
