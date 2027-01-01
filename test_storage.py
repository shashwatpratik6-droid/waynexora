import unittest, tempfile, sqlite3, os
from contextlib import closing
from pathlib import Path
import server, vault
from concurrent.futures import ThreadPoolExecutor


class StorageTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / "demo.db"
        self.addCleanup(setattr, server, "DB", server.DB)
        server.DB = str(self.path)

    def test_convert_and_restore_legacy(self):
        from unittest.mock import patch

        def legacy():
            return sqlite3.connect(server.DB)

        with patch.object(server, "db", legacy):
            server.baseline()
        with closing(legacy()) as c, c:
            for script in ["migration.sql", "migration2.sql", "migration3.sql"]:
                c.executescript(Path(script).read_text())
            c.execute(
                "insert into users(id,alias,adult) values('a','Synthetic Canary',1)"
            )
            c.execute(
                "insert into entries(owner,body) values('a','Canary private message')"
            )
        with self.assertRaises(RuntimeError):
            server.init()
        saved = vault.migrate(self.path)
        server.init()
        restored = self.path.with_name("restored.db")
        vault.restore(saved, restored)
        for path in (self.path, restored):
            self.assertNotIn(b"Canary", path.read_bytes())
            with closing(sqlite3.connect(path)) as plain, self.assertRaises(
                sqlite3.DatabaseError
            ):
                plain.execute("select * from users").fetchall()
            with closing(vault.connect(path)) as c:
                self.assertEqual(
                    c.execute("select body from entries").fetchone()[0],
                    "Canary private message",
                )
                vault.verify(c)
        before = self.path.read_bytes()
        vault.keyfile(self.path).unlink()
        with self.assertRaises(RuntimeError):
            server.init()
        self.assertEqual(before, self.path.read_bytes())

    def test_concurrency_audit_and_key(self):
        server.init()

        def write(n):
            with closing(server.db()) as c, c:
                c.execute(
                    "insert into audit(actor,action,target) values('Synthetic','test',?)",
                    (n,),
                )

        with ThreadPoolExecutor(max_workers=8) as pool:
            list(pool.map(write, range(32)))
        with closing(server.db()) as c:
            self.assertEqual(c.execute("select count(*) from audit").fetchone()[0], 32)
            for sql in ["update audit set actor='X'", "delete from audit"]:
                with self.assertRaises(vault.cipher.IntegrityError):
                    c.execute(sql)
            c.rollback()
            vault.verify(c)
        with self.assertRaises(vault.cipher.Error):
            vault.unlock(self.path, os.urandom(32))
        with closing(server.db()) as c:
            vault.verify(c)
