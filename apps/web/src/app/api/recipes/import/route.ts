import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const requestSchema = z.object({
  url: z.string().url(),
});

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid URL" },
      { status: 400 },
    );
  }

  const { url } = parsed.data;

  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; FamilyMealBot/1.0)",
      },
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `Failed to fetch URL (${res.status})` },
        { status: 502 },
      );
    }

    const html = await res.text();
    const recipe = extractRecipe(html);

    if (!recipe) {
      return NextResponse.json(
        { error: "No recipe found on this page" },
        { status: 422 },
      );
    }

    return NextResponse.json({
      title: recipe.name,
      servings: recipe.servings,
      instructions: recipe.instructions,
      ingredients: recipe.ingredients,
      source_url: url,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch recipe" },
      { status: 502 },
    );
  }
}

interface ParsedIngredient {
  raw: string;
  name: string;
  quantity: number | null;
  unit: string | null;
}

interface ParsedRecipe {
  name: string;
  servings: number | null;
  instructions: string | null;
  ingredients: ParsedIngredient[];
}

function extractRecipe(html: string): ParsedRecipe | null {
  // Find all JSON-LD blocks
  const regex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;

  while ((match = regex.exec(html)) !== null) {
    try {
      const data = JSON.parse(match[1]);
      const recipe = findRecipeInLD(data);
      if (recipe) return recipe;
    } catch {
      // skip malformed JSON-LD
    }
  }

  return null;
}

function findRecipeInLD(data: unknown): ParsedRecipe | null {
  if (Array.isArray(data)) {
    for (const item of data) {
      const result = findRecipeInLD(item);
      if (result) return result;
    }
    return null;
  }

  if (typeof data !== "object" || data === null) return null;

  const obj = data as Record<string, unknown>;

  // Check @graph
  if (Array.isArray(obj["@graph"])) {
    return findRecipeInLD(obj["@graph"]);
  }

  if (obj["@type"] === "Recipe" || (Array.isArray(obj["@type"]) && obj["@type"].includes("Recipe"))) {
    return parseRecipeLD(obj);
  }

  return null;
}

function parseRecipeLD(obj: Record<string, unknown>): ParsedRecipe {
  const name = String(obj.name ?? "Untitled Recipe");

  // Parse servings from recipeYield
  let servings: number | null = null;
  const yieldVal = obj.recipeYield;
  if (typeof yieldVal === "string") {
    const num = parseInt(yieldVal, 10);
    if (!isNaN(num)) servings = num;
  } else if (typeof yieldVal === "number") {
    servings = yieldVal;
  } else if (Array.isArray(yieldVal) && yieldVal.length > 0) {
    const num = parseInt(String(yieldVal[0]), 10);
    if (!isNaN(num)) servings = num;
  }

  // Parse instructions
  let instructions: string | null = null;
  const rawInstructions = obj.recipeInstructions;
  if (typeof rawInstructions === "string") {
    instructions = rawInstructions;
  } else if (Array.isArray(rawInstructions)) {
    instructions = rawInstructions
      .map((step: unknown) => {
        if (typeof step === "string") return step;
        if (typeof step === "object" && step !== null && "text" in step) {
          return String((step as Record<string, unknown>).text);
        }
        return null;
      })
      .filter(Boolean)
      .join("\n");
  }

  // Parse ingredients
  const rawIngredients = Array.isArray(obj.recipeIngredient)
    ? (obj.recipeIngredient as string[])
    : [];
  const ingredients = rawIngredients.map(parseIngredientString);

  return { name, servings, instructions, ingredients };
}

const UNITS = [
  "cups?", "tablespoons?", "tbsp", "teaspoons?", "tsp",
  "ounces?", "oz", "pounds?", "lbs?", "lb",
  "grams?", "g", "kilograms?", "kg",
  "liters?", "l", "milliliters?", "ml",
  "pinch(?:es)?", "cloves?", "cans?", "bunche?s?",
  "slices?", "pieces?", "stalks?", "sprigs?",
  "inches?", "in",
];

const UNIT_PATTERN = new RegExp(`^(${UNITS.join("|")})\\b\\.?`, "i");

function parseIngredientString(raw: string): ParsedIngredient {
  let s = raw.trim();
  const result: ParsedIngredient = { raw, name: raw, quantity: null, unit: null };

  // Match leading quantity: integers, decimals, fractions, unicode fractions
  const qtyMatch = s.match(
    /^([\d]+(?:[./\u2044][\d]+)?(?:\s*[\d]*[⅛⅙⅕¼⅓⅜⅖½⅗⅝⅔¾⅘⅚⅞])?|[⅛⅙⅕¼⅓⅜⅖½⅗⅝⅔¾⅘⅚⅞])\s*/,
  );

  if (qtyMatch) {
    result.quantity = parseFraction(qtyMatch[1].trim());
    s = s.slice(qtyMatch[0].length);
  }

  // Match unit
  const unitMatch = s.match(UNIT_PATTERN);
  if (unitMatch) {
    result.unit = unitMatch[1].toLowerCase().replace(/\.$/, "");
    s = s.slice(unitMatch[0].length).trim();
  }

  // Remove leading "of "
  s = s.replace(/^of\s+/i, "");

  // Strip trailing parenthetical/comma notes
  result.name = s.replace(/\s*[,(].*$/, "").trim() || s.trim() || raw;

  return result;
}

const UNICODE_FRACTIONS: Record<string, number> = {
  "⅛": 1/8, "⅙": 1/6, "⅕": 1/5, "¼": 1/4, "⅓": 1/3,
  "⅜": 3/8, "⅖": 2/5, "½": 1/2, "⅗": 3/5, "⅝": 5/8,
  "⅔": 2/3, "¾": 3/4, "⅘": 4/5, "⅚": 5/6, "⅞": 7/8,
};

function parseFraction(s: string): number | null {
  // Check for unicode fraction at the end
  for (const [char, val] of Object.entries(UNICODE_FRACTIONS)) {
    if (s.endsWith(char)) {
      const prefix = s.slice(0, -1).trim();
      return prefix ? parseInt(prefix, 10) + val : val;
    }
  }

  // Handle "1/2" style fractions
  if (s.includes("/") || s.includes("\u2044")) {
    const parts = s.split(/[/\u2044]/);
    if (parts.length === 2) {
      const num = parseFloat(parts[0]);
      const den = parseFloat(parts[1]);
      if (!isNaN(num) && !isNaN(den) && den !== 0) return num / den;
    }
  }

  const n = parseFloat(s);
  return isNaN(n) ? null : n;
}
