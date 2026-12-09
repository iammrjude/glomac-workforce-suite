import { Tabs } from "@/components/ui";

/** Section tabs shared by the interns pages (I1, J1, J7, K1, K9). */
export function InternTabs({ on }: { on: "cohorts" | "applications" | "rotations" | "evaluations" | "analytics" }) {
  return (
    <Tabs label="Interns" items={[
      { label: "Cohorts", href: "/interns", on: on === "cohorts" },
      { label: "Applications", href: "/interns/applications", on: on === "applications" },
      { label: "Rotations", href: "/interns/rotations", on: on === "rotations" },
      { label: "Evaluations and exit", href: "/interns/evaluations", on: on === "evaluations" },
      { label: "Analytics", href: "/interns/analytics", on: on === "analytics" },
    ]} />
  );
}

export const PROGRAMME_STEPS = ["Apply", "Accepted", "School confirmed", "Rotations and logbooks", "Final evaluation", "School/ITF forms", "Exit", "Certificate"];
