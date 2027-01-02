# Waynexora recovery on a new Windows device

A portable restore needs the .wnx archive and its separate recovery .key. Keep the key in an encrypted offline vault or password manager and the archive on separate protected storage. Anyone with both can read private data and authenticator secrets. Loss of both the source profile and the external recovery key prevents recovery.

The operator recovery file is independent of student recovery codes. It contains an exportable secret with an owner-only Windows access list. Treat it as a credential. Never send it through chat, commit it, or put it in a shared folder. Keep its contents intact when transferring to another machine.

## One-time setup on a source device

Use the project virtual environment per README. Run this once per encrypted database, after initialization. Use a new key path outside the project. Do not repeat on an already configured source.

```powershell
$key = "$env:LOCALAPPDATA\Waynexora\Recovery\waynexora-recovery.key"
python portable.py setup $key
python portable.py daily
```

Setup also stores an encrypted working copy beside the database under the current Windows profile. It is safe to move the external key into separate secure custody once a restore drill succeeds. The database .db.key and .db.portable.key files are Windows-bound. Neither is the portable recovery file.

## Back up and verify

```powershell
python server.py backup
# Or choose a new archive name
python portable.py backup .\pilot.wnx
python portable.py verify .\pilot.wnx $key
```

Verification performs a temporary encrypted restore and checks database integrity, foreign keys and session removal. Run it before removing a source profile. To convert a historical DPAPI backup, use the original Windows profile while available.

```powershell
python portable.py convert .\waynexora.db.TIMESTAMP.dpapi.bak .\historical.wnx
python portable.py verify .\historical.wnx $key
```

The original remains unchanged. Local-only DPAPI snapshots are still available with `python server.py local-backup`. They need the source Windows profile for decryption.

## Restore on another Windows device

Install the verified project and pinned dependencies. Keep the app stopped. Transfer the archive and retrieve the external key separately. Use actual accessible paths and a new .db destination.

```powershell
$key = "E:\private\waynexora-recovery.key"
$archive = "F:\backups\pilot.wnx"
python portable.py verify $archive $key
python portable.py restore $archive $key .\restored.db
$env:WAYNEXORA_DB = "$PWD\restored.db"
python server.py metrics
```

Only proceed after each command succeeds. The destination receives a new SQLCipher key protected by its own Windows account. Active authenticator seeds are reprotected for that account. Students keep their existing authenticators. Sessions, incomplete authenticator enrollments, helper listings and approvals, staff roles and registered passkeys are cleared. Verify staff independently, re-enroll their passkeys and grant roles again using the [operator workflow](README.md#operator-workflow). Recheck helpers. Confirm access and reapply deletions, suspensions and credential changes made after the snapshot before letting anyone sign in. Start with `python server.py` using the same database environment setting. Set up a fresh portable key for future backups of this restored database. Keep the old recovery file for retained archives.

## Operations and limits

- The running service checks at startup and hourly for a missing UTC-day snapshot in the database .snapshots directory. To check manually, run `python portable.py daily`. A failed maintenance run emits an error to stderr. Monitoring and independent off-device copies are operator duties.
- Automatic snapshots older than 30 days are removed only after validating their expected name, age and authentication with the current key. Manually created, converted, external and legacy backups require manual retention management.
- The archive uses [Fernet authenticated encryption](https://cryptography.io/en/latest/fernet/) over a separate encrypted SQLCipher export. Fernet exposes creation time. The archive is processed in memory with a 128 MiB database limit. Export can briefly delay writes. Use volume encryption and protect temporary files, backups, keys and process memory.
- If a recovery file is lost while the original profile still works, make a local-only backup, restore it to a new database and configure a fresh recovery key there. After any suspected disclosure, restrict access, treat both credentials and MFA secrets as potentially compromised and follow the incident response process.
