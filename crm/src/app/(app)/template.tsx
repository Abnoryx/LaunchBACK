/** Re-mounts on every screen change, so each screen settles in with a short rise (globals.css .page-enter). */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter h-full">{children}</div>;
}
