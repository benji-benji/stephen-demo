# Plan: URL-to-Context Pipeline + Structured Report

## Context
The app has a working LiveKit voice agent that asks Socratic comprehension questions, but currently receives no context material. We need to let users provide a website URL (or paste text), summarize it via an LLM, pass it as room metadata to the agent, and have the agent return a structured assessment report via a tool call at session end.

## Data Flow
```
User enters URL/text → /api/summarize → summary stored in React state
    → passed in POST to /api/connection-details → set as room metadata
    → agent reads ctx.room.metadata → uses as context for questioning
    → agent calls report tool at session end → report sent back to frontend
```

## Steps

### 1. Install dependencies
- `openai` - OpenAI Node SDK (for Responses API with web search)

### 2. Create `/api/summarize` route (new file)
**File:** `frontend/app/api/summarize/route.ts`
- POST endpoint accepting `{ url?: string, text?: string }`
- **If URL:** Use the OpenAI **Responses API** with the `web_search_preview` tool. The model's built-in `open_page` action reads the URL directly — no HTML fetching or parsing needed on our side. Prompt the model to read the URL and produce a structured summary.
- **If text (paste fallback):** Call OpenAI directly with the pasted text to produce the same structured summary (no web search needed).
- Target output schema:
  ```
  { title, mainClaims: [{ claim, evidence }], summary }
  ```
- Parse the model's response into this schema and return as JSON
- Env var needed: `OPENAI_API_KEY`

**Why Responses API:** Single API call handles both URL fetching and summarization. No `html-to-text` dependency, no HTML parsing edge cases, no CORS issues. OpenAI handles the page reading internally via `open_page` action.

### 3. Modify `connection-details` route to accept & set room metadata
**File:** `frontend/app/api/connection-details/route.ts`
- Read `context` from the POST body
- Set `metadata: JSON.stringify({ context, mode: "socratic" })` on `RoomConfiguration`
- This connects to the agent which already reads `ctx.room.metadata`

### 4. Modify `app.tsx` - context state + custom token source
**File:** `frontend/components/app/app.tsx`
- Add `useState<string | null>` for the summarized context
- Switch from `TokenSource.endpoint(...)` to `TokenSource.custom(...)` that includes context in the POST body
- Pass `onContextReady` callback down through ViewController to WelcomeView

### 5. Modify `welcome-view.tsx` - add URL input + paste textarea
**File:** `frontend/components/app/welcome-view.tsx`
- Add a URL text input with a "Load" button
- Add a textarea for pasting content directly (toggle between modes)
- Show loading state during summarization
- Show summary preview (title + brief summary) when ready
- "Start call" button only enabled once context is loaded
- New prop: `onContextReady: (context: string) => void`

### 6. Thread props through `view-controller.tsx`
**File:** `frontend/components/app/view-controller.tsx`
- Pass `onContextReady` from App through to WelcomeView

### 7. Add report tool call to the agent
**File:** `agent/agent.py`
- Add a callable function/tool to the `AgentSession` that the agent can invoke to submit a structured report
- Schema: `{ overallRating: str, topicScores: [{ topic, score, feedback }], strengths: [str], areasForImprovement: [str] }`
- The tool sends the report as a LiveKit data message to the room
- Update the agent prompt to instruct it to call this tool after Phase 4

### 8. Display report on frontend
**File:** `frontend/components/app/session-view.tsx` (or new component)
- Listen for data messages containing the report JSON
- When received, display a formatted report card with scores and feedback

## Key Files
| File | Action |
|------|--------|
| `frontend/app/api/summarize/route.ts` | **Create** - Responses API with `web_search_preview` |
| `frontend/app/api/connection-details/route.ts` | Modify (add room metadata) |
| `frontend/components/app/app.tsx` | Modify (context state, custom token source) |
| `frontend/components/app/welcome-view.tsx` | Modify (URL input, paste textarea) |
| `frontend/components/app/view-controller.tsx` | Modify (prop threading) |
| `agent/agent.py` | Modify (add report tool, update prompt) |
| `frontend/components/app/session-view.tsx` | Modify (report display) |

## Notes
- **Responses API** (`web_search_preview` tool) handles URL reading via its built-in `open_page` action — no need for `html-to-text`, `jsdom`, or manual HTML fetching
- **Room metadata size limit** (~7.5KB in JWT): The summary schema is designed to be concise. If needed, truncate.
- **Fallback**: Paste-text option covers cases where a URL can't be read

## Verification
1. Start the agent: `cd agent && python agent.py dev`
2. Start the frontend: `cd frontend && npm run dev`
3. Enter a URL → verify summary appears in preview
4. Paste text → verify summary appears
5. Start call → verify agent references the content in questions
6. Complete session → verify structured report appears
