import type { Metadata } from "next";
import "./globals.css";
import { NavHeader } from "@/components/nav-header";

export const metadata: Metadata = {
  title: "Family Meal Planner",
  description: "Plan your family meals for the week",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        <NavHeader />
        {children}
      </body>
    </html>
  );
}
