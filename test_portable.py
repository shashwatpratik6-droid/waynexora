import tempfile, unittest, time, os
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
from unittest.mock import patch
import pyotp
from cryptography.fernet import Fernet, InvalidToken
import portable, vault, server
from http.cookies import SimpleCookie


class Recovery(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.db = self.root / "pilot.db"
        self.key = self.root / "offline.key"
        self.file = self.root / "snapshot.wnx"
        self.target = self.root / "new.db"
        self.addCleanup(setattr, server, "DB", server.DB)
        server.DB = str(self.db)
        server.init()
        self.seed = pyotp.random_base32()
        with closing(server.db()) as c, c:
            c.execute(
                "insert into users(id,alias,adult,helper,totp,role) values('a','Test A',1,1,?,'admin')",
                (vault.protect(self.seed.encode()),),
            )
            c.execute("insert into sessions values('old','a',unixepoch()+300)")
            c.execute(
                "insert into enrollment values('a','old',?,unixepoch()+300)",
                (vault.protect(b"test"),),
            )
            c.execute("insert into helper_clearance values('a',unixepoch()+600)")
            c.execute(
                "insert into staff_keys values('a','localhost',randomblob(32),randomblob(32))"
            )
            c.execute("insert into staff_proofs values('old',unixepoch()+600)")
            c.execute(
                "insert into key_challenges values('old','verify','{}',unixepoch()+60)"
            )
            c.execute("insert into entries(owner,body) values('a','Sample secret')")
        portable.setup(self.db, self.key)

    def export(self):
        portable.archive(self.db, self.file, self.key.read_bytes())

    def test_new_profile(self):
        self.export()
        self.assertNotIn(b"Sample secret", self.file.read_bytes())
        self.assertNotIn(self.seed.encode(), self.file.read_bytes())
        destination = Fernet(Fernet.generate_key())
        self.db.unlink()
        vault.keyfile(self.db).unlink()
        portable.config(self.db).unlink()
        with patch.object(vault, "protect", destination.encrypt), patch.object(
            vault, "reveal", destination.decrypt
        ):
            portable.restore(self.file, self.target, self.key)
            with closing(vault.connect(self.target)) as c:
                for table in (
                    "sessions",
                    "enrollment",
                    "helper_clearance",
                    "staff_keys",
                    "staff_proofs",
                    "key_challenges",
                ):
                    self.assertFalse(c.execute("select 1 from " + table).fetchone())
                row = c.execute("select * from users").fetchone()
                self.assertEqual(row["helper"], 0)
                self.assertEqual(row["role"], "member")
                self.assertEqual(
                    c.execute("select body from entries").fetchone()[0], "Sample secret"
                )
                import identity

                identity.verify_otp(
                    server.Pilot(c, SimpleCookie()), row, pyotp.TOTP(self.seed).now()
                )
                vault.verify(c)
            with self.assertRaises(ValueError):
                portable.restore(self.file, self.target, self.key)

    def test_invalid(self):
        self.export()
        other = self.root / "other.key"
        portable.new_secret(other)
        with self.assertRaises(InvalidToken):
            portable.restore(self.file, self.target, other)
        self.file.write_bytes(self.file.read_bytes()[:-40])
        with self.assertRaises(InvalidToken):
            portable.restore(self.file, self.target, self.key)
        self.assertFalse(self.target.exists() or vault.keyfile(self.target).exists())
        with self.assertRaises(FileExistsError):
            portable.setup(self.db, self.key)

    def test_daily(self):
        current = portable.daily(self.db)
        self.assertEqual(current, portable.daily(self.db))
        portable.drill(current, self.key)
        old = current.with_name("auto-1.wnx")
        old.write_bytes(current.read_bytes())
        os.utime(old, (1, 1))
        unrelated = current.with_name("auto-2.wnx")
        unrelated.write_bytes(b"foreign")
        os.utime(unrelated, (1, 1))
        portable.daily(self.db)
        self.assertFalse(old.exists())
        self.assertTrue(unrelated.exists())

    def test_rotate_and_check(self):
        old = portable.daily(self.db)
        new_key = self.root / "new.key"
        with self.assertRaises(InvalidToken):
            portable.rotate(self.db, self.db, new_key)
        self.assertFalse(new_key.exists())
        initial = portable.rotate(self.db, self.key, new_key)
        portable.drill(initial, new_key)
        with self.assertRaises(InvalidToken):
            portable.drill(initial, self.key)
        with self.assertRaises(ValueError):
            portable.check_daily(self.db, new_key)
        current = portable.daily(self.db)
        self.assertNotEqual(current, old)
        portable.drill(old, self.key)
        self.assertIn("Verified", portable.check_daily(self.db, new_key))
        with self.assertRaises(InvalidToken):
            portable.check_daily(self.db, self.key)
        current.write_bytes(current.read_bytes()[:-1])
        with self.assertRaises(InvalidToken):
            portable.check_daily(self.db, new_key)

    def test_rotation_rollback(self):
        original = portable.config(self.db).read_bytes()
        for stage in ("drill", "os.replace"):
            with patch(
                "portable." + stage, side_effect=OSError("unavailable")
            ), self.assertRaises(OSError):
                portable.rotate(self.db, self.key, self.root / (stage + ".key"))
            self.assertEqual(original, portable.config(self.db).read_bytes())
        portable.drill(portable.daily(self.db), self.key)

    def test_daily_requires_drill_before_pruning(self):
        old = portable.daily(self.db)
        os.utime(old, (1, 1))
        later = time.time() + 31 * portable.DAY
        with patch("portable.time.time", return_value=later):
            with patch.object(
                portable, "verify_restore", side_effect=ValueError("failed")
            ), self.assertRaises(ValueError):
                portable.daily(self.db)
            self.assertTrue(old.is_file())
            self.assertEqual(list(old.parent.glob("*.wnx")), [old])
            portable.daily(self.db)
            self.assertFalse(old.exists())

    def test_live_backup(self):
        def write(i):
            with closing(server.db()) as c, c:
                c.execute("insert into entries(owner,body) values('a',?)", (str(i),))

        with ThreadPoolExecutor(6) as pool:
            job = pool.submit(self.export)
            list(pool.map(write, range(25)))
            job.result()
        portable.drill(self.file, self.key)

    def test_convert_existing_backup(self):
        import io, contextlib

        with closing(server.db()) as c:
            local = vault.backup(c, self.db)
        old = vault.restore(local, self.root / "old.db")
        portable.archive(old, self.file, self.key.read_bytes())
        portable.drill(self.file, self.key)
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            server.operator(["backup"])
        manual = Path(buf.getvalue().strip())
        self.assertEqual(manual.suffix, ".wnx")
        portable.drill(manual, self.key)
        self.assertTrue(local.exists())
