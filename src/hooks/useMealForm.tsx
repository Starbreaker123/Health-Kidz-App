
import { useState, useEffect } from 'react';
import { saveMeal } from '@/services/familyData';
import { useToast } from '@/hooks/use-toast';
import { FoodItem as FoodItemType } from '@/types';
import { logger } from '@/lib/logger';

interface MealData {
  name: string;
  meal_type: string;
  notes: string;
  water_glasses: number;
}

type FoodItem = FoodItemType;

export const useMealForm = (
  childId: string,
  date: string,
  prePopulatedData?: { name?: string; meal_type?: string; notes?: string; water_glasses?: number; foodItems?: Omit<FoodItem, 'id'>[] },
  onSave?: () => void
) => {
  const [mealData, setMealData] = useState<MealData>({
    name: '',
    meal_type: 'breakfast',
    notes: '',
    water_glasses: 0
  });
  const [foodItems, setFoodItems] = useState<FoodItem[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (prePopulatedData) {
      setMealData({
        name: prePopulatedData.name || '',
        meal_type: prePopulatedData.meal_type || 'breakfast',
        notes: prePopulatedData.notes || '',
        water_glasses: prePopulatedData.water_glasses || 0
      });
      
      if (prePopulatedData.foodItems) {
        setFoodItems(prePopulatedData.foodItems.map((item, index: number) => ({
          ...item,
          id: `prepop-${index}`
        })) as FoodItem[]);
      }
    } else {
      // If prePopulatedData was cleared, reset the form to defaults
      setMealData({
        name: '',
        meal_type: 'breakfast',
        notes: '',
        water_glasses: 0
      });
      setFoodItems([]);
    }
  }, [prePopulatedData]);

  const handleSave = async () => {
    if (!mealData.name || foodItems.length === 0) {
      toast({
        title: "Error",
        description: "Please enter a meal name and add at least one food item.",
        variant: "destructive",
      });
      return;
    }

    setIsSaving(true);
    
    try {
      await saveMeal({ ...mealData, child_id: childId, date }, foodItems);

      toast({
        title: "Success",
        description: "Meal added successfully!",
      });

      onSave?.();
    } catch (error) {
      logger.error('Error saving meal:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to save meal. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return {
    mealData,
    setMealData,
    foodItems,
    setFoodItems,
    isSaving,
    handleSave
  };
};
