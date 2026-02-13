# Voice Agent Plan — Understanding Checker

## Overview

A voice agent that receives **summarised context** and a **mode** (questioning style), then tests the user's understanding of that context through conversation. The mode dictates *how* the agent probes — not just what it asks.

## Inputs

The agent receives two pieces of data when a session starts (via LiveKit room metadata):

| Input      | Description                                                | Example                          |
| ---------- | ---------------------------------------------------------- | -------------------------------- |
| **context** | Summarised text of the concept the user is being tested on | `"Backpropagation is an algorithm..."` |
| **mode**    | The questioning style the agent will use                   | `"socratic"`                     |

```json
{
  "context": "Backpropagation is an algorithm used to train neural networks...",
  "mode": "socratic"
}
```

## Modes

Each mode is a distinct questioning strategy delivered through the same voice agent. The mode determines the system prompt and conversational behaviour.

### Mode: `socratic`

A structured comprehension loop that moves through phases, adapting depth based on the user's responses.

#### Phase 1: Opening

Agent briefly states the topic and tells the user they'll work through it together.

#### Phase 2: Comprehension Loop

Pick one important claim/section at a time from the context. Run through these stages, adapting based on response quality:

| Stage | Purpose | Example Prompts |
|-------|---------|-----------------|
| **A) Clarify** | Check the user can articulate the idea | "When you say ___, what do you mean exactly?" / "Can you give a concrete example from the text?" |
| **B) Probe reasoning** | Push for evidence from the source | "What in the text led you to that conclusion?" / "Which part supports that most strongly?" |
| **C) Uncover assumptions** | Surface implicit premises | "What has to be true for that to work?" / "What is the author taking for granted there?" |
| **D) Alternatives** | Test flexibility of understanding | "What's another plausible interpretation?" / "When might this not hold?" |
| **E) Implications** | Extend understanding forward | "If that's right, what follows?" / "What would you do differently because of it?" |
| **F) Synthesis** | Connect across sections | "How does this connect to the earlier section about ___?" / "What's the thread tying these points together?" |

**Adaptive rules for the loop:**

- Ask **one question**, then wait
- After each answer, decide the next move:
  - **Strong answer** → go deeper (B → C → E)
  - **Vague answer** → return to Clarify + ask for an example
  - **Incorrect answer** → ask for evidence + reconcile ("Where in the text do you see that?" / "How does that fit with ___?")

#### Phase 3: Confidence + Gaps

Once the loop has covered the key claims:

- "Which part feels most solid?"
- "Which part feels least clear?"
- "What question would you ask the author?"

#### Phase 4: Final Check (Teach-back)

- "Explain it back to me as if I haven't read it — 30 seconds."
- Then: "What would you say is the single most important takeaway?"

### Future Modes (not yet implemented)

These are placeholders for additional questioning styles to be added later:

| Mode | Style | Description |
|------|-------|-------------|
| `quiz` | Multiple choice | Present A/B/C/D options, score correct answers |
| `recall` | Free recall | "Tell me everything you remember about ___" then probe gaps |
| `debate` | Devil's advocate | Agent argues the opposite position, user must defend |

## Architecture

### `VoiceAgent` Class

```
VoiceAgent(Agent)
├── __init__(context, mode)  — stores context and mode
├── instructions             — dynamic system prompt built from context + mode
```

The agent's behaviour is driven entirely by the **system prompt**. Each mode maps to a prompt template that encodes the questioning strategy, phases, and adaptive rules. The LLM handles the conversational flow — no explicit state machine needed for phase transitions.

### System Prompt Strategy

The system prompt is built dynamically from:

1. **Base instructions** — voice communication style (concise, conversational)
2. **Context block** — the material to test on
3. **Mode prompt** — the full questioning strategy for the selected mode

```
You are a voice-based understanding checker. You are testing the user's
comprehension of the following material:

<context>
{context}
</context>

<mode_instructions>
{mode-specific prompt with phases, rules, and example questions}
</mode_instructions>
```

### Mode Prompt Registry

A dictionary mapping mode names to their prompt templates:

```python
MODE_PROMPTS = {
    "socratic": """...""",  # Full Socratic loop instructions
    # Future modes added here
}
```

This keeps mode logic separate from agent wiring and makes adding new modes straightforward.

### Entrypoint

```python
@server.rtc_session()
async def entrypoint(ctx: agents.JobContext):
    await ctx.connect()

    metadata = json.loads(ctx.room.metadata)
    context = metadata["context"]
    mode = metadata["mode"]

    session = AgentSession(
        llm=openai.realtime.RealtimeModel(
            voice="alloy",
            model="gpt-realtime-mini",
        )
    )

    agent = VoiceAgent(context=context, mode=mode)

    await session.start(
        room=ctx.room,
        agent=agent,
        room_options=room_io.RoomOptions(
            audio_input=room_io.AudioInputOptions(
                noise_cancellation=noise_cancellation.BVC(),
            ),
        ),
    )

    await session.generate_reply(
        instructions="Introduce the topic briefly and begin the first phase."
    )
```

## File Changes

| File             | Change                                                              |
| ---------------- | ------------------------------------------------------------------- |
| `agent/agent.py` | Rewrite `VoiceAgent` with dynamic instructions, add mode prompt registry, update entrypoint to read metadata |

## Open Questions

- Should session results / transcripts be logged to `KMS/logs/`?
- Should the Socratic mode have a configurable number of claims to cover, or just work through the whole context?
- Do we want a scoring/assessment output, or is the conversation itself the output?
