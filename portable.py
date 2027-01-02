"""Operator-only, authenticated, cross-profile SQLCipher snapshots."""

import argparse
import os
import secrets
import tempfile
import time
from contextlib import closing
from pathlib import Path
import win32api
import win32file
import win32security
import win32con
import pywintypes
from cryptography.fernet import Fernet, InvalidToken
import vault

FORMAT = b"Waynexora portable v1\x00"
MAX_BYTES = 128 * 1024 * 1024
DAY = 86400


def new_secret(path):
    """Create a new external recovery file with a protected, owner-only DACL."""
    path = Path(path).resolve()
    if path.suffix.lower() != ".key" or path.is_relative_to(
        Path(__file__).resolve().parent
    ):
        raise ValueError("Choose a .key file outside the source directory")
    path.parent.mkdir(parents=True, exist_ok=True)
    token = win32security.OpenProcessToken(
        win32api.GetCurrentProcess(), win32con.TOKEN_QUERY
    )
    sid = win32security.ConvertSidToStringSid(
        win32security.GetTokenInformation(token, win32security.TokenUser)[0]
    )
    attr = pywintypes.SECURITY_ATTRIBUTES()
    attr.SECURITY_DESCRIPTOR = (
        win32security.ConvertStringSecurityDescriptorToSecurityDescriptor(
            f"D:P(A;;FA;;;{sid})", win32security.SDDL_REVISION_1
        )
    )
    handle = win32file.CreateFile(
        str(path),
        win32con.GENERIC_WRITE,
        0,
        attr,
        win32con.CREATE_NEW,
        win32con.FILE_ATTRIBUTE_NORMAL,
        None,
    )
    try:
        secret = Fernet.generate_key()
        win32file.WriteFile(handle, secret)
        win32file.FlushFileBuffers(handle)
    finally:
        handle.Close()
    if path.read_bytes() != secret:
        raise OSError("Recovery key write failed")
    return secret


def config(db):
    return Path(str(db) + ".portable.key")


def setup(db, path):
    if config(db).exists():
        raise FileExistsError("Recovery is already configured")
    with closing(vault.connect(db)) as c:
        vault.verify(c)
    secret = new_secret(path)
    vault.save_new(config(db), vault.protect(secret))
    if vault.reveal(config(db).read_bytes()) != secret:
        raise ValueError("Key verification failed")


def check_db(c):
    vault.verify(c)
    version = c.execute("pragma user_version").fetchone()[0]
    if version not in (2, 3, 4, 5, 6):
        raise ValueError("Unsupported schema")
    c.execute("select id,alias from users limit 0")
    return version


def export(c, path, key):
    """Copy under a new random database key without plaintext disk staging."""
    c.execute(f"""attach database ? as portable key "x'{key.hex()}'" """, (str(path),))
    try:
        c.execute("begin immediate")
        version = check_db(c)
        c.execute("select sqlcipher_export('portable')").fetchall()
        c.execute(f"pragma portable.user_version={version}")
        for row in c.execute("select name from main.sqlite_master where type='table'"):
            name = '"' + row[0].replace('"', '""') + '"'
            if (
                c.execute(f"select count(*) from main.{name}").fetchone()[0]
                != c.execute(f"select count(*) from portable.{name}").fetchone()[0]
            ):
                raise ValueError("Incomplete snapshot")
        c.commit()
    finally:
        c.rollback()
        c.execute("detach database portable")


def prepare(c, restoring):
    version = check_db(c)
    with c:
        c.execute("delete from sessions")
        c.execute("update users set helper=0,until_at=0")
        if version >= 3:
            c.execute("delete from enrollment")
            for uid, seed in c.execute(
                "select id,totp from users where totp is not null"
            ).fetchall():
                if restoring:
                    wrapped = vault.protect(seed)
                    if vault.reveal(wrapped) != seed:
                        raise ValueError("Authenticator restore failed")
                else:
                    wrapped = vault.reveal(seed)
                c.execute("update users set totp=? where id=?", (wrapped, uid))
        if restoring:
            vault.reset_privileges(c, version)
            c.execute(
                "insert into audit(actor,action,target) values('operator','portable restore','database')"
            )
    vault.verify(c)


def unpack(path, secret):
    if path.stat().st_size > MAX_BYTES * 2:
        raise ValueError("Archive too large")
    token = path.read_bytes()
    raw = Fernet(secret).decrypt(token)
    if not raw.startswith(FORMAT):
        raise ValueError("Unknown format")
    payload = raw[len(FORMAT) :]
    if not 32 < len(payload) <= MAX_BYTES + 32 or payload[32:].startswith(vault.HEADER):
        raise ValueError("Invalid database payload")
    return payload[:32], payload[32:]


