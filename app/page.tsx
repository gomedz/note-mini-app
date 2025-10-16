// app/page.tsx
"use client";

import React from "react";
import NotesApp from "../components/NotesApp";

export default function Page() {
  return (
    <main className="flex flex-col items-center justify-center min-h-screen gap-4 p-8">
      <h1 className="text-2xl font-bold">Private Notes</h1>
      <NotesApp />
    </main>
  );
}
