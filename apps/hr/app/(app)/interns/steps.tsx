import Link from "next/link";
import { Check } from "lucide-react";
import { cn } from "@/components/ui";

const STEPS = [["evaluation", "Mentor evaluation"], ["self", "Self-assessment"], ["forms", "School/ITF forms"], ["exit", "Exit checklist"], ["complete", "Certificate"]] as const;

/** The five finishing steps shown at the top of K2, K4, K6 and K7. */
export function FinishSteps({ id, on, done }: { id: string; on: string; done: Record<string, boolean> }) {
  return (
    <ol className="card grid grid-cols-2 gap-2 p-3! sm:grid-cols-5">
      {STEPS.map(([k, label], i) => {
        const href = k === "self" ? `/interns/${id}/evaluation#self` : `/interns/${id}/${k}`;
        return (
          <li key={k}>
            <Link href={href} className={cn("flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] font-semibold no-underline", on === k ? "bg-navy text-white" : done[k] ? "text-teal hover:bg-surface" : "text-muted hover:bg-surface")}>
              <span className={cn("grid size-6 flex-none place-items-center rounded-full text-[11px]", on === k ? "bg-white/15" : done[k] ? "bg-teal text-white" : "bg-[#eef0f3]")}>{done[k] ? <Check size={13} aria-hidden /> : i + 1}</span>{label}
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
