"use client";

import "./globals.css";
import "./portfolio.css";
import SomethingWrong from "@/components/portfolio/SomethingWrong";

/** When the frame around every page fails too: this page brings its own. */
export default function GlobalError() {
  return (
    <html lang="en">
      <body className="bg-gray-950 text-white">
        <title>Something went wrong</title>
        <SomethingWrong onRetry={() => window.location.reload()} />
      </body>
    </html>
  );
}
