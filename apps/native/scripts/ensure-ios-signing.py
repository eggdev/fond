#!/usr/bin/env python3
"""Prepare ephemeral local EAS credentials.json for Apple-ID-free iOS signing.

Uses the App Store Connect API key in ~/.config/apple-signing/appstore-api-key.json
and the shared iOS Distribution .p12 in ~/.config/apple-signing/ios-distribution-*.json
to ensure the bundle ID and IOS_APP_STORE provisioning profile exist and download
a fresh .mobileprovision + write app/credentials.json (gitignored).
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import pathlib
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

import jwt


def asc_token(api_key: dict) -> str:
    now = int(time.time())
    return jwt.encode(
        {
            "iss": api_key["issuer_id"],
            "iat": now - 30,
            "exp": now + 600,
            "aud": "appstoreconnect-v1",
        },
        api_key["key"],
        algorithm="ES256",
        headers={"kid": api_key["key_id"], "typ": "JWT"},
    )


def asc_request(token: str, method: str, path: str, payload: dict | None = None) -> dict:
    url = f"https://api.appstoreconnect.apple.com/v1/{path.lstrip('/')}"
    headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
    data = json.dumps(payload).encode() if payload is not None else None
    for attempt in range(3):
        req = urllib.request.Request(url, data=data, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req) as resp:
                raw = resp.read()
                return json.loads(raw) if raw else {}
        except urllib.error.HTTPError as err:
            detail = err.read().decode("utf-8", "replace")
            if err.code in (401, 429, 500, 502, 503, 504) and attempt < 2:
                time.sleep(1.5 * (attempt + 1))
                continue
            raise RuntimeError(f"ASC {method} {path} failed ({err.code}): {detail}") from None
    raise RuntimeError(f"ASC {method} {path} failed after retries")


def ensure_bundle_id(token: str, bundle_id: str, app_name: str) -> str:
    q = urllib.parse.quote(bundle_id)
    res = asc_request(token, "GET", f"bundleIds?filter[identifier]={q}&limit=10")
    for item in res.get("data", []):
        if item["attributes"].get("identifier") == bundle_id:
            return item["id"]
    created = asc_request(
        token,
        "POST",
        "bundleIds",
        {
            "data": {
                "type": "bundleIds",
                "attributes": {"identifier": bundle_id, "name": app_name, "platform": "IOS"},
            }
        },
    )
    return created["data"]["id"]


def ensure_apple_sign_in_capability(token: str, bundle_resource_id: str) -> None:
    res = asc_request(token, "GET", f"bundleIds/{bundle_resource_id}/bundleIdCapabilities")
    for cap in res.get("data", []):
        if cap.get("attributes", {}).get("capabilityType") == "APPLE_ID_AUTH":
            return
    asc_request(
        token,
        "POST",
        "bundleIdCapabilities",
        {
            "data": {
                "type": "bundleIdCapabilities",
                "attributes": {
                    "capabilityType": "APPLE_ID_AUTH",
                    "settings": [
                        {
                            "key": "APPLE_ID_AUTH_APP_CONSENT",
                            "options": [
                                {
                                    "key": "PRIMARY_APP_CONSENT",
                                    "enabled": True,
                                }
                            ],
                        }
                    ],
                },
                "relationships": {
                    "bundleId": {"data": {"type": "bundleIds", "id": bundle_resource_id}},
                },
            }
        },
    )


def ensure_healthkit_capability(token: str, bundle_resource_id: str) -> bool:
    res = asc_request(token, "GET", f"bundleIds/{bundle_resource_id}/bundleIdCapabilities")
    for cap in res.get("data", []):
        if cap.get("attributes", {}).get("capabilityType") == "HEALTHKIT":
            return False
    asc_request(
        token,
        "POST",
        "bundleIdCapabilities",
        {
            "data": {
                "type": "bundleIdCapabilities",
                "attributes": {"capabilityType": "HEALTHKIT"},
                "relationships": {
                    "bundleId": {"data": {"type": "bundleIds", "id": bundle_resource_id}},
                },
            }
        },
    )
    return True


def ensure_profile(
    token: str,
    bundle_resource_id: str,
    cert_id: str,
    profile_name: str,
    force_refresh: bool = False,
) -> bytes:
    q = urllib.parse.quote(profile_name)
    res = asc_request(token, "GET", f"profiles?filter[name]={q}&include=certificates,bundleId&limit=10")
    required_entitlements = (b"com.apple.developer.healthkit", b"com.apple.developer.applesignin")
    for prof in res.get("data", []):
        attrs = prof["attributes"]
        if attrs.get("name") == profile_name and attrs.get("profileState") == "ACTIVE":
            decoded = base64.b64decode(attrs["profileContent"])
            if not force_refresh and all(marker in decoded for marker in required_entitlements):
                return decoded
        asc_request(token, "DELETE", f"profiles/{prof['id']}")
    created = asc_request(
        token,
        "POST",
        "profiles",
        {
            "data": {
                "type": "profiles",
                "attributes": {"name": profile_name, "profileType": "IOS_APP_STORE"},
                "relationships": {
                    "bundleId": {"data": {"type": "bundleIds", "id": bundle_resource_id}},
                    "certificates": {"data": [{"type": "certificates", "id": cert_id}]},
                },
            }
        },
    )
    decoded = base64.b64decode(created["data"]["attributes"]["profileContent"])
    if b"com.apple.developer.healthkit" not in decoded:
        raise RuntimeError(f"Generated profile {profile_name} is missing com.apple.developer.healthkit entitlement")
    return decoded


def main() -> int:
    parser = argparse.ArgumentParser(description="Prepare local EAS iOS signing credentials via ASC API key.")
    parser.add_argument("--app-dir", required=True)
    parser.add_argument("--bundle-id", default="dev.eggdev.fond")
    parser.add_argument("--app-name", default="Fond")
    parser.add_argument("--profile-name", default="Fond AppStore")
    parser.add_argument("--vault-dir", default=str(pathlib.Path.home() / ".config/apple-signing"))
    parser.add_argument("--cert-id", default="KBD7PR6LR5")
    args = parser.parse_args()

    vault = pathlib.Path(args.vault_dir)
    api_key_path = vault / "appstore-api-key.json"
    cert_meta_path = vault / f"ios-distribution-{args.cert_id}.json"
    if not api_key_path.is_file():
        raise SystemExit(f"Missing ASC API key: {api_key_path}")
    if not cert_meta_path.is_file():
        raise SystemExit(f"Missing distribution cert metadata: {cert_meta_path}")

    api_key = json.loads(api_key_path.read_text())
    cert_meta = json.loads(cert_meta_path.read_text())
    p12_path = pathlib.Path(cert_meta["p12Path"])
    if not p12_path.is_file():
        raise SystemExit(f"Missing distribution .p12: {p12_path}")

    token = asc_token(api_key)
    bundle_res_id = ensure_bundle_id(token, args.bundle_id, args.app_name)
    ensure_apple_sign_in_capability(token, bundle_res_id)
    hk_added = ensure_healthkit_capability(token, bundle_res_id)
    profile_bytes = ensure_profile(
        token,
        bundle_res_id,
        cert_meta["certificateId"],
        args.profile_name,
        force_refresh=hk_added,
    )

    app_dir = pathlib.Path(args.app_dir)
    out_dir = app_dir / "tmp"
    out_dir.mkdir(parents=True, exist_ok=True)
    profile_path = out_dir / "fond-appstore.mobileprovision"
    profile_path.write_bytes(profile_bytes)
    os.chmod(profile_path, 0o600)

    creds_path = app_dir / "credentials.json"
    creds_path.write_text(
        json.dumps(
            {
                "ios": {
                    "provisioningProfilePath": str(profile_path),
                    "distributionCertificate": {
                        "path": str(p12_path),
                        "password": cert_meta["password"],
                    },
                }
            },
            indent=2,
        )
        + "\n"
    )
    os.chmod(creds_path, 0o600)
    print(f"Prepared local signing credentials for {args.bundle_id} (cert {cert_meta['certificateId']}, profile {args.profile_name})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
