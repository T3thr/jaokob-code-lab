import { type NextRequest, NextResponse } from "next/server";
import {
  issueLearner,
  LEARNER_COOKIE,
  learnerCookieOptions,
  verifyLearner,
} from "@/lib/learner-session";
import { SECURITY_HEADERS } from "@/lib/security-headers";

/** Next.js 16 request guard: a signed learner cookie on every request, plus baseline security headers. */
export function proxy(request: NextRequest) {
  let response: NextResponse;
  if (verifyLearner(request.cookies.get(LEARNER_COOKIE)?.value)) {
    response = NextResponse.next();
  } else {
    const { cookieValue } = issueLearner();
    // Forward it on this request too, so the first request's own handler already has a learner.
    request.cookies.set(LEARNER_COOKIE, cookieValue);
    response = NextResponse.next({ request: { headers: request.headers } });
    response.cookies.set(LEARNER_COOKIE, cookieValue, learnerCookieOptions());
  }
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) response.headers.set(name, value);
  return response;
}

export const config = {
  // /api/ai/* stays out: a proxy-matched request has its body cloned and buffered (up to 10 MiB by
  // default) before the route's 64 KiB streaming cap could cancel it. Those routes 401 without the
  // cookie every page load issues here, and next.config.ts gives them the security headers.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/ai/).*)"],
};
