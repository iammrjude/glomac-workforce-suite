// apps/hr/app/(app)/people/form-fields.tsx
import { STAFF_TYPES, type CompanyDoc } from "@workforce/db";
import { staffLabel } from "@/lib/data";

type V = Record<string, string | undefined>;
const BANKS = ["Access Bank", "Fidelity Bank", "First Bank", "FCMB", "GTBank", "Kuda", "Moniepoint", "Opay", "Polaris Bank", "Stanbic IBTC", "Sterling Bank", "UBA", "Union Bank", "Wema Bank", "Zenith Bank"];
const PFAS = ["ARM Pension", "Access Pensions", "Crusader Sterling", "FCMB Pensions", "Leadway Pensions", "NLPC Pension", "Premium Pension", "Stanbic IBTC Pension", "Tangerine APT", "Trustfund Pensions"];

/** The person fields shared by M1 (add) and M2 (edit). */
export function PersonFields({ company, managers, v, edit }: { company: CompanyDoc; managers: Array<{ id: string; name: string }>; v: V; edit?: boolean }) {
  const depts = company.departments?.length ? company.departments : ["Operations", "Finance", "Sales", "Technology", "Human Resources"];
  const locs = company.locations?.length ? company.locations : ["Lagos HQ"];
  const d = (k: string) => v[k] ?? "";
  return (
    <>
      <div className="sec-title">Personal</div>
      {edit ? (
        <div className="field"><label htmlFor="name">Full name</label><input id="name" name="name" required className="inp" defaultValue={d("name")} /></div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="field"><label htmlFor="firstName">First name</label><input id="firstName" name="firstName" required className="inp" defaultValue={d("firstName")} autoComplete="off" /></div>
          <div className="field"><label htmlFor="lastName">Last name</label><input id="lastName" name="lastName" required className="inp" defaultValue={d("lastName")} autoComplete="off" /></div>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="field"><label htmlFor="email">Work email</label><input id="email" name="email" type="email" className="inp" defaultValue={d("email")} autoComplete="off" /></div>
        <div className="field"><label htmlFor="phone">Phone</label><input id="phone" name="phone" type="tel" className="inp" defaultValue={d("phone")} placeholder="+234" /><span className="hint">For contact. Sign-in with a phone number is planned for later.</span></div>
      </div>
      {edit ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="field"><label htmlFor="address">Home address</label><input id="address" name="address" className="inp" defaultValue={d("address")} /></div>
          <div className="field"><label htmlFor="emergencyContact">Next of kin</label><input id="emergencyContact" name="emergencyContact" className="inp" defaultValue={d("emergencyContact")} /></div>
        </div>
      ) : null}
      <div className="sec-title mt-2">Job</div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="field"><label htmlFor="staffType">Staff type</label><select id="staffType" name="staffType" className="inp" defaultValue={d("staffType") || "full_time"}>{STAFF_TYPES.map((t) => <option key={t} value={t}>{staffLabel(t)}</option>)}</select></div>
        <div className="field"><label htmlFor="department">Department</label><select id="department" name="department" className="inp" defaultValue={d("department") || depts[0]}>{[...new Set([...depts, d("department")].filter(Boolean))].map((x) => <option key={x}>{x}</option>)}</select></div>
        <div className="field"><label htmlFor="jobTitle">Job title</label><input id="jobTitle" name="jobTitle" required className="inp" defaultValue={d("jobTitle")} /></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="field"><label htmlFor="managerId">Line manager</label><select id="managerId" name="managerId" className="inp" defaultValue={d("managerId")}><option value="">No manager</option>{managers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></div>
        <div className="field"><label htmlFor="location">Location</label><select id="location" name="location" className="inp" defaultValue={d("location") || locs[0]}>{[...new Set([...locs, d("location")].filter(Boolean))].map((x) => <option key={x}>{x}</option>)}</select></div>
        {edit ? <label className="flex items-start gap-2.5 text-[14px] sm:col-span-3"><input type="checkbox" name="clockAnywhere" defaultChecked={d("clockAnywhere") === "1"} className="mt-0.5 size-4 accent-teal" /><span>Can clock in from anywhere<span className="block text-[12.5px] text-muted">For field staff, drivers or remote workers: their phone clock-in skips the location check.</span></span></label> : null}
        <div className="field"><label htmlFor="startDate">Start date</label><input id="startDate" name="startDate" type="date" className="inp" defaultValue={d("startDate")} /></div>
      </div>
      {edit ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="field"><label htmlFor="endDate">End date</label><input id="endDate" name="endDate" type="date" className="inp" defaultValue={d("endDate")} /><span className="hint">For contracts and interns</span></div>
          <div className="field"><label htmlFor="status">Status</label><select id="status" name="status" className="inp" defaultValue={d("status")}><option value="active">Active</option><option value="probation">Probation</option><option value="on_leave">On leave</option><option value="exited">Left the company</option></select></div>
          <div className="field"><label htmlFor="dateOfBirth">Date of birth</label><input id="dateOfBirth" name="dateOfBirth" type="date" className="inp" defaultValue={d("dateOfBirth")} /></div>
        </div>
      ) : null}
      <div className="sec-title mt-2">Pay</div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="field"><label htmlFor="monthlyGross">Monthly gross (₦)</label><input id="monthlyGross" name="monthlyGross" inputMode="numeric" className="inp" defaultValue={d("monthlyGross")} placeholder="350,000" /></div>
        <div className="field"><label htmlFor="bankName">Bank</label><select id="bankName" name="bankName" className="inp" defaultValue={d("bankName")}><option value="">Choose bank</option>{BANKS.map((b) => <option key={b}>{b}</option>)}</select></div>
        <div className="field"><label htmlFor="accountNumber">Account number</label><input id="accountNumber" name="accountNumber" inputMode="numeric" maxLength={10} className="inp" placeholder={d("accountLast4") ? `Ends ${d("accountLast4")}` : "10 digits"} autoComplete="off" /><span className="hint">Only the last 4 digits are kept</span></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="field"><label htmlFor="pfa">Pension fund (PFA)</label><select id="pfa" name="pfa" className="inp" defaultValue={d("pfa")}><option value="">Choose PFA</option>{PFAS.map((b) => <option key={b}>{b}</option>)}</select></div>
        <div className="field"><label htmlFor="school">School (interns)</label><input id="school" name="school" className="inp" defaultValue={d("school")} /></div>
        <div className="field"><label htmlFor="course">Course (interns)</label><input id="course" name="course" className="inp" defaultValue={d("course")} /></div>
      </div>
    </>
  );
}
