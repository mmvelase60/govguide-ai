# GovGuide AI — Government Knowledge & Policy Assistant

GovGuide AI is a Node.js/Express prototype for asking policy questions in plain language and tracing answers to authorised source passages. The included corpus contains public legislation extracts and synthetic internal governance examples; it does not contain real classified material.

## Run locally (Windows)

1. Install Node.js **22.13 or newer**.
2. Run `npm.cmd install`.
3. Optionally add a Google Gemini API key to `.env` (`GEMINI_API_KEY=`). Without a key, the app uses its local extractive response mode.
4. Run `npm.cmd start` or double-click `start-govguide.bat`.
5. Open <http://localhost:3000>. Do not open `public/index.html` directly from disk.

Run the automated checks with `npm.cmd test`.

The included demo employee account is `thandi.mokoena@labour.gov.za`, employee number `11204567`, password `govguide`. The other simulated employee records can register their own demo password. This registry is hard-coded for prototype use and is not an identity provider.

## Prototype capabilities

- **Conversation and follow-ups:** the chat keeps recent user questions for follow-up context; those messages are never treated as evidence.
- **Corpus-only answers and citations:** retrieval selects authorised sections from the supplied local corpus. Gemini responses are required to return individual claims with citations to retrieved document IDs and exact sections. The server rejects invented document/section references and falls back to corpus excerpts. Gemini requests time out after 30 seconds; provider errors try the backup model, while connection timeouts and backup failures return a local grounded response with a notice. Each claim includes document, section and version; source cards open the indexed document and, where available, the official public URL.
- **Version/status awareness:** current, superseded, draft and under-review records are distinguished. The server adds explicit warnings for non-current citations; the local response does likewise.
- **Ingestion:** file uploads simulate a departmental DMS or SharePoint repository; an additional web-source flow accepts only HTTPS URLs on `gov.za` and `treasury.gov.za`. PDF, DOCX, TXT, Markdown, PNG, JPG and TIFF are supported. Scanned PDFs/images use local English OCR; a scanned PDF is limited to 30 pages.
- **Metadata and retrieval:** owner, date, status, version, classification and repository are retained. PDF/DOCX/text contents are sectioned for search.
- **Access and privacy safeguards:** server-side signed sessions enforce department and clearance checks; the browser cannot select a user by ID. Uploaded text and questions are scrubbed for common South African ID, PERSAL, email and phone patterns before indexing, logging or model submission. Login, chat and upload routes are rate-limited.
- **Governance and oversight:** user feedback and PII-redacted knowledge gaps are recorded locally; the interface makes clear that officials—not the assistant—make decisions.
- **Accessibility:** responsive layout, keyboard-operable controls, adjustable type size, high-contrast mode, and optional speech input.

## Data and deployment caveats

- The supplied documents and employee identities are demo content. Classification levels are illustrative only; this prototype is **not MISS-certified** and must not be used with classified, confidential, personal, or operational government information.
- The default employee registry, demo password, local JSON storage, and local signing-secret file are for a single-machine demonstration. A real SITA deployment needs an approved identity provider, managed secrets, durable access-controlled storage, repository connectors, retention controls, and security/privacy assessment.
- With Gemini enabled, retrieved passages are sent to Google's API. Use only public or synthetic material unless the department has approved the service and data handling. Without Gemini, answer generation remains local.
- `GEMINI_MODEL` and `GEMINI_FALLBACK_MODEL` can be set for models available to your API key. The fallback defaults to `gemini-3.5-flash-lite`; `gemini-2.5-flash` is deprecated and API access is limited. See Google's [current model list](https://ai.google.dev/gemini-api/docs/models).
- OCR runs on the server. On first OCR use, Tesseract.js downloads its English language model into the ignored `data/.ocr-cache/` directory unless `TESSDATA_PATH` points to a locally provisioned model directory. The document itself is not sent to the model host.
- Web ingestion is intentionally restricted to the listed government domains; it is not a general-purpose URL fetcher. Verify source metadata and currentness before relying on ingested material.
- This is a hackathon prototype, not legal advice or an authoritative interpretation of legislation. Verify cited source documents and consult the responsible policy owner.

## Document storage and review

Local JSON remains the default for demonstrations. Set `DATABASE_URL` in
`.env` to use PostgreSQL for uploaded documents. The application creates the
`govguide_documents` table on first use. Bundled example documents remain in
the codebase. To copy existing uploads into the database, run
`npm.cmd run migrate:documents`. Existing document IDs are skipped.

New uploads and web submissions enter the under-review state. After a policy
owner has checked the source, an operator can record a decision using the
command below. The decision, reviewer name, reason and timestamp are retained
with the document.

```powershell
npm.cmd run review -- DOCUMENT_ID approve "Reviewer name" "Verified against source"
npm.cmd run review -- DOCUMENT_ID reject "Reviewer name" "Revision required"
```

Approval marks the uploaded version current. Rejection marks it draft.
Only uploaded documents under review can receive a decision. The command is
an operator-driven prototype and does not verify reviewer identity or provide
an in-app approval queue. Draft and under-review material can still appear in
answers with status warnings. The bundled examples are maintained in
`data/knowledge.js`.

## Answer evaluation

Run `npm.cmd run evaluate` to check expected citations and abstention against
the bundled demonstration corpus. Add cases in `evaluation/cases.js`.
`npm.cmd test` also includes the evaluation and document lifecycle checks.
The evaluation currently exercises the local response mode. It does not
measure live Gemini output or establish legal correctness.

