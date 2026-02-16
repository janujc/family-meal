"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from "lucide-react";
import type { PlannedMeal } from "@/lib/database.types";

interface ImportedIngredient {
  raw: string;
  name: string;
  quantity: number | null;
  unit: string | null;
}

interface ImportedRecipe {
  title: string;
  servings: number | null;
  instructions: string | null;
  ingredients: ImportedIngredient[];
  source_url: string;
}

interface MealDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  date: string;
  slotId: string;
  slotName: string;
  meal: PlannedMeal | null;
  familyId: string;
  onChanged: () => void;
}

export function MealDialog({
  open,
  onOpenChange,
  date,
  slotId,
  slotName,
  meal,
  familyId,
  onChanged,
}: MealDialogProps) {
  const [title, setTitle] = useState(meal?.title ?? "");
  const [notes, setNotes] = useState(meal?.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [importedRecipe, setImportedRecipe] = useState<ImportedRecipe | null>(null);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  // Reset form when dialog opens with new data
  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setTitle(meal?.title ?? "");
      setNotes(meal?.notes ?? "");
      setImportedRecipe(null);
      setImportError(null);
    }
    onOpenChange(nextOpen);
  };

  const handleTitleBlur = async () => {
    const trimmed = title.trim();
    if (!trimmed.startsWith("http")) return;

    setImporting(true);
    setImportError(null);

    try {
      const res = await fetch("/api/recipes/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
      });
      const data = await res.json();

      if (!res.ok) {
        setImportError(data.error ?? "Failed to import recipe");
        return;
      }

      setImportedRecipe(data as ImportedRecipe);
      setTitle(data.title);
      if (data.source_url && !notes.trim()) {
        setNotes(data.source_url);
      }
    } catch {
      setImportError("Failed to import recipe");
    } finally {
      setImporting(false);
    }
  };

  const handleSave = async () => {
    if (!title.trim()) return;
    setSaving(true);

    let recipeId: string | null = meal?.recipe_id ?? null;

    // If we imported a recipe, save it to the database
    if (importedRecipe) {
      const { data: recipe } = await supabase
        .from("recipes")
        .insert({
          family_id: familyId,
          title: importedRecipe.title,
          source_url: importedRecipe.source_url,
          servings: importedRecipe.servings,
          instructions: importedRecipe.instructions,
        })
        .select("id")
        .single();

      if (recipe) {
        recipeId = recipe.id;

        // Insert ingredients
        if (importedRecipe.ingredients.length > 0) {
          await supabase.from("recipe_ingredients").insert(
            importedRecipe.ingredients.map((ing, i) => ({
              recipe_id: recipe.id,
              name: ing.name,
              quantity: ing.quantity,
              unit: ing.unit,
              raw: ing.raw,
              sort_order: i,
            })),
          );
        }
      }
    }

    if (meal) {
      await supabase
        .from("planned_meals")
        .update({
          title: title.trim(),
          notes: notes.trim() || null,
          recipe_id: recipeId,
        })
        .eq("id", meal.id);
    } else {
      await supabase.from("planned_meals").insert({
        family_id: familyId,
        date,
        meal_slot_id: slotId,
        title: title.trim(),
        notes: notes.trim() || null,
        recipe_id: recipeId,
      });
    }

    setSaving(false);
    onOpenChange(false);
    onChanged();
  };

  const handleDelete = async () => {
    if (!meal) return;
    setSaving(true);
    await supabase.from("planned_meals").delete().eq("id", meal.id);
    setSaving(false);
    onOpenChange(false);
    onChanged();
  };

  const displayDate = new Date(date + "T00:00:00").toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {meal ? "Edit" : "Add"} {slotName} — {displayDate}
          </DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSave();
          }}
          className="space-y-4"
        >
          <div className="space-y-2">
            <Label htmlFor="title">Meal</Label>
            <div className="relative">
              <Input
                id="title"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setImportError(null);
                }}
                onBlur={handleTitleBlur}
                placeholder="e.g. Spaghetti Bolognese or paste a URL"
                autoFocus
                disabled={importing}
              />
              {importing && (
                <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
              )}
            </div>
            {importError && (
              <p className="text-sm text-destructive">{importError}</p>
            )}
            {importedRecipe && (
              <p className="text-sm text-muted-foreground">
                Imported {importedRecipe.ingredients.length} ingredient{importedRecipe.ingredients.length !== 1 ? "s" : ""} from recipe
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional notes..."
              rows={2}
            />
          </div>
          <div className="flex justify-between">
            {meal ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleDelete}
                disabled={saving}
              >
                Delete
              </Button>
            ) : (
              <div />
            )}
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving || importing || !title.trim()}>
                {saving ? "Saving..." : "Save"}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
