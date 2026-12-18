// Wakes the job runner (Claude Code scheduled task "Rescene queue runner") right after the app adds work for it.
// API trigger: POST /v1/claude_code/routines/{id}/fire. Env on Vercel: RUNNER_FIRE_TOKEN (made in claude.ai/code/routines,
// the task's API trigger), RUNNER_ROUTINE_ID (default below). No token = no-op: the job waits in the queue.
const ROUTINE = process.env.RUNNER_ROUTINE_ID || 'trig_01UACX8yV9NLKZFNY7891BQS'

/** 'fired' | 'off' (no token) | 'error: …'. Never throws: the job is already committed, a missed fire only delays it. */
export async function fireRunner(text: string): Promise<string> {
  const tok = process.env.RUNNER_FIRE_TOKEN
  if (!tok) return 'off'
  try {
    const r = await fetch(`https://api.anthropic.com/v1/claude_code/routines/${ROUTINE}/fire`, {
      method: 'POST', cache: 'no-store',
      headers: { Authorization: `Bearer ${tok}`, 'anthropic-version': '2023-06-01', 'anthropic-beta': 'experimental-cc-routine-2026-04-01', 'content-type': 'application/json' },
      body: JSON.stringify({ text: text.slice(0, 2000) }),
    })
    return r.ok ? 'fired' : `error: ${r.status}`
  } catch (e) { return `error: ${e instanceof Error ? e.message : String(e)}` }
}
