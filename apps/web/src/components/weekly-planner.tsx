"use client";

import React, { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { MealCell } from "./meal-cell";
import type { MealSlot, PlannedMeal } from "@/lib/database.types";

const FAMILY_ID = "a0000000-0000-0000-0000-000000000001";
const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function getMonday(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function formatDate(date: Date): string {
  return date.toISOString().split("T")[0];
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function WeeklyPlanner() {
  const [monday, setMonday] = useState(() => getMonday(new Date()));
  const [mealSlots, setMealSlots] = useState<MealSlot[]>([]);
  const [meals, setMeals] = useState<PlannedMeal[]>([]);
  const [showAllSlots, setShowAllSlots] = useState(false);

  const weekDates = DAY_NAMES.map((_, i) => addDays(monday, i));
  const startDate = formatDate(monday);
  const endDate = formatDate(addDays(monday, 6));

  const fetchData = useCallback(async () => {
    const [slotsRes, mealsRes] = await Promise.all([
      supabase
        .from("meal_slots")
        .select("*")
        .eq("family_id", FAMILY_ID)
        .order("sort_order"),
      supabase
        .from("planned_meals")
        .select("*")
        .eq("family_id", FAMILY_ID)
        .gte("date", startDate)
        .lte("date", endDate),
    ]);
    if (slotsRes.data) setMealSlots(slotsRes.data as MealSlot[]);
    if (mealsRes.data) setMeals(mealsRes.data as PlannedMeal[]);
  }, [startDate, endDate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const visibleSlots = showAllSlots
    ? mealSlots
    : mealSlots.filter((s) => s.name === "dinner");

  const getMeals = (date: string, slotId: string) =>
    meals.filter((m) => m.date === date && m.meal_slot_id === slotId);

  const today = formatDate(new Date());

  return (
    <div className="min-h-screen p-4 md:p-8 mx-auto">
      <div className="flex items-center justify-end mb-6">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowAllSlots((v) => !v)}
        >
          {showAllSlots ? "Dinner only" : "All meals"}
        </Button>
      </div>

      <div className="flex items-center justify-between mb-4">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setMonday(addDays(monday, -7))}
        >
          &larr; Prev
        </Button>
        <span className="font-medium">
          {monday.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          {" - "}
          {addDays(monday, 6).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
        </span>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setMonday(addDays(monday, 7))}
        >
          Next &rarr;
        </Button>
      </div>

      <div className="grid gap-px bg-border w-full" style={{ gridTemplateColumns: `5rem repeat(7, minmax(0, 1fr))` }}>
        {/* Header row */}
        <div className="bg-background p-2" />
        {weekDates.map((date, i) => {
          const dateStr = formatDate(date);
          return (
            <div
              key={i}
              className={`bg-background p-2 text-center text-sm font-medium ${
                dateStr === today ? "text-primary font-bold" : ""
              }`}
            >
              <div>{DAY_NAMES[i]}</div>
              <div className="text-xs text-muted-foreground">
                {date.getDate()}
              </div>
            </div>
          );
        })}

        {/* Meal rows */}
        {visibleSlots.map((slot) => (
          <React.Fragment key={slot.id}>
            <div
              className="bg-background p-2 text-sm font-medium capitalize flex items-center"
            >
              {slot.name}
            </div>
            {weekDates.map((date, i) => {
              const dateStr = formatDate(date);
              return (
                <MealCell
                  key={`${slot.id}-${i}`}
                  date={dateStr}
                  slotId={slot.id}
                  slotName={slot.name}
                  meals={getMeals(dateStr, slot.id)}
                  familyId={FAMILY_ID}
                  onChanged={fetchData}
                />
              );
            })}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}
