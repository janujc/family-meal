"use client";

import { useState } from "react";
import { MealDialog } from "./meal-dialog";
import type { PlannedMeal } from "@/lib/database.types";

interface MealCellProps {
  date: string;
  slotId: string;
  slotName: string;
  meals: PlannedMeal[];
  familyId: string;
  onChanged: () => void;
}

export function MealCell({ date, slotId, slotName, meals, familyId, onChanged }: MealCellProps) {
  const [open, setOpen] = useState(false);
  const [editingMeal, setEditingMeal] = useState<PlannedMeal | null>(null);

  const openForNew = () => {
    setEditingMeal(null);
    setOpen(true);
  };

  const openForEdit = (meal: PlannedMeal) => {
    setEditingMeal(meal);
    setOpen(true);
  };

  return (
    <>
      <div className="bg-background p-2 min-h-[4rem] text-left w-full min-w-0 flex flex-col gap-1">
        {meals.map((meal) => (
          <button
            key={meal.id}
            onClick={() => openForEdit(meal)}
            className="text-left hover:bg-accent rounded px-1 -mx-1 transition-colors"
          >
            <div className="text-sm font-medium break-words">{meal.title}</div>
            {meal.notes && (
              <div className="text-xs text-muted-foreground break-words line-clamp-2">{meal.notes}</div>
            )}
          </button>
        ))}
        <button
          onClick={openForNew}
          className="text-muted-foreground text-lg hover:bg-accent rounded transition-colors flex items-center justify-center"
          style={{ minHeight: meals.length === 0 ? "3rem" : undefined }}
        >
          +
        </button>
      </div>
      <MealDialog
        key={editingMeal?.id ?? "new"}
        open={open}
        onOpenChange={setOpen}
        date={date}
        slotId={slotId}
        slotName={slotName}
        meal={editingMeal}
        familyId={familyId}
        onChanged={onChanged}
      />
    </>
  );
}
