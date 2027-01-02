"""Opt-in local Wi-Fi phone preview using an EPHEMERAL fictional test database only.

Never touches waynexora.db or .key files. Requires a one-time pairing code,
optionally locks to one phone IPv4 address, disables external AI, and auto-expires.
"""

import argparse
import os
import secrets
import shutil
import socket
import sys
import tempfile
import threading
import time
from contextlib import closing
from pathlib import Path
from http.cookies import SimpleCookie

ROOT = Path(__file__).resolve().parent


def detect_lan_ip():
    """Detect active local Wi-Fi/LAN IPv4 without sending packets."""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("10.255.255.255", 1))
            ip = s.getsockname()[0]
            if not ip.startswith("127."):
                return ip
    except OSError:
        pass
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if not ip.startswith("127."):
                return ip
    except OSError:
        pass
    return "127.0.0.1"


def seed_fictional_demo(server_mod):
    """Seed clearly labeled synthetic/fictional sample data into the temp DB."""
    from identity import encode, digest

    with closing(server_mod.db()) as c, c:
        uid = "demo-helper-1"
        c.execute(
            "insert or ignore into users(id,alias,adult,helper,topic,goal,until_at,passhash) values(?,?,1,1,?,?,unixepoch()+7200,?)",
            (uid, "Demo Samira (Fake)", "College life", "Practical steps", encode("synthetic demo preview 1")),
        )
        c.execute(
            "insert or ignore into helper_clearance values(?,unixepoch()+7200)", (uid,)
        )
        c.execute(
            """insert or ignore into mentor_profiles(owner,intro,experience_tags_json,support_areas_json,languages_json,boundaries,available)
            values(?,?,?,?,?,?,1)""",
            (
                uid,
                "Fictional preview helper for phone testing only. Balanced exams and family responsibilities.",
                '["Exams","Caregiving","College life"]',
                '["Just listen","Practical steps"]',
                '["English","Hindi","Hinglish"]',
                "Preview demo only — no real person behind this profile.",
            ),
        )
        comm = c.execute("select id from communities where slug='exam-stress-prep'").fetchone()
        chan = c.execute("select id from community_channels where community_id=? and slug='shared-experiences'", (comm[0],)).fetchone() if comm else None
        if comm and chan:
            c.execute(
                """insert into entries(owner,kind,topic,goal,title,body,visibility,status,campus,extra,ai,community_id,channel_id)
                values(?,?,?,?,?,?, 'community','approved','',?,0,?,?)""",
                (
                    uid,
                    "story",
                    "College life",
                    "Practical steps",
                    "[FAKE SAMPLE] Handling exam week calmly",
                    "This is a fictional preview post created for local phone testing. Breaking chapters into 25-minute blocks helped keep stress manageable.",
                    '{"helped":"25-minute study blocks","lesson":"Small steps beat all-nighters","boundaries":"Preview data only"}',
                    comm[0],
                    chan[0],
                ),
            )
            c.execute("insert or ignore into community_members(owner,community_id) values(?,?)", (uid, comm[0]))


def make_pairing_app(inner_app, pairing_code, expires_at, allow_ip=None):
    """Wrap WSGI app with pairing gate, IP check, and expiry timer."""
    pair_token = secrets.token_urlsafe(24)

    def wrapped(environ, start_response):
        if time.time() > expires_at:
            start_response("410 Gone", [("Content-Type", "text/plain; charset=utf-8")])
            return [b"Phone testing preview session has expired. Restart Start Phone Testing.cmd."]
        remote = environ.get("REMOTE_ADDR", "")
        if allow_ip and remote not in (allow_ip, "127.0.0.1"):
            start_response("403 Forbidden", [("Content-Type", "text/plain; charset=utf-8")])
            return [b"This preview is locked to the allowed phone IP address."]
        path = environ.get("PATH_INFO", "")
        ck = SimpleCookie(environ.get("HTTP_COOKIE", ""))
        paired = "wn_pair" in ck and secrets.compare_digest(ck["wn_pair"].value, pair_token)

        if path == "/__pair__" and environ.get("REQUEST_METHOD") == "POST":
            length = int(environ.get("CONTENT_LENGTH") or 0)
            raw = environ["wsgi.input"].read(min(length, 256)).decode(errors="ignore")
            submitted = ""
            for part in raw.split("&"):
                if part.startswith("code="):
                    submitted = part[5:].strip().upper()
            if secrets.compare_digest(submitted, pairing_code):
                start_response(
                    "303 See Other",
                    [
                        ("Location", "/"),
                        ("Set-Cookie", f"wn_pair={pair_token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=7200"),
                    ],
                )
                return [b""]
            start_response("403 Forbidden", [("Content-Type", "text/html; charset=utf-8")])
            return [b"<h2>Wrong pairing code. Go back and try again.</h2>"]

        if not paired:
            body = (
                "<!doctype html><html lang='en'><head><meta charset='utf-8'>"
                "<meta name='viewport' content='width=device-width,initial-scale=1'>"
                "<title>Waynexora Phone Test</title>"
                "<style>body{font-family:system-ui,sans-serif;background:#0b0911;color:#faf8ff;padding:28px;max-width:460px;margin:auto}"
                "input,button{width:100%;box-sizing:border-box;padding:14px;font-size:18px;border-radius:12px;margin-top:12px}"
                "input{background:#181326;color:#fff;border:1px solid #8a73c8;text-transform:uppercase;letter-spacing:3px;text-align:center}"
                "button{background:#b79aff;color:#180c2c;border:none;font-weight:700}"
                ".warn{background:#362812;border:1px solid #f6c465;padding:12px;border-radius:10px;font-size:14px;margin-top:16px}</style></head>"
                "<body><h1>Waynexora Phone Preview</h1>"
                "<p>Enter the 6-character pairing code shown in your laptop window.</p>"
                "<form method='POST' action='/__pair__'>"
                "<input name='code' maxlength='6' required placeholder='ABC123' autocomplete='off'>"
                "<button type='submit'>Open preview</button></form>"
                "<div class='warn'><strong>Fictional test data only.</strong> Unencrypted local Wi-Fi preview. "
                "Do not enter real passwords or personal details. Your real Waynexora database is NOT connected.</div>"
                "</body></html>"
            ).encode()
            start_response("200 OK", [("Content-Type", "text/html; charset=utf-8"), ("Cache-Control", "no-store")])
            return [body]

        return inner_app(environ, start_response)

    return wrapped


