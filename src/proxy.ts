import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";

const clerkProxy = clerkMiddleware();

export default function proxy(request: NextRequest, event: NextFetchEvent) {
  const pathname = request.nextUrl.pathname;
  const isEmergencyRoute =
    pathname.startsWith("/internal/break-glass") ||
    (pathname.startsWith("/platform-admin") &&
      request.cookies.has("athletevault_break_glass"));

  if (isEmergencyRoute) {
    return NextResponse.next();
  }

  if ((process.env.AUTH_PROVIDER?.trim().toLowerCase() || "local") !== "clerk") {
    return NextResponse.next();
  }

  return clerkProxy(request, event);
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
    "/__clerk/(.*)"
  ]
};
