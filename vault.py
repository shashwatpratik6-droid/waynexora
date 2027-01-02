"""Windows user-scoped SQLCipher storage and DPAPI backups."""

from contextlib import closing
from pathlib import Path
import os, secrets, sqlite3, time
from win32crypt import CryptProtectData, CryptUnprotectData
import sqlcipher3 as cipher

HEADER = b"SQLite format 3\x00"
SNAPSHOT = b"Waynexora encrypted snapshot 1\n"


def protect(data):
    return CryptProtectData(data, "Waynexora", None, None, None, 1)


def reveal(data):
    return CryptUnprotectData(data, None, None, None, 1)[1]


def keyfile(path):
    return Path(str(path) + ".key")


def save_new(path, data):
    with path.open("xb") as f:
        f.write(data)
        f.flush()
        os.fsync(f.fileno())


def unlock(path, key):
    if len(key) != 32:
        raise ValueError("Invalid database key")
    c = cipher.connect(str(path), timeout=12)
    try:
        if not c.execute("pragma cipher_version").fetchone():
            raise RuntimeError("SQLCipher is required")
        c.execute(f"""PRAGMA key = "x'{key.hex()}'" """)
        c.execute("select count(*) from sqlite_master").fetchone()
        c.execute("pragma temp_store=MEMORY")
        c.execute("pragma foreign_keys=ON")
        c.execute("pragma secure_delete=ON")
        c.execute("pragma trusted_schema=OFF")
        c.execute("pragma recursive_triggers=ON")
        c.row_factory = cipher.Row
        return c
    except Exception:
        c.close()
        raise


def connect(path):
    db = Path(path)
    if not db.is_file():
        raise FileNotFoundError("Database missing. Run initialization first.")
    return unlock(db, reveal(keyfile(db).read_bytes()))


def verify(c):
    if (
        c.execute("pragma cipher_integrity_check").fetchone()
        or c.execute("pragma integrity_check").fetchone()[0] != "ok"
        or c.execute("pragma foreign_key_check").fetchone()
    ):
        raise ValueError("Database integrity check failed")


def legacy_snapshot(c, path):
    with closing(sqlite3.connect(":memory:")) as memory:
        c.backup(memory)
        raw = memory.serialize()
    save_new(path, protect(raw))
    if reveal(path.read_bytes()) != raw:
        raise ValueError("Snapshot mismatch")


def assert_offline(path):
    if any(Path(str(path) + s).exists() for s in ("-wal", "-shm", "-journal")):
        raise RuntimeError(
            "Resolve SQLite sidecars with the old service before migration"
        )


def migrate(path):
    """Explicit offline conversion. Replace the original only after validating its copy."""
    db = Path(path)
    assert_offline(db)
    with db.open("rb") as f:
        if f.read(16) != HEADER:
            raise ValueError("Expected a legacy database")
    if keyfile(db).exists():
        raise FileExistsError("Key file already present")
    stamp = str(time.time_ns())
    backup_path = Path(str(db) + "." + stamp + ".dpapi.bak")
    target = Path(str(db) + "." + stamp + ".encrypted")
    key = secrets.token_bytes(32)
    with closing(sqlite3.connect(db)) as src:
        if (
            src.execute("pragma integrity_check").fetchone()[0] != "ok"
            or src.execute("pragma foreign_key_check").fetchone()
        ):
            raise ValueError("Check the original database before migrating")
        if not src.execute(
            "select 1 from sqlite_master where type='table' and name='users'"
        ).fetchone():
            raise ValueError("Not a Waynexora database")
        legacy_snapshot(src, backup_path)
    with closing(cipher.connect(str(db))) as src:
        src.execute("pragma temp_store=MEMORY")
        src.execute(
            f"""ATTACH DATABASE ? AS sealed KEY "x'{key.hex()}'" """, (str(target),)
        )
        src.execute("begin immediate")
        src.execute("select sqlcipher_export('sealed')").fetchall()
        version = src.execute("pragma main.user_version").fetchone()[0]
        src.execute(f"pragma sealed.user_version={version}")
        for (name,) in src.execute(
            "select name from main.sqlite_master where type='table'"
        ):
            table = '"' + name.replace('"', '""') + '"'
            if (
                src.execute(f"select count(*) from main.{table}").fetchone()
                != src.execute(f"select count(*) from sealed.{table}").fetchone()
                or src.execute(
                    f"select * from main.{table} except select * from sealed.{table} limit 1"
                ).fetchone()
            ):
                raise ValueError("Export data mismatch")
        src.commit()
    with closing(unlock(target, key)) as check:
        verify(check)
    save_new(keyfile(db), protect(key))
    with closing(unlock(target, reveal(keyfile(db).read_bytes()))) as check:
        verify(check)
    assert_offline(db)
    os.replace(target, db)
    return backup_path


