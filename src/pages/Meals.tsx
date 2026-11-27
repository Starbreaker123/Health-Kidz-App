import { useLocation, useSearchParams } from 'react-router-dom';
import { localDate } from '@/utils/dateUtils';
import { useEffect, useMemo, useState } from 'react';
import Layout from '@/components/Layout';
import SmartMealSuggestions from '@/components/SmartMealSuggestions';
import ChildDateSelector from '@/components/ChildDateSelector';
import DailySummary from '@/components/DailySummary';
import MealsList from '@/components/MealsList';
import { useMealsData } from '@/hooks/useMealsData';
import { useMealSuggestions } from '@/hooks/useMealSuggestions';
// Import MealSuggestion type from spoonacularApi since it's the primary service
import type { StoredMeal } from '@/services/familyData';
import { calculateDailyIntakeFromMeals } from '@/utils/dailyIntakeCalculator';
import type { MealSuggestion } from '@/services/spoonacularApi';

import MealsHeader from "@/components/meals/MealsHeader";
import MealsLoadingState from "@/components/meals/MealsLoadingState";
import MealsEmptyState from "@/components/meals/MealsEmptyState";
import MealsActions from "@/components/meals/MealsActions";


const Meals = () => {
  const [activeTab, setActiveTab] = useState('meals');
  const location = useLocation();
  const [selectedChildId, setSelectedChildId] = useState<string>(location.state?.childId || '');
  const [selectedDate, setSelectedDate] = useState<string>(() => location.state?.date || localDate());
  const [params, setParams] = useSearchParams();
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingMeal, setEditingMeal] = useState<StoredMeal | null>(null);
  const [prePopulatedMeal, setPrePopulatedMeal] = useState<any>(null);

  const { children, meals, foodItems, loading, error, deleteMeal, refreshData } = useMealsData(selectedChildId, selectedDate);
  
  // Set first child as selected when children are loaded
  useEffect(() => {
    if (children.length > 0 && !children.some(child => child.id === selectedChildId)) {
      setSelectedChildId(children[0].id);
    }
  }, [children, selectedChildId]);

  useEffect(() => {
    if (selectedChildId && params.get('action') === 'add') {
      setShowAddForm(true);
      const next = new URLSearchParams(params);
      next.delete('action');
      setParams(next, { replace: true });
    }
  }, [selectedChildId, params, setParams]);

  useEffect(() => {
    if (!loading && selectedChildId && location.hash === '#suggestions') {
      document.getElementById('suggestions')?.scrollIntoView();
    }
  }, [loading, selectedChildId, location.hash]);

  const selectedChild = children.find(child => child.id === selectedChildId);
  const { mealSuggestions, loading: suggestionsLoading, refreshSuggestions, getMoreSuggestions, hasMore, deleteSuggestion } = useMealSuggestions(selectedChild);

  const handleMealSelect = (suggestion: MealSuggestion) => {
    // Calculate estimated calories per ingredient based on suggestion totals
    const ingredientCount = suggestion.ingredients.length;
    const caloriesPerIngredient = ingredientCount > 0 ? suggestion.calories / ingredientCount : 0;
    const proteinPerIngredient = ingredientCount > 0 ? suggestion.protein / ingredientCount : 0;
    const carbsPerIngredient = ingredientCount > 0 ? suggestion.carbs / ingredientCount : 0;
    const fatPerIngredient = ingredientCount > 0 ? suggestion.fat / ingredientCount : 0;

    const prePopulated = {
      name: suggestion.name,
      meal_type: suggestion.mealType,
      notes: suggestion.description,
      foodItems: suggestion.ingredients.map(ingredient => ({
        name: ingredient,
        quantity: 1,
        unit: 'serving',
        calories_per_unit: caloriesPerIngredient,
        protein_g: proteinPerIngredient,
        carbs_g: carbsPerIngredient,
        fat_g: fatPerIngredient
      }))
    };
    
    setPrePopulatedMeal(prePopulated);
    setShowAddForm(true);
  };

  const handleAddMeal = async () => {
    setShowAddForm(false);
    setPrePopulatedMeal(null);
    await refreshData();
    refreshSuggestions();
  };

  const handleEditMeal = async () => {
    setEditingMeal(null);
    await refreshData();
    refreshSuggestions();
  };

  const dailyIntake = useMemo(() => calculateDailyIntakeFromMeals(meals), [meals]);

  if (loading) {
    return <MealsLoadingState activeTab={activeTab} setActiveTab={setActiveTab} />;
  }

  if (error) {
    return <Layout activeTab={activeTab} onTabChange={setActiveTab}><p role="alert">Could not load your meals. Reload this page to try again.</p></Layout>;
  }

  if (children.length === 0) {
    return <MealsEmptyState activeTab={activeTab} setActiveTab={setActiveTab} />;
  }

  return (
    <Layout activeTab={activeTab} onTabChange={setActiveTab}>
      <div className="space-y-6">
        <MealsHeader
          onAddMeal={() => {
            setPrePopulatedMeal(null);
            setShowAddForm(true);
          }}
        />

        <ChildDateSelector
          children={children}
          selectedChildId={selectedChildId}
          selectedDate={selectedDate}
          onChildChange={setSelectedChildId}
          onDateChange={date => setSelectedDate(date || localDate())}
        />

        {selectedChildId && (
          <DailySummary
            child={selectedChild}
            dailyIntake={dailyIntake}
          />
        )}

        {selectedChildId && (
          <section id="suggestions" className="scroll-mt-20"><SmartMealSuggestions
            mealSuggestions={mealSuggestions}
            selectedChild={selectedChild}
            loading={suggestionsLoading}
            onMealSelect={handleMealSelect}
            onDeleteSuggestion={deleteSuggestion}
            onGetMoreSuggestions={hasMore ? getMoreSuggestions : undefined}
          /></section>
        )}

        {selectedChildId && (
          <MealsList
            meals={meals}
            foodItems={foodItems}
            onEditMeal={setEditingMeal}
            onDeleteMeal={deleteMeal}
            onAddFirstMeal={() => {
              setPrePopulatedMeal(null);
              setShowAddForm(true);
            }}
          />
        )}

        <MealsActions
          showAddForm={showAddForm}
          setShowAddForm={setShowAddForm}
          prePopulatedMeal={prePopulatedMeal}
          setPrePopulatedMeal={setPrePopulatedMeal}
          selectedChildId={selectedChildId}
          selectedDate={selectedDate}
          selectedChild={selectedChild}
          onAddMeal={handleAddMeal}
          editingMeal={editingMeal}
          setEditingMeal={setEditingMeal}
          onEditMeal={handleEditMeal}
        />
      </div>
    </Layout>
  );
};

export default Meals;