### Current-source selection

Ordinary questions use current documents. Questions explicitly mentioning
drafts, proposals or material under review can include those records with
status labels. Historical questions mentioning older versions or a year can
include superseded records. This selection relies on the recorded status and
question wording. Policy owners must still verify effective dates and source
accuracy.

Use `npm.cmd run review:list` to see uploaded documents awaiting a decision.
Add `-- --json` for machine-readable output. Review decisions compare the
document with the version originally read and reject stale updates. PostgreSQL
performs this comparison atomically. Local JSON mode remains intended for a
single-machine demonstration.

The evaluation now checks 12 examples across Labour and Treasury, including
citation order, duplicate citations, version matching, status and abstention.
Live model quality and real policy accuracy require separate evaluation.

## Processing and operations dashboard

Open **Review & operations** in the application to see pending uploaded
documents, record approval or rejection with a reason, and view server request
and processing statistics. Decisions are recorded under the signed-in user's
name. The prototype does not establish a formal policy-owner approval process.

File uploads from the main interface use a background queue. The interface
polls for completion and adds the document to the library after processing.
The existing synchronous upload endpoint remains available. Government web
ingestion still runs synchronously.

The queue runs inside the server process with two concurrent jobs and a limit
of 20 pending jobs. Completed job results expire after 15 minutes. Queued work
and statistics are lost on restart, and multiple server instances do not share
a queue or metrics. A durable shared worker system and external monitoring
remain necessary for a multi-instance deployment.

The dashboard's request and processing statistics are cumulative for the
current process. Average times can hide slow individual requests. The page
can be refreshed manually.

## Deployment and operations

A PostgreSQL-backed installation is required when `NODE_ENV=production`.
Set `DATABASE_URL` for the application and worker to the same database.
Run `npm.cmd run db:migrate` to create the document and job tables before
starting the services. Existing JSON uploads can be copied with
`npm.cmd run migrate:documents`.

The application starts a worker by default when PostgreSQL is configured.
For a separate worker process, set `JOB_WORKER=external` on the web process
and run `npm.cmd run worker` separately. Each worker processes one job at a
time. Additional workers can share the database. Production file uploads are
queued automatically.

- `GET /api/live` reports that the web process is responding.
- `GET /api/ready` checks storage and, with PostgreSQL, requires a recent worker
  heartbeat. A worker is considered active for 90 seconds after its last pulse.
- Jobs retry up to three times. Processing leases expire after 120 seconds and
  allow another worker to recover interrupted work.
- The queue accepts up to 100 pending or running jobs. Full queues return 503.
- File contents are stored in the job record until completion or final failure,
  then removed from that record. Finished job records can be removed with
  `npm.cmd run jobs:prune`, which deletes records older than seven days.
- Run `npm.cmd test` for automated tests. To exercise the PostgreSQL integration
  test, set `TEST_DATABASE_URL` to a dedicated, empty test database. The test
  claims jobs, so never point it at a shared or live database.

### Deployment acceptance

Before serving real government work, the deploying organisation must establish
its approved identity and policy-owner review process, validate source accuracy,
and decide its data handling and retention requirements. The included employee
registry and reviewer workflow are demonstration mechanisms. The local
monitoring dashboard is process-local for HTTP metrics. Live database recovery,
backup restoration, model quality and operational procedures require validation
in the target environment.

For repeatable release checks, run `npm.cmd run accept -- --production` against
the running deployment. Set `GOVGUIDE_BASE_URL` to change the default local
address. The command checks liveness, readiness, PostgreSQL selection and local
answer evaluations. The policy-owner and operational sign-off process is in
`docs/release-acceptance.md`.

## Live model evaluation and release decisions

The live evaluation uses the bundled demonstration corpus and the same prompt
and citation validation as the chat application. It sends the example passages
to the configured Gemini service. Run it only when that use is approved.

```powershell
npm.cmd run evaluate:live -- --limit 3
npm.cmd run evaluate:live -- --report live-evaluation.json
```

The command requires `GEMINI_API_KEY` and returns a failure if the key is
missing or a case fails. Reports include model names, answers, citations and
timings. Automatic checks assess expected citations and abstention. A policy
owner must review the meaning and accuracy of each answer. The bundled cases
are demonstration examples.

Create a release record and inspect its pending decisions.

```powershell
npm.cmd run release -- init v1.0.0
npm.cmd run release -- status v1.0.0
```

An authorised owner can record a decision with a reference to the actual
approval evidence.

```powershell
npm.cmd run release -- record v1.0.0 policy approve "Reviewer name" "Approval record reference"
npm.cmd run release -- check v1.0.0
```

The gates are policy, operations, model and institution. The latest decision
for each gate determines the result. The check fails until all four are
approved. These records are administrative attestations. The organisation
must establish reviewer authority and retain the original approval evidence.

## Local staging

Use `.\scripts\staging.ps1 up` to build and start the isolated local
staging environment. See [local staging](docs/local-staging.md) for checks,
stopping the services and data persistence.

## Continuous integration

GitHub Actions runs application tests, PostgreSQL integration and citation
evaluations on pushes and pull requests. The staging job builds the image,
starts the local Compose environment, runs the end-to-end check and stops the
services. Logs are published as workflow artifacts.

The workflow uses demo data and local answer mode. Live Gemini evaluation and
institutional sign-off remain separate release activities. Run the application
checks locally with `npm.cmd run test:ci`. The PostgreSQL test requires a
dedicated `TEST_DATABASE_URL`.
