# Security Policy & Responsible Disclosure

We welcome good-faith security research to help keep Veridex Shield and its users safe.

## Reporting a Vulnerability

If you discover a security issue, please report it privately before disclosing it publicly:

- **Email:** [preetamsk17@gmail.com](mailto:preetamsk17@gmail.com)
- **Machine-readable contact:** `https://verdixshield.in/.well-known/security.txt`
- **Subject line:** `[Veridex Security] Brief summary of issue`

Please include:
1. A clear description of the issue and its potential impact.
2. Steps to reproduce (minimal proof-of-concept requests, screenshots, or affected endpoint paths).
3. Any suggested remediation, if known.

Please **do not** include real user personal data, access private accounts, run destructive/denial-of-service tests against production infrastructure, or modify/delete production records.

## In-Scope Targets

- `https://verdixshield.in` and `https://www.verdixshield.in`
- Public and authenticated `/api/*` endpoints served by Veridex Shield
- Client-side verification routes (`/verify/:ledgerId`) and service worker (`sw.js`)

Third-party services (Firebase/Google Identity, Turso, upstream threat feeds, and external scanner providers) are outside our direct scope; please report issues in those platforms to their respective security teams.

## Response Timeline

- **Initial acknowledgment:** within 48 hours
- **Triage & severity assessment:** within 5 business days
- **Remediation updates:** provided at least weekly for confirmed high/critical issues until resolved
- **Public disclosure:** please allow up to 90 days (or until a fix is deployed) before sharing details publicly

## Security Posture

Veridex Shield applies layered defense-in-depth rather than claiming to be unhackable:

- **Privacy & zero-retention approach:** Raw uploaded files are inspected in memory or isolated temporary files deleted immediately after processing; scan payloads and personal data are excluded from server error logs.
- **Boundary hardening:** Strict production CORS allowlists, security headers (including Report-Only CSP during tuning), per-IP rate limits, bounded JSON/upload sizes, and strict request schema validation.
- **Outbound & upload guards:** Server-side URL fetches restrict schemes/ports, block private/loopback/metadata IP ranges with DNS pinning and redirect checks, and APK/ZIP inspection checks file signatures and archive limits without extracting or executing files.
- **Cryptographic attestation:** Verdict signatures use Ed25519 keys and require matching server-computed scan records before issuing an attestation.
- **Access control:** Protected user history and admin endpoints require server-verified tokens and ownership/role checks.

No software system can guarantee zero risk; if you spot a gap in these controls, please let us know so we can fix it promptly.