def archive(db, dest, secret):
    dest = Path(dest)
    if dest.exists() or dest.suffix != ".wnx":
        raise ValueError("Choose a new .wnx file")
    if Path(db).stat().st_size > MAX_BYTES:
        raise ValueError("Database exceeds portable pilot limit")
    with tempfile.TemporaryDirectory(dir=dest.parent) as td:
        snapshot = Path(td) / "snapshot.db"
        key = secrets.token_bytes(32)
        with closing(vault.connect(db)) as original:
            export(original, snapshot, key)
        with closing(vault.unlock(snapshot, key)) as copy:
            prepare(copy, False)
        raw = snapshot.read_bytes()
        staged = Path(td) / "staged.wnx"
        vault.save_new(staged, Fernet(secret).encrypt(FORMAT + key + raw))
        if unpack(staged, secret) != (key, raw):
            raise ValueError("Backup verification failed")
        staged.rename(dest)
    return dest


def restore(source, target, key_path):
    target = Path(target)
    protected = vault.keyfile(target)
    if target.suffix != ".db" or target.exists() or protected.exists():
        raise ValueError("Use an unused .db path")
    vault.assert_offline(target)
    key, raw = unpack(Path(source), Path(key_path).read_bytes())
    with tempfile.TemporaryDirectory(dir=target.parent) as td:
        snapshot = Path(td) / "snapshot.db"
        staged = Path(td) / "destination.db"
        vault.save_new(snapshot, raw)
        fresh = secrets.token_bytes(32)
        with closing(vault.unlock(snapshot, key)) as c:
            export(c, staged, fresh)
        with closing(vault.unlock(staged, fresh)) as c:
            prepare(c, True)
        sealed = vault.protect(fresh)
        with closing(vault.unlock(staged, vault.reveal(sealed))) as c:
            check_db(c)
        vault.save_new(protected, sealed)
        try:
            staged.rename(target)
        except OSError:
            if not target.exists() and protected.read_bytes() == sealed:
                protected.unlink()
            raise
    return target


def drill(source, key_path):
    with tempfile.TemporaryDirectory() as td:
        restored = restore(source, Path(td) / "drill.db", key_path)
        with closing(vault.connect(restored)) as c:
            check_db(c)
            if c.execute("select count(*) from sessions").fetchone()[0]:
                raise ValueError("Active sessions in restore")
    return "Verified encrypted restore and database integrity"


def daily(db):
    """Only manage dated snapshots from this exact database and recovery key."""
    if not config(db).is_file():
        return
    secret = vault.reveal(config(db).read_bytes())
    root = Path(str(db) + ".snapshots")
    root.mkdir(exist_ok=True)
    if root.is_symlink() or root.is_junction():
        raise ValueError("Unsafe backup directory")
    day = int(time.time() // DAY)
    dest = root / f"auto-{day}.wnx"
    if dest.exists():
        unpack(dest, secret)
    else:
        archive(db, dest, secret)
    for old in root.glob("auto-*.wnx"):
        ident = old.stem[5:]
        if (
            not ident.isdecimal()
            or int(ident) > day - 30
            or old.is_symlink()
            or not old.is_file()
        ):
            continue
        if old.stat().st_mtime > time.time() - 30 * DAY:
            continue
        try:
            unpack(old, secret)
        except (InvalidToken, ValueError):
            continue
        old.unlink()
    return dest


def cli():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    for name, args in {
        "setup": ["key"],
        "backup": ["file"],
        "restore": ["file", "key", "target"],
        "verify": ["file", "key"],
        "convert": ["legacy", "file"],
        "daily": [],
    }.items():
        cmd = commands.add_parser(name)
        for arg in args:
            cmd.add_argument(arg, type=Path)
    args = parser.parse_args()
    db = Path(
        os.environ.get(
            "WAYNEXORA_DB", Path(__file__).resolve().with_name("waynexora.db")
        )
    )
    if args.action == "setup":
        setup(db, args.key)
        return "Recovery configured. Keep the .key offline separately from backups."
    if args.action == "restore":
        return restore(args.file, args.target, args.key)
    if args.action == "verify":
        return drill(args.file, args.key)
    if not config(db).is_file():
        raise ValueError("Run setup first")
    if args.action == "daily":
        return daily(db)
    secret = vault.reveal(config(db).read_bytes())
    if args.action == "convert":
        with tempfile.TemporaryDirectory() as td:
            old = vault.restore(args.legacy, Path(td) / "old.db")
            return archive(old, args.file, secret)
    return archive(db, args.file, secret)


if __name__ == "__main__":
    try:
        print(cli())
    except InvalidToken:
        raise SystemExit(
            "Backup authentication failed. Check the recovery key and archive."
        )
    except Exception as exc:
        raise SystemExit(
            f"Backup operation failed ({type(exc).__name__}). Check paths, access, schema and available storage."
        )
