import './globals.css'
export const metadata = { title: 'LaunchBack', description: 'Plan, build and post LaunchBack reels' }
export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>
}
