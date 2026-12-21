import { NextResponse } from "next/server";
import { safeNextPath, startGuest } from "@/features/auth/server/auth";

/**
 * "Try without an account": a plain form post from the login and sign-up pages. It sets the guest cookie and answers
 * with a 303 to the home page (or the page the visitor was sent from), so the browser does a full page load with the
 * new cookie. Being an ordinary form post, it works before the page's scripts have loaded and never depends on the
 * client router's copy of the home page. Setting a guest cookie grants nothing, so there is nothing to forge here.
 */
export async function POST(request: Request) {
  await startGuest();
  const form = await request.formData().catch(() => null);
  return NextResponse.redirect(new URL(safeNextPath(form?.get("next")), request.url), 303);
}
