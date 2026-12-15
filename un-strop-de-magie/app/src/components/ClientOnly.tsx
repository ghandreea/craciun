"use client";

import dynamic from "next/dynamic";

// The app talks to Supabase from the browser with the signed-in user's token;
// nothing user-specific is rendered on the server.
const AppRoot = dynamic(() => import("./AppRoot").then((m) => m.AppRoot), { ssr: false });

export function ClientOnly() {
  return <AppRoot />;
}
