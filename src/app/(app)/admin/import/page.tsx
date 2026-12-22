import { ImportForm } from "@/components/admin/import-form";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Admin: import" };
export default function Page() {
  return <><PageHeader title="Import recipes" /><ImportForm /></>;
}
