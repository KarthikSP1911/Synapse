import { Suspense } from "react";
import { requireViewer } from "@/features/auth/server/auth";

async function Check() {
  await requireViewer();
  return null;
}

/**
 * Sends anyone who is neither signed in nor a guest to the login page, without holding back the page around it.
 *
 * For pages whose content is the same for everyone (the data is read in the browser): the page is prerendered and
 * shown at once, and this check streams in beside it. The proxy has already turned away requests with no cookie at
 * all, so this only catches a cookie that is forged or expired, and what such a visitor sees first is the empty,
 * public outline of the page.
 */
export function ViewerGuard() {
  return (
    <Suspense>
      <Check />
    </Suspense>
  );
}
