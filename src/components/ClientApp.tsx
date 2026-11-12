"use client";

import dynamic from "next/dynamic";

// The app keeps all data in localStorage, so it renders only in the browser.
const App = dynamic(() => import("./App"), {
  ssr: false,
  loading: () => <div className="min-h-screen bg-bg" />,
});

export default function ClientApp() {
  return <App />;
}