def main():
    parser = argparse.ArgumentParser(description="Waynexora isolated Wi-Fi phone preview")
    parser.add_argument("--port", type=int, default=8444)
    parser.add_argument("--minutes", type=int, default=120)
    parser.add_argument("--allow-ip", default=None, help="Optional single phone IPv4 address")
    parser.add_argument("--dry-run", action="store_true", help="Verify setup and exit without serving")
    args = parser.parse_args()

    tmp_dir = tempfile.mkdtemp(prefix="waynexora-phone-preview-")
    temp_db = str(Path(tmp_dir) / "preview_fictional.db")
    if Path(temp_db).resolve() == (ROOT / "waynexora.db").resolve():
        raise RuntimeError("Safety block: phone preview must never open waynexora.db")

    lan_ip = detect_lan_ip()
    origin = f"http://{lan_ip}:{args.port}"
    pairing_code = "".join(secrets.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(6))

    os.environ["WAYNEXORA_DB"] = temp_db
    os.environ["ORIGIN"] = origin
    os.environ["WAYNEXORA_ALLOW_AI"] = "0"
    os.environ.pop("OPENAI_API_KEY", None)

    import server
    from waitress import create_server

    server.DB = temp_db
    server.ORIGIN = origin
    server.init()
    seed_fictional_demo(server)

    print("=" * 60)
    print("  WAYNEXORA — ISOLATED PHONE TESTING PREVIEW")
    print("=" * 60)
    print(f"  Phone URL    : {origin}")
    print(f"  Pairing Code : {pairing_code}")
    print(f"  Expires in   : {args.minutes} minutes")
    print(f"  Allowed IP   : {args.allow_ip or 'Same Wi-Fi (pairing code required)'}")
    print("  Database     : TEMPORARY FICTIONAL DB (real DB NOT touched)")
    print("  External AI  : DISABLED")
    print("-" * 60)
    print("  WARNING: Unencrypted HTTP on local Wi-Fi. Use FAKE details only!")
    print("  If your phone cannot connect, optionally allow port once in Admin PowerShell:")
    print(f'    New-NetFirewallRule -DisplayName "WaynexoraPreview" -Direction Inbound -Protocol TCP -LocalPort {args.port} -Action Allow -Profile Private')
    print("  Remove that rule when done:")
    print('    Remove-NetFirewallRule -DisplayName "WaynexoraPreview"')
    print("  Press Ctrl+C to stop and wipe the temporary database.")
    print("=" * 60, flush=True)

    if args.dry_run:
        shutil.rmtree(tmp_dir, ignore_errors=True)
        return

    expires_at = time.time() + args.minutes * 60
    svc = create_server(
        make_pairing_app(server.application, pairing_code, expires_at, args.allow_ip),
        host=lan_ip,
        port=args.port,
        threads=16,
        connection_limit=32,
        channel_timeout=30,
        expose_tracebacks=False,
        ident="WaynexoraPreview",
    )

    def auto_stop():
        time.sleep(args.minutes * 60)
        svc.close()

    threading.Thread(target=auto_stop, daemon=True).start()
    try:
        svc.run()
    except KeyboardInterrupt:
        pass
    finally:
        svc.close()
        shutil.rmtree(tmp_dir, ignore_errors=True)
        print("\nPreview stopped and temporary fictional database deleted.")


if __name__ == "__main__":
    main()
