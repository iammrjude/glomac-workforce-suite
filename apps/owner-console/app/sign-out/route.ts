import { NextResponse, type NextRequest } from "next/server";
import { COOKIE } from "@/lib/session";

/** Sign out: clear the console cookie and go back to the sign-in page. */
export async function POST(req: NextRequest) {
  const res = NextResponse.redirect(new URL("/sign-in", req.url), 303);
  res.cookies.delete(COOKIE);
  return res;
}
