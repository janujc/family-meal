"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "Planner" },
  { href: "/shopping-list", label: "Shopping List" },
];

export function NavHeader() {
  const pathname = usePathname();

  return (
    <header className="border-b px-4 md:px-8 py-3 flex items-center gap-6">
      <span className="text-lg font-bold mr-4">Family Meal Planner</span>
      <nav className="flex gap-4">
        {links.map(({ href, label }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`text-sm font-medium transition-colors ${
                active
                  ? "text-primary underline underline-offset-4"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
