# Running the skills on any agent

Skills are written with Claude Code tool names. Other agents: use your equivalent from this map. The steps, order, gates and quality bars stay exactly the same.

## Tool map
| Skill says | Do this on your agent |
|---|---|
| `SendUserFile` | Give the user the file (attach / open / link) so they can view it on a phone. Never just print a repo path. |
| `AskUserQuestion` | Ask the user in chat, with short numbered options. |
| Agent tool / subagent / `Task` (`model: opus`) | Use your strongest model for the creative judgement step (sub-agent if you have one, else do it yourself in a separate focused pass). |
| `/roast` 5 parallel agents | Run the 5 personas as sub-agents, or one after another, then the Judge. |
| `mcp__vidIQ__*` | vidIQ MCP server (connect it in your agent). |
| Google Drive tools (`update_file`, …) | Google Drive MCP or API. |
| Memory notes | Not available: every rule is already in `workflows/video/REQUIREMENTS.md`. |

## Services and keys
| Service | Used by | Host | Auth |
|---|---|---|---|
| Metricool | `metricool`, `gen`, `content-plan` | Metricool MCP connector | Metricool account (free plan) |
| ElevenLabs | `gen` (VO, word timings) | `api.elevenlabs.io` | `xi-api-key` |
| vidIQ | `content-plan`, `gen`, `metricool` | vidIQ MCP | vidIQ account |
| Higgsfield | `gen` (asset fallback) | Higgsfield MCP | Higgsfield account |
| Google Drive | `rescene` | Drive MCP / public download links | Google account |
| Kaggle | template backup (`kgl`) | `www.kaggle.com` | Kaggle API token |

In Claude Code's cloud these are pre-connected. Elsewhere, connect the same services, or the steps that need them stop and say so (never fake a result).

## Local setup
- Node: `cd workflows/video && npm install`
- Python 3 for the extractor / builder scripts.
- Templates (not in git): restore from Kaggle backup per `workflows/video/HANDOFF.md`.
