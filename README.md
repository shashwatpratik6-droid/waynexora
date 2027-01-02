# Waynexora (Schema 7)

A local, privacy-first human experience and peer-support platform for students aged 18+. Use fictional details only during testing. No live safety team, emergency response, clinical care, university affiliation, paid APIs, or public deployment. See [competitive comparison & architecture](PLAN.md) and [security review](SECURITY.md).

## What's included in Schema 7

- **Problem Solver Homepage & Matching:** *"Someone has been where you are."*, 4-intent picker, *"What's on your mind?"* intake with 12 broad areas, 650-character live counter, 3 support styles, explainable local recommendation scorer (zero paid AI), and 5 clearly labeled **fake sample** journeys with accessible modals.
- **7-Step Conversational Onboarding:** Explorable before signup; searchable 30+ interests, 29 challenge categories, participation mode, language, availability, avoid-topics, and personalised summary.
- **Discord-Style Groups Workspace:** 27 editable starter groups (including `Exam Stress and Preparation` with 15 channels), icon rail, categorised channel sidebar (collapsible drawer on mobile), rules/welcome/mentor-support channels, join/leave/mute/unread/mark-read, bookmarks, pinned posts, and group request workflow.
- **Experience Library & Structured Stories:** Optional 15-field story creator (draft, preview, submit for review, withdraw, bookmark), *"View journey"* modal, and clear separation between approved student stories and fake sample examples.
- **Mentors & Free Text-Session Scheduling:** Helper application with orientation checklist + safety check, **human approval required** (no auto-badges), mentor discovery filters, availability slots, and free text-session booking lifecycle with private feedback.
- **My Journey (Private Progress Tracking):** Personal goals with visual progress bars, optional mood check-ins (non-clinical), timeline entries (*what helped / didn't help / next step*), and JSON export.
- **Real-Time Chat, Unified Search, Notifications & Feedback:** SSE live updates with auto-reconnect, message edit/delete/reply-to/reactions, client idempotency keys, draft preservation, unified ACL-safe search, notification center with quiet hours, and 10-question validation feedback.
- **Dark / Light / System Theme & Mobile Bottom Nav:** Obsidian-violet dark mode default, accessible light mode, system default, 5-tab mobile bottom navigation (`Home`, `Groups`, `Chat`, `Explore`, `My space`), safe-area insets, and tested across 15 viewports (`320px`–`1920px`).
- **Passkey-Protected Admin & Moderator Dashboard:** Moderation queue, reports/appeals, helper applications, group/channel creation & requests, announcements/resources/guidelines, real aggregate analytics with `<5` small-cell suppression, append-only audit log, and backup/DB health metadata.
- **Isolated Wi-Fi Phone Testing:** Opt-in `Start Phone Testing.cmd` / `phone_preview.py` using a temporary fictional database, pairing code, optional phone IP lock, auto-expiry, and zero access to your real `waynexora.db`.

## Run on Windows (existing DB stays untouched until you start server.py)

Back up your existing `waynexora.db` before upgrading from Schema 6 to Schema 7. When `server.py` starts against an older versioned database, it automatically saves a `.dpapi.bak` snapshot, applies `migration7.sql` inside one writer transaction, and runs `vault.verify()`.

```powershell
Set-Location D:\Waynexora
$env:ORIGIN = "http://localhost:8000"
.\.venv\Scripts\python.exe server.py
```

## Local Wi-Fi Phone Testing (Fictional Data Only)

Double-click `Start Phone Testing.cmd` (or run `.\.venv\Scripts\python.exe phone_preview.py`). It detects your active Wi-Fi IPv4, seeds a **temporary fictional database**, prints a 6-character pairing code and optional Windows Firewall allow/remove commands, disables external AI, and deletes the temporary DB on exit. Never enter real passwords over unencrypted local HTTP.

Open http://localhost:8000 using this exact host. Set ORIGIN in each PowerShell window, including the one for operator commands. Without ORIGIN the app retains the older http://127.0.0.1:8000 address for members. Staff passkeys need localhost or a configured HTTPS domain. Switching host requires signing in again. Stop with Ctrl+C. On subsequent runs use .\.venv\Scripts\python.exe server.py or run the Path command above first. Use a second browser profile for another student. Sessions expire after eight hours at most. Inactivity ends member sessions after 30 minutes and staff sessions after 15. Merely watching live updates does not count as activity. Sign out on shared devices and close all tabs.

## Sign-in and recovery

- Choose a unique passphrase of 15–128 characters. Save the generated Peer alias with the passphrase in a password manager. Store the one-time recovery code separately offline. It is shown once. Users from the previous version can choose Sign in → Use an older sign-in key and set a passphrase in My space → Account security. The old key then stops working.
- Sign in → Recover account accepts that recovery code and a new passphrase. Recovery, passphrase changes and code replacement invalidate the previous code, close existing sessions and issue a fresh code. Save it before leaving the page. You can also revoke other sessions without changing credentials. Account security shows recent events in UTC. Deletion requires reauthentication.
- For two-step sign-in use Account security → Enable two-step sign-in. Save a secure offline backup of the setup key and add it manually to a time-based authenticator app. Confirm with a six-digit code within ten minutes. An accepted code cannot be used again. Use a fresh code for sensitive actions. When enabled, an authenticator is required for recovery too. There is no email, support override or bypass if all factors are lost. Staff tools also require a registered passkey and an operator-assigned role.
- Passphrases use [scrypt](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) with random 16-byte salts, N=131072, r=8, p=1. Sessions and [saved recovery codes](https://pages.nist.gov/800-63-4/sp800-63b.html) use 32 random bytes each with SHA-256 verifiers. Authentication attempt counters persist for a minute. A local basic password denylist does not replace a breached-password screening service.

The server reads process environment variables directly. See .env.example. No dotenv loader. For another port, set $env:PORT='8123' and $env:ORIGIN='http://localhost:8123' before starting. Keep the loopback binding. ORIGIN must match the browser origin, without a trailing slash. HTTPS origins set Secure cookies but this development server does not terminate TLS.

## Try the journeys

1. Write a fictional note. Leave it private. Check My space to edit or delete. A community submission requires explicit consent. The institution field stays private. A story has additional reflection and boundary fields. Its guide permission is separate.
2. Join a topic in Communities. Send a post for review. A separate moderator must approve it before it appears. Search within a topic, react, reply or report. Reports remove a post from view pending review. Editing requires fresh review. Deleting a parent removes replies.
3. In the second profile, get operator approval using the steps below, then reload and use Find a peer → Offer peer support. Complete orientation and opt in. The listing lasts an hour and ends on sign-out or withdrawal. Use identical topic and goal selections in the first profile. Request a chat. Open Chat in the second profile to accept. Server-sent events deliver requests, messages and connection changes. The server rechecks access on each wake-up, including ten-second heartbeats. Each live snapshot includes the last 50 messages per accepted chat. Earlier messages load in authorized pages. Drafts remain in memory during incoming messages. Refresh is a fallback. This single-process pilot caps concurrent streams at 32, with four per account. If live updates disconnect, close extra tabs and use Refresh. Declining, blocking or withdrawing closes the pair permanently in this pilot. No simulated responses.
4. Try Guide without a key. Matching uses exact topic, approved stories and separate author permission. The guide quotes the What helped excerpt with its source ID. A local rule selects a question by support goal. The typed reflection is checked locally for risk terms and discarded. It is not used for semantic ranking.
5. Submit feedback. Saving again replaces the account response. Reasons stay out of analytics. Opting in schedules one optional My space check-in after seven days. Uncheck the preference and save to withdraw. No outreach runs.

## [Portable backups and disaster recovery](RECOVERY.md)

Configure a separate offline recovery key once per database. After setup the service creates daily .wnx snapshots while running. Store copies away from this machine and keep the recovery key separately. The linked guide covers conversion of previous snapshots, verification and restoration on another Windows device.

## Operator workflow

Only trusted machine operators should have filesystem access. Use separate synthetic accounts for helper and staff exercises. Get the full alias from My space. Always confirm the intended person and alias before granting access.

### Helper approval

Before approving a real helper, an authorized operator must confirm adulthood and completion of privacy, boundaries, reporting and escalation training under a reviewed process. The flag records an operator decision, not proof of the person's age or experience. Use fictional checks in this demo. Do not put identification documents in the app.

```powershell
python server.py helper approve "Peer EXAMPLE" --adult-and-training-verified
python server.py helper revoke "Peer EXAMPLE"
```

Use one command at a time. Approval lasts 90 days. A helper must still complete the in-app question and opt in for each one-hour listing. Renew before expiry to preserve chat access. Expiry immediately pauses messages. Cleanup, revocation or suspension closes affected chats.

### Staff access

Enable two-step sign-in under Account security while still a member. Select Add a review passkey, enter your passphrase and a new authenticator code, then confirm on your device. Use an up-to-date browser with WebAuthn JSON support. Choose the least privileged role below. Role changes end all sessions. Sign in again and open Review to verify with the passkey. Review access lasts up to 15 minutes.

For a lost passkey, verify identity independently, change the role to member, then run `python server.py reset-passkey "Peer EXAMPLE"`. This ends sessions. Enroll a new passkey and obtain new approval. Existing staff without a passkey can skip the reset command after demotion. A recovery code cannot unlock the review queue.

```powershell
python server.py role "Peer EXAMPLE" moderator
python server.py role "Peer EXAMPLE" admin
python server.py role "Peer EXAMPLE" member
python server.py metrics
python server.py security-status
python server.py backup  # portable after setup
python server.py local-backup  # Windows-bound
# Local-only example. Use an actual snapshot name and a new, unused destination.
python server.py restore .\waynexora.db.TIMESTAMP.dpapi.bak .\restored.db
```

Moderators use Review for pending submissions, reports and appeals. They cannot approve their own content. Reject personal identifiers, harassment, graphic material, unsafe advice and solicitations. Never copy case details into external tools. Urgent entries cannot be approved. Escalate serious reports to an admin, who must review urgent cases. Admins can suspend or restore reported members, toggle the optional support line, review the latest 50 audit events and export aggregate JSON. Only the reported message is shown to reviewers. A rejected author can appeal via My space and resubmit an edited entry. Staff should record the decision and communicate separately under an approved protocol before any real pilot. Each page shows up to ten open cases and ten pending entries, with urgent items first in each list. Decisions return to the first page. Recheck it as new cases arrive. There are no external alerts.

If danger is immediate, direct the person to local emergency services. In India the [Ministry of Home Affairs](https://mha.gov.in/nirbhayaerss-section) lists 112. [Tele-MANAS](https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=2321522&lang=1&reg=1) lists 14416 for mental health support. Outside India use local resources. Reverify before a pilot and when changing regions. No response is guaranteed. A keyword match may miss danger or flag benign text. Staff must not rely on it.

## Privacy, migration and retention

- [SQLCipher](https://www.zetetic.net/sqlcipher/sqlcipher-api/) encrypts the full database, including messages, posts, accounts, analytics and audit data. Each database uses its own random 32-byte key. [Windows DPAPI](https://learn.microsoft.com/en-us/windows/win32/api/dpapi/nf-dpapi-cryptprotectdata) protects the separate .key file, authenticator seeds and local-only backups under the running Windows account. These protections do not isolate data from code running as that account. Only .dpapi.bak restoration requires the source profile. Private entries are excluded from shared feeds, moderator views and model input. Device administrators can read the database. Messages are not end-to-end encrypted. No routine HTTP request logs, remote analytics, fonts or CDNs. Use encrypted storage and restrict file access.
- Credential and session values are random and stored as hashes. State changes require JSON, the custom header and exact Origin. Signed-in writes also require a session-bound header. Cookies use HttpOnly and SameSite Strict. Review [OWASP session](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) and [CSRF](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) guidance before replacing this local service. Database-backed quotas cover messaging, requests, posts, reports and guide requests across restarts. The extra process-wide limits still reset on restart.
- New installs create waynexora.db and waynexora.db.key together. Keep both under the same Windows profile. A missing key blocks startup. Never delete or regenerate the key to troubleshoot. A portable .wnx snapshot and its external recovery file can restore access even after loss of the original host.
- **Upgrade from plaintext v3**. Stop all processes using the database. Run `python server.py migrate-encryption` once with the same Windows account and WAYNEXORA_DB setting. The command rejects SQLite sidecars and existing key files, saves a DPAPI snapshot, checks an encrypted export against every table and replaces the original only after verification. It then applies migration4.sql and migration5.sql. Startup will never silently open a legacy plaintext database. If interrupted, preserve the database, key, protected snapshot and staging files. Restore to a fresh path and inspect it before switching. Historical plaintext disk blocks, cloud copies and volume snapshots can survive replacement. Use volume encryption and a reviewed disposal policy.
- To restore a .dpapi.bak, run the command above with a fresh destination. Set $env:WAYNEXORA_DB to the restored path before running the server. Old protected backups are imported through memory into an encrypted file. Verify content and reconcile removals before allowing access. The SQLite journal must stay in DELETE mode for online backups.
- The local-backup command encrypts an online SQLite snapshot beside the database. The restore command checks integrity and foreign keys, clears sessions, listings, helper approvals, staff roles and passkey registrations, and refuses to overwrite any existing file. Prior snapshots can revive old credentials or removed records. Reconcile those changes before returning to service. Protect or move backups off the development device. My space → Delete account removes the active account, its content, votes, sessions, events and related conversations by cascade. Old backups, independently written replies elsewhere, pseudonymous audit records and visit counts can remain. No secure physical erasure guarantee. Pilot policy requires operator deletion of snapshots within 30 days and all remaining test data within 30 days of pilot end. Startup and hourly maintenance clear expired sessions, stale enrollments, old throttling counters, 30-day security history and visits, plus messages in chats closed for at least 30 days. Manual archives, off-device copies and final pilot purge remain operator duties.
- The 30-day browser cookie estimates unique visits. The dashboard counts distinct accounts reaching each step independently, including ever reporting helpful feedback. Return means an active day at least seven UTC calendar days after onboarding. These are reach counts with different denominators, not a sequential conversion rate. Counts below five are suppressed or omitted. No free text or aliases go into exports. Small-cell rules alone cannot prevent inference across repeated exports. Restrict access.
- Optional third party is OpenAI via [Chat Completions](https://platform.openai.com/docs/api-reference/chat/create). Keep WAYNEXORA_ALLOW_AI=0 and OPENAI_API_KEY unset unless authorized for costs and processing. With WAYNEXORA_ALLOW_AI=1, a key and explicit per-use consent, the server sends topic, goal, up to three authorized excerpts with IDs and fixed prompts. Only an index into three reviewed questions is accepted. Invalid output or timeout falls back locally. store=false does not guarantee zero provider retention. Review contractual terms and data handling first. No live provider request is required for testing.

## Verification

```powershell
python -m compileall -q server.py identity.py staff_keys.py portable.py vault.py load_check.py live_check.py
python -m unittest -v
python load_check.py  # 24 synthetic accounts for one minute
python live_check.py  # 12 simultaneous conversations, about two minutes
# The intentional wrong-key test may emit SQLCipher page authentication errors.
node --check static/app.js
node --check static/art.js
npm ci --ignore-scripts
npm test
```

Node 24 and Microsoft Edge are only needed for browser checks. Locked Playwright Core and axe-core run against synthetic temporary data on port 8321. Leave that port free. Tests include cross-account denial, consent, stale review, safety escalation, chat limits, blocking, deletion, backup integrity, model payload with a mock, keyboard focus, escaped HTML, 12 viewport sizes from 320 to 1440 pixels including landscape layouts, touch emulation, menu navigation, long unbroken messages, recovery, a virtual authenticator, paged review, MFA replay rejection, history authorization, encrypted backup restore and check-in retention. No bundling step. The visual is static canvas with a CSS background fallback, so there is no animation to pause.

## Mobile checks

On phones, open Menu for the main sections. Signed-in students can go straight to Chat or My space from the header. Choose Community in the editor to see sharing options. Switching back to Private clears those choices. The guidelines expand inside the sign-up form so readers can check them without losing what they entered.

The browser suite checks for horizontal overflow, clipped controls, small buttons and form text, and runs accessibility scans. It uses Edge on the local computer. Physical iOS and Android checks with on-screen keyboards and assistive technology are still needed. Keep the server bound to loopback.

## Release checklist

- [x] Portable encrypted backups, profile-independent recovery test with simulated destination key protection, daily snapshots, and a loopback-only Waitress service with bounded connections, worker threads, request sizes and timeouts. The service test covers 160 requests across 16 isolated synthetic sessions.

- [x] Whole-database encryption, protected restore, durable action limits, append-only audit triggers, ten-item community and reply pages and a threaded write test. Audit triggers guard against ordinary edits. A privileged operator can still change the schema or replace files.

- [x] Local pseudonymous access, writing, reviewed sharing, topic groups, matching, real-time chat, offline recovery, authenticator checks, moderation, feedback, retention counts and aggregate export.
- [x] Staff passkey verification, time-limited operator approval for helpers, paged moderation and a mixed HTTP load check and 24 simultaneous live streams.
- [x] [Recovery-key rotation and restore checks](RECOVERY.md#rotate-the-portable-recovery-key), automatic migration backup and rollback on failed validation.
- [x] Demo only — fictional examples, self-declared age and experience, a short training check, keyword triage and optional AI question selection tested with a mock.
- [ ] Keep public deployment disabled. Assign trained staff, safeguarding leads, escalation contacts, independent appeals review and response expectations. Complete clinical, privacy, legal and security reviews. Verify campus identity, KIT name and outreach authorization. No quantitative validation yet.
- [ ] Arrange independent review of authentication and recovery, validated age and helper verification, staff authenticator and recovery policy, distributed quotas, automated lifecycle enforcement, an off-host restore exercise on a separate physical machine and external audit storage. Test multi-hour workloads with representative data sizes and real network interruptions.
- [ ] Complete abuse and multilingual safety evaluation, live provider validation under authorized budget, assistive technology and physical-device testing, WCAG 2.2 AA review, cohort disclosure analysis and consented follow-up operations.
