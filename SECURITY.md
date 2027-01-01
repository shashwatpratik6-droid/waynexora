# Waynexora security review

**Decision on 2 January 2027** — Keep the service on loopback with synthetic participants. This is an engineering review of the local pilot, not independent certification or clearance for student data.

## Scope and evidence

Reviewed the repository starting at commit 752393a. Covered authentication, recovery, session and role state, HTTP and event streams, private and community content, moderation, outbound guide requests, encrypted storage, recovery procedures, dependency pins, Git exclusions and release settings. Checks used isolated fixtures. No public service was probed and no model was called.

| Area | Change and verification |
|---|---|
| Privilege changes | Require a passphrase and enrolled authenticator before assigning a staff role. Schema 5 revokes all sessions when the role or suspension state changes. Tests cover the old session, fresh sign-in, suspension, appeal and reinstatement. |
| Inactive sessions | Enforce 30 minutes idle for members and 15 for staff. Absolute expiry remains eight hours. Live event reads cannot extend the session. Explicit interaction can refresh it. Test separate clocks and expiry on the server. |
| Moderation privacy | Fetch review material only on an authorized Review request. Drop the queue when leaving. Exclude the reviewer's own submissions, cases they filed and cases concerning them. Admin totals remain separate from ordinary state. Suspend from a report and restore from an appeal. |
| Community boundaries | Apply the same block, suspension and visibility conditions before accepting a reply as when reading its parent. Test loss of access after blocking. |
| Optional AI | Require an operator enable flag, a configured key, author permission and current user consent. Refuse redirects. A mock checks approved excerpts and omission of private reflections. Default local mode was tested with a dummy key present. |
| Operational signals | Report denied authentication, other access denials, rate limiting and internal errors as daily counts. Store no alias, address, text or token in the counters. Throttled requests return HTTP 429 with Retry-After. |
| Storage and recovery | Test ordinary SQLite rejection, wrong-key handling, concurrent writes, immutable audit triggers, protected backups, restoration with different simulated profile keys, authenticator transfer and session removal. Check the v4 upgrade and restoration from a v4 snapshot. |
| Dependency integrity | Check PyPI advisories for seven pinned Python packages and npm audit for the two browser-test packages. No advisories reported in these checks. Verify the Windows x64 CPython 3.13 wheels against PyPI hashes and require hashes on install. Advisory databases do not cover every native component or undisclosed issue. |

Reference controls include [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html), [authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) and [logging](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html).

## Operator checks

1. Follow the [setup guide](README.md) under a dedicated Windows account. Keep external AI disabled for local checks. Update the interpreter, Edge and Windows through their supported channels.
2. Run `python -m pip check`, `python -m unittest -v` and `npm test`. The browser suite uses synthetic users, a temporary database and a fresh staff sign-in. Do not point tests at pilot data.
3. Run `python server.py security-status` locally. Investigate unexpected errors or sustained denials. Review any staff accounts missing MFA before restoring access. Counters are local and cleared after 30 days. Keep reports with small counts private.
4. Verify the latest snapshot using [RECOVERY.md](RECOVERY.md). Store the recovery key separately offline. The owner-only key file on the app machine is still accessible to its Windows account. A local backup alone does not cover loss of the device.
5. If an incident is suspected, stop intake, preserve protected evidence and restrict access. Revoke affected staff roles and sessions, review account recovery and reconcile changes after the backup before restarting. Do not paste private records into tickets or public Git history.

## Remaining release gates

- Independent security and privacy assessment, clinical review, trained moderation coverage and escalation procedures. Age and experience remain self-declared.
- An approved hosting design with TLS, encrypted volumes, isolated service identities, phishing-resistant staff authentication, centralized limits and external tamper-resistant audit monitoring. Existing throttling and audit triggers are local controls.
- A separate-device recovery drill, tested credential rotation and retention enforcement across all copies. Local administrators and the running service can read content. Chat lacks end-to-end encryption.
- Sustained capacity testing beyond the bounded 16-user exercise, physical-device and assistive-technology testing, multilingual safety evaluation and disclosure review for aggregate metrics. No live provider validation or public rollout is included.
