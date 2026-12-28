# Performance & Stress Test Thresholds (`grafana/k6`)

Use this template whenever a feature affects APIs, services, workers, or latency-sensitive paths.

## Test Profiles

| Profile | Purpose | Suggested Stages |
| :--- | :--- | :--- |
| **smoke** | Sanity check under minimal load | `10s @ 1 VU` |
| **load** | Normal expected traffic | `1m -> 50 VU`, `3m @ 50 VU`, `1m -> 0` |
| **stress** | Find breaking point & recovery | `2m -> 100 VU`, `5m @ 100 VU`, `2m -> 200 VU`, `2m -> 0` |
| **spike** | Sudden traffic surge & recovery | `10s @ 10 VU`, `10s -> 300 VU`, `1m @ 300 VU`, `10s -> 10` |
| **soak** | Detect memory leaks / exhaustion | `5m -> 50 VU`, `40m @ 50 VU`, `5m -> 0` |

## CI Pass/Fail Thresholds
- `http_req_duration`: **`p(95) < 500ms`** *(adjust per SLA)*
- `http_req_failed`: **`rate < 0.01`** *(0.00 for smoke)*
- `checks`: **`rate > 0.99`**

## Results Summary
| Profile | Target URL / Flow | p95 Latency | Error Rate | Verdict |
| :--- | :--- | :---: | :---: | :---: |
| smoke | | | | |
| load | | | | |
| stress | | | | |
