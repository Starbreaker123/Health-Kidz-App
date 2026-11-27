
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Clock, Utensils } from 'lucide-react';

interface MealPattern {
  mealType: string;
  averageCalories: number;
  frequency: number; // days per week
  commonFoods: string[];
}

interface EatingPattern {
  weekday: number | null;
  weekend: number | null;
}

interface NutritionPatternsProps {
  mealPatterns: MealPattern[];
  eatingPatterns: EatingPattern;
  selectedChild?: { name: string };
}

const NutritionPatterns: React.FC<NutritionPatternsProps> = ({
  mealPatterns,
  eatingPatterns,
  selectedChild
}) => {
  const getMealIcon = (mealType: string) => {
    switch (mealType.toLowerCase()) {
      case 'breakfast':
        return '🍳';
      case 'lunch':
        return '🥪';
      case 'dinner':
        return '🍽️';
      case 'snacks':
        return '🍎';
      default:
        return '🍴';
    }
  };

  return (
    <div className="space-y-6">
      {/* Meal Pattern Analysis */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Utensils className="w-5 h-5 text-green-500" />
            Meal Pattern Analysis for {selectedChild?.name || 'Your Child'}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {mealPatterns.map((pattern) => (
            <div key={pattern.mealType} className="p-4 border rounded-lg">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xl">{getMealIcon(pattern.mealType)}</span>
                  <h4 className="font-semibold text-gray-900 capitalize">{pattern.mealType}</h4>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-600">
                    {pattern.frequency}/7 days
                  </span>
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-medium text-gray-700 mb-1">Average Calories</p>
                  <p className="text-lg font-bold text-blue-600">{pattern.averageCalories}</p>
                </div>
                
                <div>
                  <p className="text-sm font-medium text-gray-700 mb-1">Common Foods</p>
                  <div className="flex flex-wrap gap-1">
                    {pattern.commonFoods.slice(0, 3).map((food, index) => (
                      <span key={index} className="text-xs bg-gray-100 px-2 py-1 rounded">
                        {food}
                      </span>
                    ))}
                    {pattern.commonFoods.length > 3 && (
                      <span className="text-xs text-gray-500">+{pattern.commonFoods.length - 3} more</span>
                    )}
                  </div>
                </div>
              </div>


            </div>
          ))}
        </CardContent>
      </Card>

      {/* Eating Patterns */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-purple-500" />
            Eating Behavior Patterns
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-gray-600">Average calories on days with logged meals</p>
          <p>Weekdays · {eatingPatterns.weekday ?? '—'} cal</p>
          <p>Weekends · {eatingPatterns.weekend ?? '—'} cal</p>
        </CardContent>
      </Card>
    </div>
  );
};

export default NutritionPatterns;
