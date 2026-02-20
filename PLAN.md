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

- `@ai-sdk/openai` - for the Vercel AI SDK OpenAI provider
- `html-to-text` + `@types/html-to-text` - for clean HTML-to-text extraction

### 2. Create `/api/summarize` route (new file)

**File:** `frontend/app/api/summarize/route.ts`

- POST endpoint accepting `{ url?: string, text?: string }`
- If URL: fetch the page HTML, convert to text with `html-to-text`
- If text: use directly
- Call OpenAI via Vercel AI SDK `generateObject` with a Zod schema:
  ```typescript
  z.object({
    title: z.string().describe("Title of the content"),
    mainClaims: z
      .array(
        z.object({
          claim: z.string().describe("A key claim or concept"),
          evidence: z.string().describe("Supporting evidence from the text"),
        }),
      )
      .describe("The 3-7 most important claims or concepts"),
    summary: z.string().describe("A 2-3 paragraph summary"),
  });
  ```
- Return the structured summary as JSON
- Env var needed: `OPENAI_API_KEY`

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
- Add a textarea for pasting content directly (toggle between URL and paste modes)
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
- Report schema:
  ```python
  {
    "overallRating": "string (e.g. 'strong', 'developing', 'needs work')",
    "topicScores": [
      { "topic": "string", "score": "1-5", "feedback": "string" }
    ],
    "strengths": ["string"],
    "areasForImprovement": ["string"]
  }
  ```
- The tool sends the report as a LiveKit data message to the room
- Update the agent prompt to instruct it to call this tool after Phase 4

### 8. Display report on frontend

**File:** `frontend/components/app/session-view.tsx` (or new component)

- Listen for data messages containing the report JSON
- When received, display a formatted report card with scores and feedback

## Key Files

| File                                           | Action                                      |
| ---------------------------------------------- | ------------------------------------------- |
| `frontend/app/api/summarize/route.ts`          | **Create**                                  |
| `frontend/app/api/connection-details/route.ts` | Modify (add metadata)                       |
| `frontend/components/app/app.tsx`              | Modify (context state, custom token source) |
| `frontend/components/app/welcome-view.tsx`     | Modify (URL input, paste textarea)          |
| `frontend/components/app/view-controller.tsx`  | Modify (prop threading)                     |
| `agent/agent.py`                               | Modify (add report tool, update prompt)     |
| `frontend/components/app/session-view.tsx`     | Modify (report display)                     |

## Important Notes

- **Room metadata size limit**: LiveKit JWT tokens have a ~7.5KB limit which includes room config. The summary schema is designed to be concise (3-7 claims + short summary) to stay within limits. If needed, we can truncate.
- **CORS / fetch failures**: Some websites block server-side fetch. We handle this with error messages and the paste-text fallback.
- **Env vars**: Frontend needs `OPENAI_API_KEY` for the summarize route. Agent already has its own OpenAI key.

## Verification

1. Start the agent: `cd agent && python agent.py dev`
2. Start the frontend: `cd frontend && npm run dev`
3. Enter a URL → verify summary appears in preview
4. Paste text → verify summary appears
5. Start call → verify agent references the content in questions
6. Complete session → verify structured report appears
