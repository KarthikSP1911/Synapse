import { FreshOnReturn } from "@/components/layout/fresh-on-return";

/** Each screen under /practice/[id] starts fresh when it is opened again (see `FreshOnReturn`). */
export default function Template({ children }: { children: React.ReactNode }) {
  return <FreshOnReturn depth={3}>{children}</FreshOnReturn>;
}
