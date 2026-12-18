# Stephen

A voice tutor that checks you've understood something. Give it a web page or paste in some text. It summarises the main claims and their evidence, then talks you through them in a Socratic session: it asks questions rather than lecturing. At the end it sends back a short written report on how you did.

Built in February 2026 as a group project on the Founders and Coders Machine Learning Engineer apprenticeship by Laurie Sgroi, Joe Baker, Emily Bertwistle, Alex Mayku and Ben Bethell. Published here with the group's permission. The commit history shows who wrote what.

## How it works

- `frontend/` (Next.js, from LiveKit's agent starter template): takes the link or text, summarises it with OpenAI, and starts a LiveKit voice session with the summary attached.
- `agent/` (Python, LiveKit Agents, OpenAI Realtime): reads the summary, runs the questioning, and calls a `submit_report` tool at the end to send the report back to the page.
- `PLAN.md`: the plan for the link-to-summary pipeline and the report.

## Run it

Copy `agent/.env.example` and `frontend/.env.example` to `.env.local` in each folder and add your own LiveKit and OpenAI keys. Then:

```bash
cd agent && uv sync && uv run agent.py dev
cd frontend && pnpm install && pnpm dev
```
