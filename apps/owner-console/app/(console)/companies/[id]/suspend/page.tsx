import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Company } from "@workforce/db";
import { ConfirmBox } from "@/components/dialog";
import { Submit } from "@/components/client";
import { idOrNull } from "@/lib/data";
import { requireArea } from "@/lib/session";
import { CompanyDetail } from "../view";
import { setSuspended } from "../../actions";

export const instant = false;
export const metadata: Metadata = { title: "Suspend company" };

export default async function SuspendPage({ params }: PageProps<"/companies/[id]/suspend">) {
  const ctx = await requireArea("companiesEdit");
  if (ctx.role !== "owner") redirect("/no-access");
  const { id } = await params;
  const c = await Company.findOne({ _id: idOrNull(id), isGlomac: { $ne: true } }).select("name status").lean();
  if (!c) notFound();
  const on = c.status !== "suspended";
  return (
    <>
      <CompanyDetail ctx={ctx} id={id} />
      <ConfirmBox close={`/companies/${id}`} title={on ? `Suspend ${c.name}?` : `Reactivate ${c.name}?`}
        text={on ? "Their people can still sign in, see payslips and clock in, but nobody can change anything until you reactivate it. No data is deleted." : "Everyone can use the workspace normally again."}>
        <form action={setSuspended} className="contents">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="suspend" value={on ? "1" : "0"} />
          {on ? <label className="sr-only" htmlFor="reason">Reason</label> : null}
          {on ? <input id="reason" name="reason" placeholder="Reason (optional)" className="inp basis-full" /> : null}
          <Submit variant={on ? "danger" : "p"}>{on ? "Suspend" : "Reactivate"}</Submit>
        </form>
      </ConfirmBox>
    </>
  );
}
