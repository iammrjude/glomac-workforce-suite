import { redirect } from "next/navigation";

export const instant = false;

export default function SetupIndex() {
  redirect("/setup/1");
}
