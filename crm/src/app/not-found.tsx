import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="headline-sm">This page doesn&apos;t exist</h1>
      <p className="body-md text-on-surface-variant">The link may be wrong, or the page was removed.</p>
      <Link href="/" className="label-lg text-primary">Go to the dashboard</Link>
    </main>
  );
}
