# Waynexora security review

**Decision on 2 January 2027** — Keep the service on loopback with synthetic participants. This is an engineering review of the local pilot, not independent certification or clearance for student data.

## Scope and evidence

The initial review started at 752393a. The schema 6 follow-up started at 225ed13. Covered authentication, recovery, session and role state, HTTP and event streams, private and community content, moderation, outbound guide requests, encrypted storage, recovery procedures, dependency pins, Git exclusions and release settings. Checks used isolated fixtures. No public service was probed and no model was called.

| Area | Change and verification |
|---|---|
| Privilege changes | Require a passphrase, authenticator and registered passkey for staff promotion. Schema 5 revokes all sessions when the role or suspension state changes. Tests cover the old session, fresh sign-in, suspension, appeal and reinstatement. |
| Inactive sessions | Enforce 30 minutes idle for members and 15 for staff. Absolute expiry remains eight hours. Live event reads cannot extend the session. Explicit interaction can refresh it. Test separate clocks and expiry on the server. |
| Moderation privacy | Fetch review material only on an authorized Review request. Drop the queue when leaving. Exclude the reviewer's own submissions, cases they filed and cases concerning them. Admin totals remain separate from ordinary state. Suspend from a report and restore from an appeal. |
| Community boundaries | Apply the same block, suspension and visibility conditions before accepting a reply as when reading its parent. Test loss of access after blocking. |
| Optional AI | Require an operator enable flag, a configured key, author permission and current user consent. Refuse redirects. A mock checks approved excerpts and omission of private reflections. Default local mode was tested with a dummy key present. |
| Operational signals | Report denied authentication, other access denials, rate limiting and internal errors as daily counts. Store no alias, address, text or token in the counters. Throttled requests return HTTP 429 with Retry-After. |
| Storage and recovery | Test ordinary SQLite rejection, wrong-key handling, concurrent writes, immutable audit triggers, protected backups, restoration with different simulated profile keys, authenticator transfer and session removal. Check the v4 upgrade and restoration from a v4 snapshot. |
| Dependency integrity | Check PyPI advisories for eight pinned Python packages and npm audit for the two browser-test packages. No advisories reported in these checks. Verify the Windows x64 CPython 3.13 wheels against PyPI hashes and require hashes on install. Advisory databases do not cover every native component or undisclosed issue. |

Reference controls include [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html), [authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) and [logging](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html).

## Schema 6 checks

- [Yubico python-fido2](https://developers.yubico.com/python-fido2/API_Documentation/autoapi/fido2/server/index.html) verifies WebAuthn responses against the configured origin. Registration requires a member's passphrase and a fresh authenticator code. A challenge is bound to the session and purpose for 120 seconds. Successful verification rotates the session without extending the absolute deadline. Review and moderation require a current server-side grant. Device attestation is not required. Test with physical authenticators before real use.
- Helper approval is a local operator action. The server checks it when listing, requesting, accepting and sending. Human identity, age and training checks happen outside the app. The automated tests use synthetic accounts.
- Both restore paths discard privileged grants. Rehearse the [restore procedure](RECOVERY.md) before use. Test migration on an encrypted copy first.
- The guide, chat and moderation rules include a few Hindi and Romanized Hindi phrases alongside English flags. They miss many expressions and may flag unrelated text. Arrange independent language and safety evaluation.
- Run `python load_check.py` separately. It verifies private draft isolation, membership changes and database integrity on a temporary local service. Results are machine-specific. This exercise excludes active event streams, sign-in traffic and long-duration outages.

## Upgrade and live messaging checks

- Existing versioned databases get a Windows-bound snapshot before schema changes. The writer reservation covers backup read-back, migration and validation. Tests exercise storage failure, rollback after validation failure and restoration of the previous version. Use a separate portable backup before upgrades.
- Daily jobs test a temporary encrypted restore before pruning old snapshots. The external-key check and rotation procedure are in [RECOVERY.md](RECOVERY.md). Tests verify failed rotation leaves the protected working key unchanged.
- `python live_check.py` uses a temporary database, 24 loopback streams and 12 pairs exchanging 288 messages. It checks each recipient, private draft isolation, logout invalidation and database integrity. The per-account cap protects availability in one process only. These synthetic tests exclude public networks, large volumes and sign-in bursts.

## Operator checks

1. Follow the [setup guide](README.md) under a dedicated Windows account. Keep external AI disabled for local checks. Update the interpreter, Edge and Windows through their supported channels.
2. Run `python -m pip check`, `python -m unittest -v` and `npm test`. The browser suite uses synthetic users, a temporary database and a fresh staff sign-in. Do not point tests at pilot data.
3. Run `python server.py security-status` locally. Investigate unexpected errors or sustained denials. Review any staff accounts missing MFA or passkeys before restoring access. Counters are local and cleared after 30 days. Keep reports with small counts private.
4. Verify the latest snapshot using [RECOVERY.md](RECOVERY.md). Store the recovery key separately offline. The owner-only key file on the app machine is still accessible to its Windows account. A local backup alone does not cover loss of the device.
5. If an incident is suspected, stop intake, preserve protected evidence and restrict access. Revoke affected staff roles and sessions, review account recovery and reconcile changes after the backup before restarting. Do not paste private records into tickets or public Git history.

## Remaining release gates

- Independent security and privacy assessment, clinical review, trained moderation coverage and escalation procedures. Age and experience remain self-declared.
- An approved hosting design with TLS, encrypted volumes, isolated service identities, managed staff devices, centralized limits and external tamper-resistant audit monitoring. Existing throttling and audit triggers are local controls.
- A separate-device recovery drill, tested credential rotation and retention enforcement across all copies. Local administrators and the running service can read content. Chat lacks end-to-end encryption.
- Multi-hour capacity testing beyond the local 24-account exercises, physical-device and assistive-technology testing, multilingual safety evaluation and disclosure review for aggregate metrics. No live provider validation or public rollout is included.

## Schema 7 additions

- Additive `migration7.sql` preserves all existing v6 accounts, messages, entries, audit triggers, MFA seeds, passkeys, and helper clearances inside the existing locked snapshot + transactional upgrade flow (`vault.verify()` enforced before and after).
- Submitting a helper application never grants `eligible_helpers` clearance automatically; human approval via operator CLI or passkey-verified admin action (`admin-mentor-review`, self-approval blocked) is required.
- Unified search (`journey.search_all`) enforces server-side ACLs: private notes, drafts, withdrawn stories, *My Journey* goals/logs, and other users' direct messages are never returned.
- `phone_preview.py` refuses to open `waynexora.db`, runs strictly against an ephemeral fictional temp database, gates access behind a 6-character pairing code, optionally locks to one phone IPv4, disables external AI, auto-expires, and wipes the temp database on exit.
- `portable.py` accepts schema versions 2–7; `vault.reset_privileges()` resets live mentor availability and active bookings alongside staff keys, helper clearance, and sessions on restore.
