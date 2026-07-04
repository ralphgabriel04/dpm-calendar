import { redirect } from "next/navigation";

/**
 * `/rules` is kept as a compatibility alias. The unified user surface is
 * `/automations` (Règles + Builder If/Then), backed solely by the `rule.*`
 * router. See MIGRATION_DESIGN_MATRIX §14/#15.
 */
export default function RulesPage() {
  redirect("/automations");
}
