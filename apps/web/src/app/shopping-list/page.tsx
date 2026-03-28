"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import {
  aggregateIngredients,
  type AggregatedIngredient,
} from "@/lib/shopping-list";
import type { RecipeIngredient } from "@/lib/database.types";

const FAMILY_ID = "a0000000-0000-0000-0000-000000000001";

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

export default function ShoppingListPage() {
  const [monday, setMonday] = useState(() => getMonday(new Date()));
  const [items, setItems] = useState<AggregatedIngredient[]>([]);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const startDate = formatDate(monday);
  const endDate = formatDate(addDays(monday, 6));

  const fetchIngredients = useCallback(async () => {
    setLoading(true);
    setChecked(new Set());

    // Get planned meals for the week that have a recipe
    const { data: meals } = await supabase
      .from("planned_meals")
      .select("recipe_id")
      .eq("family_id", FAMILY_ID)
      .gte("date", startDate)
      .lte("date", endDate)
      .not("recipe_id", "is", "null");

    if (!meals || meals.length === 0) {
      setItems([]);
      setLoading(false);
      return;
    }

    const recipeIds = [...new Set(meals.map((m) => m.recipe_id as string))];

    const { data: ingredients } = await supabase
      .from("recipe_ingredients")
      .select("*")
      .in("recipe_id", recipeIds);

    setItems(aggregateIngredients((ingredients as RecipeIngredient[]) ?? []));
    setLoading(false);
  }, [startDate, endDate]);

  useEffect(() => {
    fetchIngredients();
  }, [fetchIngredients]);

  const toggleCheck = (key: string) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <div className="min-h-screen p-4 md:p-8 mx-auto max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setMonday(addDays(monday, -7))}
        >
          &larr; Prev
        </Button>
        <span className="font-medium">
          {monday.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          })}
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

      {loading ? (
        <p className="text-muted-foreground text-center py-12">Loading…</p>
      ) : items.length === 0 ? (
        <p className="text-muted-foreground text-center py-12">
          No recipes planned for this week.
        </p>
      ) : (
        <>
          <ul className="space-y-1">
            {items
              .filter((item) => !checked.has(item.key))
              .map((item) => (
                <li key={item.key} className="flex items-center gap-3 py-1">
                  <input
                    type="checkbox"
                    checked={false}
                    onChange={() => toggleCheck(item.key)}
                    className="h-4 w-4 rounded border-border"
                  />
                  <span>
                    {item.quantity != null && (
                      <span className="font-medium">
                        {item.quantity % 1 === 0
                          ? item.quantity
                          : item.quantity.toFixed(2)}{" "}
                      </span>
                    )}
                    {item.unit && <span>{item.unit} </span>}
                    {item.name}
                  </span>
                </li>
              ))}
          </ul>
          {checked.size > 0 && (
            <>
              <hr className="my-4 border-border" />
              <p className="text-xs text-muted-foreground mb-2">Checked off</p>
              <ul className="space-y-1">
                {items
                  .filter((item) => checked.has(item.key))
                  .map((item) => (
                    <li key={item.key} className="flex items-center gap-3 py-1">
                      <input
                        type="checkbox"
                        checked={true}
                        onChange={() => toggleCheck(item.key)}
                        className="h-4 w-4 rounded border-border"
                      />
                      <span className="line-through text-muted-foreground">
                        {item.quantity != null && (
                          <span className="font-medium">
                            {item.quantity % 1 === 0
                              ? item.quantity
                              : item.quantity.toFixed(2)}{" "}
                          </span>
                        )}
                        {item.unit && <span>{item.unit} </span>}
                        {item.name}
                      </span>
                    </li>
                  ))}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  );
}
