import CategoryTabs from "@/components/category-tabs";
import Videogrid from "@/components/Videogrid";
import { Suspense } from "react";

export default function Home() {
  return (
    <main className="flex-1 min-w-0 w-full p-3 sm:p-4 pb-24 md:pb-4">
      <CategoryTabs />
      <Suspense
        fallback={
          <div className="p-4 text-sm sm:text-base">Loading videos...</div>
        }
      >
        <Videogrid />
      </Suspense>
    </main>
  );
}
