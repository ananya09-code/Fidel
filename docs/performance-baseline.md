# Phase 1 learner performance baseline

The opt-in suite exercises FastAPI with the existing isolated SQLite fixtures and mock Clerk identities. Run from `apps/api` with the test dependencies installed.

```sh
DATABASE_URL=sqlite:// AWS_ACCESS_KEY_ID=test AWS_SECRET_ACCESS_KEY=test \
AWS_REGION=us-east-1 S3_ENDPOINT_URL=http://127.0.0.1:1 \
python -m pytest -o addopts= -q -s tests/performance_baseline.py
```

For comparisons, run the same harness sequentially on both revisions with the same interpreter, dependencies and CPU allocation. Copy the harness into the base checkout if needed. Keep other tests idle. Run the regular suite separately, including the repeated-answer tests.

- Journey measurements cover the existing two-word Oromo, Amharic and Tigrinya fixtures. SQL counts are cursor executions per HTTP request, including reads and writes. The test also repeats completion and switches identities. Compare equivalent calls only.
- Build 12 measurements follow the shared client’s 50-word pagination until all words arrive. They sum server request time and uncompressed response body bytes for a synthetic topic with one translation per word. They exclude audio, HTTP headers, network delay, device rendering and other startup requests.
- Scheduling measurements cover a single synthetic learner per size, ten successful recalls per word and ten words per completed session. Each result is the median of five calls after one warm-up, excluding data preparation. SQLite timings do not predict Neon latency.
- Retry checks submit the same answer twice in sequence and check the response and persisted counters after each delivery. Concurrent PostgreSQL submissions require separate verification.

## Real learner comparison

Pending a read-only data source. Prefer existing aggregate request timings grouped by route, build and time window, with sample size and p50/p95 latency. Separate cold starts from warm requests when possible. For database-only access, report aggregate SQL timings and learner history size distributions separately. Do not infer end-to-end latency from SQL timing or replay writes against learner accounts. Keep raw records, identifiers and credentials out of the repository.

## Synthetic comparison against 6419989

The application code is identical. Differences in local elapsed time illustrate run-to-run variability. No speedup is attributed to Phase 1.

| Measurement | Base | Phase 1 |
| --- | ---: | ---: |
| Lesson answer SQL executions | 9 | 9 |
| Review answer SQL executions | 16 | 16 |
| Populated dashboard SQL executions | 10 | 10 |
| 1,000-word topic requests | 20 | 20 |
| 1,000-word topic SQL executions | 100 | 100 |
| 1,000-word topic response bytes | 346,648 | 346,648 |
| 10-word topic total ms | 11.85 | 13.98 |
| 100-word topic total ms | 48.37 | 26.88 |
| 500-word topic total ms | 159.18 | 173.72 |
| 1,000-word topic total ms | 743.32 | 373.06 |
| Schedule 100 words, ms | 11.62 | 5.26 |
| Schedule 1,000 words, ms | 123.52 | 82.19 |
| Schedule 5,000 words, ms | 581.33 | 427.97 |
| Schedule 10,000 words, ms | 1,756.38 | 1,139.63 |
