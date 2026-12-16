# Architecture

```mermaid
flowchart LR
    Browser[HTML / CSS / JavaScript] -->|HTTP on loopback| API[FastAPI / Pydantic]
    API --> Samples[Bundled read-only JSON sample]
    API -->|Editing enabled| Runtime[Ignored local runtime JSON]
    API -->|Explicit generation opt-in| Providers[OpenAI / Google / Anthropic]
```

The frontend loads scenario metadata, saved evaluations and pair-level consistency from the backend. It renders response formatting through escaped text, then applies a small subset of formatting. API keys are never sent to the frontend.

The backend recalculates response totals from five named scores rather than trusting client totals. Each score is an integer from 1 to 5; the total is out of 25 and the average out of 5. Consistency is stored in a different file and never enters that total.

Final records use one of the 12 predefined scenario IDs. A scenario/model/run combination cannot be saved twice. Run 2 requires Run 1. Deleting Run 1 is blocked while Run 2 exists; deleting a response also removes its consistency comparison. Corrections accept scores and comments only, leaving the prompt, generated response, model and run locked. Previous local values are retained in correction history.

## Files

| Path | Purpose |
| --- | --- |
| `backend/main.py` | API routes, validation, provider adapters and JSON persistence |
| `frontend/` | Scenario picker, response display, scoring and comparison interface |
| `data/scenarios.json` | Twelve fictional study scenarios |
| `data/evaluations.json` | Six selected final-value S01 records |
| `data/consistency_comparisons.json` | Three matching S01 run-pair ratings |
| `data/runtime/` | Local editable copies, created only in editing mode and ignored by Git |
| `tests/` | Isolated regression and HTTP tests |

`GET /config` exposes feature flags only. In default mode, middleware rejects every mutating HTTP request, including generation. Provider clients are created only when generation is explicitly enabled and valid configuration is present.

## Provider references

The adapters use [OpenAI Responses](https://developers.openai.com/api/reference/python/resources/responses/methods/create), [Google Gen AI generate_content](https://googleapis.github.io/python-genai/) and [Anthropic Messages](https://platform.claude.com/docs/en/api/python/messages/create). The portfolio's Gemini adapter uses `generate_content`; the original research app used the Interactions endpoint. This snapshot is intended for software review, not an exact reproduction of historical generation.

JSON storage deliberately keeps the project small and inspectable. Writes are designed for one local evaluator; they are not transactional or safe for simultaneous users. CORS is a browser-origin restriction, not authentication.
