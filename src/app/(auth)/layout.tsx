import { Logo } from "@/components/app-nav";
import { RecipeArt } from "@/components/recipe-art";
import { COOKBOOK } from "@/lib/domain/cookbook";

const SHOWN = ["sinigang-na-hipon", "tomato-egg-stir-fry", "chickpea-coconut-curry", "garlic-butter-salmon"];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto grid min-h-dvh max-w-6xl items-center gap-12 px-5 py-8 lg:grid-cols-2 lg:px-10">
      <section className="hidden lg:block">
        <Logo />
        <h2 className="mt-10 text-5xl">Know what you have. Discover what you can cook.</h2>
        <p className="mt-4 max-w-md text-lg text-soft">Let PantryChef guide you every step of the way.</p>
        <div className="mt-10 grid max-w-md grid-cols-2 gap-4">
          {SHOWN.map((slug) => <RecipeArt key={slug} recipe={COOKBOOK.find((c) => c.slug === slug)!.data} className="aspect-3/2 w-full rounded-2xl" />)}
        </div>
      </section>
      <main className="mx-auto w-full max-w-md">
        <div className="mb-8 lg:hidden"><Logo /></div>
        <div className="card p-6 sm:p-9">{children}</div>
      </main>
    </div>
  );
}
