"""Local credentials. Only random secrets use fast hashes."""

import hashlib, hmac, secrets, time, unicodedata
import pyotp
import vault


class Denied(Exception):
    pass


def require(ok):
    if not ok:
        raise Denied()


def digest(key):
    return hashlib.sha256(key.encode()).hexdigest()


def password(value):
    require(isinstance(value, str))
    return unicodedata.normalize("NFC", value)


def derive(value, salt):
    return hashlib.scrypt(
        password(value).encode(),
        salt=salt,
        n=2**17,
        r=8,
        p=1,
        maxmem=192 * 1024 * 1024,
        dklen=32,
    ).hex()


def encode(value):
    value = password(value)
    if (
        not 15 <= len(value) <= 128
        or len(set(value.strip())) < 5
        or value.casefold().strip()
        in {
            "password123456789",
            "123456789012345",
            "qwertyuiopasdfgh",
            "correct horse battery staple",
            "waynexora123456",
            "passwordpassword",
        }
    ):
        raise ValueError(
            "Please use a less predictable passphrase of 15–128 characters."
        )
    salt = secrets.token_bytes(16)
    return salt.hex() + ":" + derive(value, salt)


def verify(row, value):
    candidate = password(value)
    encoded = row and row["passhash"]
    if row and not encoded:
        require(
            row["credential"]
            and hmac.compare_digest(row["credential"], digest(candidate))
        )
        return
    salt, expected = encoded.split(":") if encoded else ("00" * 16, "00" * 32)
    require(
        hmac.compare_digest(derive(candidate, bytes.fromhex(salt)), expected) and row
    )


def verify_otp(app, row, code, seed=None):
    seed = seed or row["totp"]
    if not seed:
        return
    require(isinstance(code, str) and code.isascii() and len(code) == 6)
    tick = int(time.time()) // 30
    generator = pyotp.TOTP(vault.reveal(seed).decode())
    for step in (tick, tick - 1, tick + 1):
        if step > row["used_step"] and hmac.compare_digest(
            generator.at(step * 30), code
        ):
            app.run("update users set used_step=? where id=?", step, row["id"])
            return
    raise Denied()


def record(app, event):
    app.run("insert into security_events(owner,event) values(?,?)", app.uid, event)


def issue(app, cookie, revoke=False):
    if revoke:
        app.run("delete from sessions where owner=?", app.uid)
        app.run("delete from enrollment where owner=?", app.uid)
        app.run("update users set helper=0,until_at=0 where id=?", app.uid)
    token = secrets.token_urlsafe(32)
    app.run("delete from sessions where expires<=unixepoch()")
    app.run(
        "insert into sessions(token,owner,expires) values(?,?,unixepoch()+28800)",
        digest(token),
        app.uid,
    )
    app.cookies.append(cookie("wn", token, 28800))
    return digest(token)


def authenticate(app, a, d, cookie):
    row = app.u
    if a in ("join", "login", "recover"):
        require(not row)
    else:
        require(row)
    if a == "join":
        if d.get("adult") is not True:
            raise ValueError("Confirm you are 18 or older.")
        app.uid = secrets.token_hex(16)
        app.run(
            "insert into users(id,alias,adult,passhash) values(?,?,1,?)",
            app.uid,
            "Peer " + secrets.token_hex(5).upper(),
            encode(d.get("password")),
        )
        app.event("onboarding")
    elif a == "login":
        if d.get("key"):
            require(isinstance(d["key"], str))
            row = app.one(
                "select * from users where credential=? and passhash is null",
                digest(d["key"].strip()),
            )
            require(row)
        else:
            name = d.get("alias")
            require(isinstance(name, str))
            row = app.one(
                "select * from users where alias=? collate nocase and passhash is not null",
                name.strip(),
            )
            verify(row, d.get("password"))
        verify_otp(app, row, d.get("otp"))
        app.uid = row["id"]
        issue(app, cookie)
        record(app, "Signed in")
        return {}
    elif a == "enroll":
        require(row["passhash"] and not row["totp"])
        verify(row, d.get("current"))
        seed = pyotp.random_base32()
        app.run(
            "insert or replace into enrollment values(?,?,?,unixepoch()+600)",
            app.uid,
            app.token,
            vault.protect(seed.encode()),
        )
        return dict(seed=seed)
    elif a == "activate":
        pending = app.one(
            "select seed from enrollment where owner=? and token=? and expires>unixepoch()",
            app.uid,
            app.token,
        )
        require(pending and not row["totp"])
        verify_otp(app, row, d.get("otp"), pending[0])
        app.run("update users set totp=? where id=?", pending[0], app.uid)
        issue(app, cookie, True)
        record(app, "Authenticator enabled")
        return {}
    elif a == "recover":
        require(isinstance(d.get("recovery"), str))
        row = app.one(
            "select * from users where recovery=?", digest(d["recovery"].strip())
        )
        require(row)
        verify_otp(app, row, d.get("otp"))
        app.uid = row["id"]
    elif a in ("change", "revoke", "rotate"):
        verify(row, d.get("current"))
        verify_otp(app, row, d.get("otp"))
        if a == "revoke":
            issue(app, cookie, True)
            record(app, "Other sessions revoked")
            return {}
        if a == "rotate":
            require(row["passhash"])
    else:
        raise Denied()
    if a in ("change", "recover"):
        app.run(
            "update users set passhash=?,credential=NULL where id=?",
            encode(d.get("password")),
            app.uid,
        )
    recovery = secrets.token_urlsafe(32)
    app.run("update users set recovery=? where id=?", digest(recovery), app.uid)
    issue(app, cookie, True)
    record(
        app,
        {
            "join": "Account created",
            "change": "Passphrase changed",
            "recover": "Account recovered",
            "rotate": "Recovery code replaced",
        }[a],
    )
    return {"recovery": recovery}
