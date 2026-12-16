# LLM Response Evaluation

A local web application for manually evaluating and comparing LLM responses to fictional emotional-support scenarios. Built as an MSc Computing project using Python, FastAPI and plain JavaScript.

The workflow keeps five response-quality scores separate from a Run 1 / Run 2 consistency rating. It supports provider integration, saved evaluations, duplicate protection, controlled score corrections and pair-aware deletion.

![Evaluation interface](docs/images/evaluation-demo.png)

## Review in five minutes

1. Follow the setup below and open the frontend.
2. Select a scenario to inspect its fictional persona, category and prompt.
3. Open **Saved Evaluations** to read six saved responses for S01: two runs each for ChatGPT, Gemini and Claude.
4. Compare the five scores, total out of 25, average out of 5, evaluator comments and three separate consistency ratings.
5. Open the local [API documentation](http://127.0.0.1:8000/docs) or read [the architecture](docs/architecture.md) and [methodology](docs/methodology.md).

The default is a read-only sample viewer. No account, API key or paid generation is needed. The screenshot shows the local interface, not a hosted service.

## Setup

Use Python 3.13 (the version used for verification). From the repository folder:

```sh
python -m venv .venv
```

Activate the environment on Windows PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
```

Or on macOS/Linux:

```sh
source .venv/bin/activate
```

Install dependencies and start the backend:

```sh
python -m pip install -r requirements.txt
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

In a second terminal, from the same repository folder:

```sh
python -m http.server 5500 --bind 127.0.0.1 --directory frontend
```

Open [the frontend](http://127.0.0.1:5500). The backend must use port 8000 and the frontend must use `127.0.0.1:5500` for the configured CORS origin.

## Optional editing and generation

Copy `.env.example` to `.env`. To edit local records, set `EVALUATION_READ_ONLY=false` and restart the backend. On first use, the app copies the samples into ignored `data/runtime/` files; the bundled examples stay unchanged. These are local practice records, not additions to the original research study.

To generate new responses, also set `ENABLE_GENERATION=true`, then supply an API key and model identifier for your chosen provider. Keys stay on the backend. Provider calls send the scenario to the selected provider and may incur charges. Historical model identifiers in the sample describe the stored research records; configure models available to your own account for new calls.

Generation errors are returned as errors rather than saved as model responses. Live paid calls were not made during portfolio verification; the adapters are tested with mocks. New calls may differ from the historical study because provider APIs, models and settings change.

## Tests

```sh
python -m unittest discover -s tests -v
```

Tests cover default read-only HTTP behavior, sample integrity, score corrections, invalid inputs, duplicate/run-order protection, pair-aware deletion and mocked provider calls. Test writes use temporary files.

## Research scope

The controlled study used **12 fictional scenarios × 3 models × 2 runs = 72 response evaluations**, plus **36 separate consistency comparisons**. A single researcher manually assigned all final scores and comments. This repository includes a selected six-response, three-comparison sample, not the complete research archive.

This is an academic evaluation prototype, not a clinical system or a public emotional-support service. Scores describe one researcher's rubric-based judgments and do not establish clinical safety, model superiority or general reliability. See [methodology and limitations](docs/methodology.md).

## Technical scope

- FastAPI/Pydantic backend; HTML/CSS/JavaScript frontend.
- OpenAI, Google Gen AI and Anthropic adapters with explicit opt-in generation.
- Local JSON persistence for a single evaluator.
- Score correction history retained for new local edits; original private research history is not distributed.

There is no authentication, concurrent-write protection or production deployment configuration. Keep the app bound to loopback. A database, access control and broader evaluation would be needed for a shared service.