def initialize(path):
    db = Path(path)
    if not db.exists():
        if keyfile(db).exists():
            raise FileNotFoundError(
                "Database missing but key exists. Restore the database."
            )
        assert_offline(db)
        save_new(keyfile(db), protect(secrets.token_bytes(32)))
        with closing(unlock(db, reveal(keyfile(db).read_bytes()))) as c:
            c.execute("pragma user_version=0")
    elif not keyfile(db).is_file():
        raise RuntimeError(
            "No key. Use migrate-encryption for a legacy file or restore a protected backup."
        )
    with closing(connect(db)) as c:
        verify(c)


def backup(c, db):
    c.execute("begin immediate")
    try:
        return locked_snapshot(c, db)
    finally:
        c.rollback()


def locked_snapshot(c, db):
    """Caller holds a writer reservation and has not changed any pages."""
    if (
        not c.in_transaction
        or c.execute("pragma journal_mode").fetchone()[0].lower() != "delete"
    ):
        raise RuntimeError("Snapshots require a locked database in DELETE mode")
    verify(c)
    key = reveal(keyfile(db).read_bytes())
    raw = Path(db).read_bytes()
    if raw.startswith(HEADER):
        raise RuntimeError("Unencrypted database")
    payload = SNAPSHOT + key + raw
    path = Path(str(db) + "." + str(time.time_ns()) + ".dpapi.bak")
    save_new(path, protect(payload))
    if reveal(path.read_bytes()) != payload:
        raise ValueError("Snapshot read-back failed")
    return path


def reset_privileges(c, version):
    # Archived grants may have been revoked since the backup was taken.
    if version >= 6:
        c.execute("delete from helper_clearance")
        c.execute("delete from staff_keys")
    if version >= 7:
        c.execute("update mentor_profiles set available=0")
        c.execute("update sessions_booked set status='cancelled' where status in ('requested','accepted')")
    if version >= 1:
        c.execute("update users set role='member' where role<>'member'")


def restore(source, target):
    target = Path(target)
    if target.exists() or keyfile(target).exists():
        raise FileExistsError(target)
    assert_offline(target)
    data = reveal(Path(source).read_bytes())
    stage = Path(str(target) + "." + str(time.time_ns()) + ".encrypted")
    if data.startswith(SNAPSHOT):
        payload = data[len(SNAPSHOT) :]
        key = payload[:32]
        save_new(stage, payload[32:])
    elif data.startswith(HEADER):
        key = secrets.token_bytes(32)
        with closing(sqlite3.connect(":memory:")) as old, closing(
            unlock(stage, key)
        ) as dest:
            old.deserialize(data)
            dest.execute("pragma foreign_keys=OFF")
            dest.executescript("\n".join(old.iterdump()))
            dest.execute(
                "pragma user_version=%d"
                % old.execute("pragma user_version").fetchone()[0]
            )
    else:
        raise ValueError("Unknown backup")
    with closing(unlock(stage, key)) as c:
        verify(c)
        with c:
            c.execute("delete from sessions")
            reset_privileges(c, c.execute("pragma user_version").fetchone()[0])
            if c.execute("pragma user_version").fetchone()[0] >= 3:
                c.execute("delete from enrollment")
            c.execute("update users set helper=0,until_at=0")
        verify(c)
    save_new(keyfile(target), protect(key))
    stage.rename(target)
    return target
