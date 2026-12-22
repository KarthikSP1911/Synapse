/** Re-mounts on every navigation, so each page eases in instead of snapping into place. A short fade only: no slide, so nothing shifts. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="animate-in fade-in duration-150">{children}</div>;
}
