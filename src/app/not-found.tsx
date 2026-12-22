import Link from "next/link";
import { buttonClass } from "@/components/button-class";

export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center p-6 text-center">
      <div><h1 className="text-3xl">Nothing on this shelf</h1><p className="mt-2 text-soft">That page doesn&apos;t exist, or it isn&apos;t yours to see.</p><Link href="/" className={buttonClass("primary", "md", "mt-6")}>Back to the kitchen</Link></div>
    </div>
  );
}
