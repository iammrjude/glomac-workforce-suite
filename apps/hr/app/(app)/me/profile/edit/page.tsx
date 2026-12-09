import type { Metadata } from "next";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { requireEmployee } from "@/lib/session";
import { MyProfile } from "../view";
import { updateMyDetails } from "../../actions";

export const instant = false;
export const metadata: Metadata = { title: "Edit my details" };

export default async function EditMyDetailsPage() {
  const ctx = await requireEmployee();
  const e = ctx.employee;
  return (
    <>
      <MyProfile ctx={ctx} e={e} />
      <Dialog title="Edit my details" sub="Pay and bank details are changed by HR." close="/me/profile" footer={<><LinkBtn href="/me/profile">Cancel</LinkBtn><Submit form="mine">Save</Submit></>}>
        <form id="mine" action={updateMyDetails} className="flex flex-col gap-4">
          <div className="field"><label htmlFor="phone">Phone</label><input id="phone" name="phone" type="tel" className="inp" defaultValue={e.phone ?? ""} /></div>
          <div className="field"><label htmlFor="address">Home address</label><input id="address" name="address" className="inp" defaultValue={e.address ?? ""} /></div>
          <div className="field"><label htmlFor="emergencyContact">Next of kin</label><input id="emergencyContact" name="emergencyContact" className="inp" defaultValue={e.emergencyContact ?? ""} placeholder="Name, relationship and phone" /></div>
        </form>
      </Dialog>
    </>
  );
}
