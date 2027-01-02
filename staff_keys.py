"""One WebAuthn credential per prospective reviewer. No password-only fallback."""

import json
from urllib.parse import urlsplit

from fido2.server import Fido2Server
from fido2.webauthn import (
    AttestedCredentialData,
    AuthenticationResponse,
    PublicKeyCredentialRpEntity,
    PublicKeyCredentialUserEntity,
    UserVerificationRequirement,
)

from identity import Denied, issue, record, require, verify, verify_otp


def relying_party(origin):
    url = urlsplit(origin)
    if not url.hostname or (
        url.scheme != "https"
        and not (url.scheme == "http" and url.hostname == "localhost")
    ):
        raise ValueError(
            "Please use the configured localhost or HTTPS site for passkeys."
        )
    return Fido2Server(
        PublicKeyCredentialRpEntity(id=url.hostname, name="Waynexora"),
        verify_origin=lambda value: value == origin,
    )


def ceremony(app, action, data, origin, cookie):
    user = app.u
    require(user["totp"] and user["passhash"])
    rp = relying_party(origin)
    key = app.one("select * from staff_keys where owner=?", app.uid)
    registering = action.startswith("register-")
    if registering:
        require(not key and user["role"] == "member")
        purpose = "register"
    else:
        require(
            key and key["rp"] == rp.rp.id and user["role"] in ("moderator", "admin")
        )
        credentials = [AttestedCredentialData(key["credential"])]
        purpose = "verify"
    if action.endswith("-begin"):
        uv = UserVerificationRequirement.REQUIRED
        if registering:
            verify(user, data.get("current"))
            verify_otp(app, user, data.get("otp"))
            options, state = rp.register_begin(
                PublicKeyCredentialUserEntity(
                    id=app.uid.encode(), name=user["alias"], display_name=user["alias"]
                ),
                user_verification=uv,
            )
        else:
            options, state = rp.authenticate_begin(credentials, user_verification=uv)
        app.run(
            "insert or replace into key_challenges values(?,?,?,unixepoch()+120)",
            app.token,
            purpose,
            json.dumps(state),
        )
        return dict(options)
    pending = app.one(
        "select state from key_challenges where token=? and purpose=? and expires>unixepoch()",
        app.token,
        purpose,
    )
    require(pending and isinstance(data.get("credential"), dict))
    state = json.loads(pending[0])
    response = data["credential"]
    try:
        if registering:
            attested = rp.register_complete(state, response).credential_data
            require(
                attested
                and not app.one(
                    "select 1 from staff_keys where credential_id=?",
                    attested.credential_id,
                )
            )
        else:
            assertion = AuthenticationResponse.from_dict(response)
            require(assertion.response.user_handle in (None, app.uid.encode()))
            rp.authenticate_complete(state, credentials, assertion)
    except (
        ValueError,
        KeyError,
        TypeError,
        IndexError,
        AttributeError,
        OverflowError,
    ) as exc:
        raise Denied() from exc
    if registering:
        app.run(
            "insert into staff_keys values(?,?,?,?)",
            app.uid,
            rp.rp.id,
            attested.credential_id,
            bytes(attested),
        )
        issue(app, cookie, True)
        record(app, "Review passkey registered")
    else:
        # Rotate on privilege elevation without extending the absolute login deadline.
        token = issue(app, cookie)
        app.run(
            "update sessions set expires=(select expires from sessions where token=?) where token=?",
            app.token,
            token,
        )
        app.run("delete from sessions where token=?", app.token)
        app.run("insert into staff_proofs values(?,unixepoch()+900)", token)
        record(app, "Review access verified")
    return {"ok": True}
