# How Spec Factory Compares

An honest look at the five reference ecosystems that inspired `spec-factory`, what we adopted, and where we differ.

| Feature | BMAD-METHOD v7 | GitHub Spec Kit (1.5.x) | OpenSpec (v2.4.x) | `agency-agents` | Gas Town | **Spec Factory v0.1** |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Primary Focus** | Full Agile AI module suite | Greenfield SDD toolkit | Brownfield delta specs | Huge persona catalog (18+ divisions) | 20–30 parallel agent daemon | **Lean hybrid software factory** |
| **Runtime** | Node 22+ **and** Python (`uv`) | Python `>=3.11` (`uv`) | Node / TypeScript | Bash installer + scripts | Go + Docker + Dolt + tmux | **Node.js `>=20` only** |
| **Greenfield + Brownfield** | Yes (Fast Lane / Full) | Greenfield-first | Brownfield-first | Persona-only | Task/convoy based | **Both first-class** |
| **Core Roles** | 6 method agents + 14 core tools | Command-centric | Command-centric | Hundreds of agents | Mayor / Crew / Polecats | **5 essential roles** |
| **Author != Reviewer Gate** | Workflow skill (`bmad-code-review`) | `type: gate` YAML | Verify step | Optional | PR/review patterns | **Schema-enforced + fresh session** |
| **OWASP 2025 + LLM v2.0** | Manual / optional | Manual / optional | Manual / optional | Separate security personas | Manual / optional | **Built-in release gate** |
| **Drift Protection** | Installer checks | Extension catalogs | SHA fingerprints | `convert-outputs.sha256` | Git state | **SHA-256 manifest + managed blocks** |

## Engineering & Security Standards Integrated

- **Security:** `OWASP/Top10` (2025), `OWASP` LLM Top 10 v2.0, `OWASP/ASVS` v5.0, `OWASP/CheatSheetSeries`, `gitleaks`, `semgrep`
- **Architecture:** `adr/madr` minimal ADR, `donnemartin/system-design-primer` trade-offs table
- **Clean Code:** `labs42io/clean-code-typescript`
- **Testing:** `goldbergyoni/javascript-testing-best-practices` (AAA & Golden Rule)
- **Performance:** `grafana/k6` (`smoke`, `load`, `stress`, `spike`, `soak` thresholds)
