"""Windows user-scoped DPAPI protection. Never place backups in source control."""

from contextlib import closing
from pathlib import Path
import sqlite3, time
from win32crypt import CryptProtectData, CryptUnprotectData


def protect(data):
    return CryptProtectData(data, "Waynexora", None, None, None, 1)


def reveal(data):
    return CryptUnprotectData(data, None, None, None, 1)[1]


def backup(c, db):
    with closing(sqlite3.connect(":memory:")) as memory:
        c.backup(memory)
        encrypted = protect(memory.serialize())
    path = Path(str(db) + "." + str(time.time_ns()) + ".dpapi.bak")
    with path.open("xb") as f:
        f.write(encrypted)
    return path


def restore(source, target):
    data = reveal(Path(source).read_bytes())
    with closing(sqlite3.connect(":memory:")) as memory:
        memory.deserialize(data)
        if (
            memory.execute("pragma integrity_check").fetchone()[0] != "ok"
            or memory.execute("pragma foreign_key_check").fetchone()
        ):
            raise ValueError("Backup integrity check failed")
        with memory:
            memory.execute("delete from sessions")
            if memory.execute("pragma user_version").fetchone()[0] >= 3:
                memory.execute("delete from enrollment")
            memory.execute("update users set helper=0,until_at=0")
        with Path(target).open("xb") as f:
            f.write(memory.serialize())
    return target
