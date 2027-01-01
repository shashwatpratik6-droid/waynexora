# Waynexora

A local student peer support pilot for adults. Use fictional details only. No live safety team, emergency response, clinical care, university affiliation or public deployment. See [design decisions and provisional benchmark sources](PLAN.md).

## Run on Windows

Use Python 3.13 (tested with 3.13.15). The Windows runtime uses two pinned dependencies, PyOTP and pywin32. Open PowerShell.

```powershell
Set-Location D:\Waynexora
python -m venv .venv
$env:Path = "$PWD\.venv\Scripts;" + $env:Path
python -m pip install -r requirements.txt
python server.py
```

Open http://127.0.0.1:8000 using this exact host. Stop with Ctrl+C. On subsequent runs use .\.venv\Scripts\python.exe server.py or run the Path command above first. Use a second browser profile for another student. Sessions last eight hours. Sign out on shared devices and close all tabs.

## Sign-in and recovery

- Choose a unique passphrase of 15–128 characters. Save the generated Peer alias with the passphrase in a password manager. Store the one-time recovery code separately offline. It is shown once. Users from the previous version can choose Sign in → Use an older sign-in key and set a passphrase in My space → Account security. The old key then stops working.
- Sign in → Recover account accepts that recovery code and a new passphrase. Recovery, passphrase changes and code replacement invalidate the previous code, close existing sessions and issue a fresh code. Save it before leaving the page. You can also revoke other sessions without changing credentials. Account security shows recent events in UTC. Deletion requires reauthentication.
- For two-step sign-in use Account security → Enable two-step sign-in. Save a secure offline backup of the setup key and add it manually to a time-based authenticator app. Confirm with a six-digit code within ten minutes. An accepted code cannot be used again. Use a fresh code for sensitive actions. When enabled, an authenticator is required for recovery too. There is no email, support override or bypass if all factors are lost. Staff tools require an enrolled authenticator as well as a role.
- Passphrases use [scrypt](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) with random 16-byte salts, N=131072, r=8, p=1. Sessions and [saved recovery codes](https://pages.nist.gov/800-63-4/sp800-63b.html) use 32 random bytes each with SHA-256 verifiers. Authentication attempt counters persist for a minute. A local basic password denylist does not replace a breached-password screening service.

The server reads process environment variables directly. See .env.example. No dotenv loader. For another port, set $env:PORT='8123' before starting. Keep the loopback binding. ORIGIN must match the browser origin, without a trailing slash. HTTPS origins set Secure cookies but this development server does not terminate TLS.

## Try the journeys

1. Write a fictional note. Leave it private. Check My space to edit or delete. A community submission requires explicit consent. The institution field stays private. A story has additional reflection and boundary fields. Its guide permission is separate.
2. Join a topic in Communities. Send a post for review. A separate moderator must approve it before it appears. Search within a topic, react, reply or report. Reports remove a post from view pending review. Editing requires fresh review. Deleting a parent removes replies.
3. In the second profile, use Find a peer → Offer peer support. Complete orientation and opt in. The listing lasts an hour and ends on sign-out or withdrawal. Use identical topic and goal selections in the first profile. Request a chat. Open Chat in the second profile to accept. Server-sent events deliver requests, messages and connection changes. The server rechecks access on each wake-up, including ten-second heartbeats. Each live snapshot includes the last 50 messages per accepted chat. Earlier messages load in authorized pages. Drafts remain in memory during incoming messages. Refresh is a fallback. This single-process pilot caps concurrent streams at 32. Declining, blocking or withdrawing closes the pair permanently in this pilot. No simulated responses.
4. Try Guide without a key. Matching uses exact topic, approved stories and separate author permission. The guide quotes the What helped excerpt with its source ID. A local rule selects a question by support goal. The typed reflection is checked locally for risk terms and discarded. It is not used for semantic ranking.
5. Submit feedback. Saving again replaces the account response. Reasons stay out of analytics. Opting in schedules one optional My space check-in after seven days. Uncheck the preference and save to withdraw. No outreach runs.

## Operator workflow

Create a separate test account, copy its full alias from My space and replace the example below. Only trusted machine operators should have filesystem access. Enroll the operator account in two-step sign-in. Refresh the browser after a role change.

```powershell
python server.py role "Peer EXAMPLE" moderator
python server.py role "Peer EXAMPLE" admin
python server.py role "Peer EXAMPLE" member
python server.py metrics
python server.py backup
# Example only. Use an actual snapshot name and a new, unused destination.
python server.py restore .\waynexora.db.TIMESTAMP.dpapi.bak .\restored.db
```

Moderators use Review for pending submissions, reports and appeals. They cannot approve their own content. Reject personal identifiers, harassment, graphic material, unsafe advice and solicitations. Never copy case details into external tools. Urgent entries cannot be approved. Escalate serious reports to an admin, who must review urgent cases. Admins can suspend or restore reported members, toggle the optional support line, review the latest 50 audit events and export aggregate JSON. Only the reported message is shown to reviewers. A rejected author can appeal via My space and resubmit an edited entry. Staff should record the decision and communicate separately under an approved protocol before any real pilot. The queue has no paging or external alerts.

If danger is immediate, direct the person to local emergency services. In India the [Ministry of Home Affairs](https://mha.gov.in/nirbhayaerss-section) lists 112. [Tele-MANAS](https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=2321522&lang=1&reg=1) lists 14416 for mental health support. Outside India use local resources. Reverify before a pilot and when changing regions. No response is guaranteed. A keyword match may miss danger or flag benign text. Staff must not rely on it.

## Privacy, migration and retention

- Local SQLite stores plaintext posts and chats. [Windows DPAPI](https://learn.microsoft.com/en-us/windows/win32/api/dpapi/nf-dpapi-cryptprotectdata) protects authenticator seeds and new backups under the running Windows account. These protections do not isolate data from code running as that account. Use the same Windows profile and machine for restoration. Private entries are excluded from shared feeds, moderator views and model input. Device administrators can read the database. Messages are not end-to-end encrypted. No routine HTTP request logs, remote analytics, fonts or CDNs. Use encrypted storage and restrict file access.
- Credential and session values are random and stored as hashes. State changes require JSON, the custom header and exact Origin. Signed-in writes also require a session-bound header. Cookies use HttpOnly and SameSite Strict. Review [OWASP session](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) and [CSRF](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) guidance before replacing this local service. General message limits reset on restart.
- New installs create waynexora.db automatically. Stop the old server and copy any existing database and sidecars to protected storage **before** running any new command. The version-zero baseline, migration.sql, migration2.sql and migration3.sql run in order using SQLite user_version. The original version-zero prototype lacked recoverable credentials. Its old sessions cannot sign in after migration. Prefer a fresh database for testing. Do not migrate real data. Legacy community content returns to review and listings reset. Restore by stopping the server, pointing WAYNEXORA_DB at a separate restored copy and running the matching code version. Check integrity and reapply deletions before reuse.
- The backup command encrypts an online SQLite snapshot beside the database. The restore command checks integrity and foreign keys, clears sessions and listings, and refuses to overwrite any existing file. Prior snapshots can revive old credentials or removed records. Reconcile those changes before returning to service. Protect or move backups off the development device. My space → Delete account removes the active account, its content, votes, sessions, events and related conversations by cascade. Old backups, independently written replies elsewhere, pseudonymous audit records and visit counts can remain. No secure physical erasure guarantee. Pilot policy requires operator deletion of snapshots within 30 days and all remaining test data within 30 days of pilot end. Startup and hourly maintenance clear expired sessions, stale enrollments, old throttling counters, 30-day security history and visits, plus messages in chats closed for at least 30 days. The remaining retention policy, backup deletion and final pilot purge are manual.
- The 30-day browser cookie estimates unique visits. The dashboard counts distinct accounts reaching each step independently, including ever reporting helpful feedback. Return means an active day at least seven UTC calendar days after onboarding. These are reach counts with different denominators, not a sequential conversion rate. Counts below five are suppressed or omitted. No free text or aliases go into exports. Small-cell rules alone cannot prevent inference across repeated exports. Restrict access.
- Optional third party is OpenAI via [Chat Completions](https://platform.openai.com/docs/api-reference/chat/create). Leave OPENAI_API_KEY unset unless authorized for costs and processing. With a key and explicit per-use consent, the server sends topic, goal, up to three authorized excerpts with IDs and fixed prompts. Only an index into three reviewed questions is accepted. Invalid output or timeout falls back locally. store=false does not guarantee zero provider retention. Review contractual terms and data handling first. No live provider request is required for testing.

## Verification

```powershell
python -m compileall -q server.py identity.py vault.py test_server.py
python -m unittest -v
node --check static/app.js
node --check static/art.js
npm ci --ignore-scripts
npm test
```

Node 24 and Microsoft Edge are only needed for browser checks. Locked Playwright Core and axe-core run against synthetic temporary data on port 8321. Leave that port free. Tests include cross-account denial, consent, stale review, safety escalation, chat limits, blocking, deletion, backup integrity, model payload with a mock, keyboard focus, escaped HTML, widths of 390 and 1440 pixels, and two browser contexts, recovery, MFA replay rejection, history authorization, encrypted backup restore and check-in retention. No bundling step. The visual is static canvas with a CSS background fallback, so there is no animation to pause.

## Release checklist

- [x] Local pseudonymous access, writing, reviewed sharing, topic groups, matching, real-time chat, offline recovery, authenticator checks, moderation, feedback, retention counts and aggregate export.
- [x] Demo only — fictional examples, self-declared age and experience, a short training check, keyword triage and optional AI question selection tested with a mock.
- [ ] Keep public deployment disabled. Assign trained staff, safeguarding leads, escalation contacts, independent appeals review and response expectations. Complete clinical, privacy, legal and security reviews. Verify campus identity, KIT name and outreach authorization. No quantitative validation yet.
- [ ] Replace the loopback HTTP server with a hardened service, independently reviewed identity and recovery controls, stronger age and helper verification, phishing-resistant staff authentication, distributed quotas, encrypted database storage, complete lifecycle automation, disaster recovery exercises and protected audit storage. Add feed pagination and concurrency testing.
- [ ] Complete abuse and multilingual safety evaluation, live provider validation under authorized budget, assistive technology and physical-device testing, WCAG 2.2 AA review, cohort disclosure analysis and consented follow-up operations.
