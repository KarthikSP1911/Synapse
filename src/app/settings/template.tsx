import { FreshOnReturn } from "@/components/layout/fresh-on-return";

/** Each screen under /settings starts fresh when it is opened again (see `FreshOnReturn`). */
export default function Template({ children }: { children: React.ReactNode }) {
  return <FreshOnReturn depth={2}>{children}</FreshOnReturn>;
}
