"use client";

import { createContext, useContext, type ReactNode } from "react";

const HiddenPages = createContext<string[]>([]);

/** Tells the header and footer which pages this version of the site leaves out. */
export function HiddenPagesProvider({
  pages,
  children,
}: {
  pages: string[];
  children: ReactNode;
}) {
  return <HiddenPages.Provider value={pages}>{children}</HiddenPages.Provider>;
}

/** The links whose page is part of this version. */
export function useVisibleLinks<T extends { href: string }>(
  links: readonly T[],
): T[] {
  const hidden = useContext(HiddenPages);
  return links.filter((l) => !hidden.includes(l.href));
}
