import { NextResponse } from "next/server";

// The service worker normally catches shares before they get here. Without it (first visit, old browser),
// send the person to the share page so they can pick the screenshot by hand.
export async function POST(req: Request) {
  return NextResponse.redirect(new URL("/share?fallback=1", req.url), 303);
}
