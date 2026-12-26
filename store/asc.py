# Minimal App Store Connect API client (stdlib + the openssl binary for ES256), for store scripts.
#   from asc import api;  api('GET', '/v1/apps/6817191231')
# Key: ASC_KEY_ID / ASC_ISSUER / ASC_KEY_PATH env vars, defaulting to the team RG96N3U9GH key in ~/.appstoreconnect.
import base64
import json
import os
import subprocess
import tempfile
import time
import urllib.error
import urllib.request

KEY_ID = os.environ.get('ASC_KEY_ID', '9Q7T9TT4NF')
ISSUER = os.environ.get('ASC_ISSUER', 'e66fd5ea-93c2-47f2-b584-ff9b9898aa60')
KEY_PATH = os.environ.get('ASC_KEY_PATH', os.path.expanduser(f'~/.appstoreconnect/private_keys/AuthKey_{KEY_ID}.p8'))
BASE = 'https://api.appstoreconnect.apple.com'


def _b64(b):
    return base64.urlsafe_b64encode(b).rstrip(b'=').decode()


def _raw(der):
    def rd(buf, i):
        n = buf[i + 1]
        return buf[i + 2:i + 2 + n], i + 2 + n
    i = 2 if der[1] < 0x80 else 3
    r, i = rd(der, i)
    s, _ = rd(der, i)
    return r.lstrip(b'\0').rjust(32, b'\0') + s.lstrip(b'\0').rjust(32, b'\0')


_tok = [None, 0]


def token():
    if _tok[0] and time.time() < _tok[1] - 60:
        return _tok[0]
    now = int(time.time())
    msg = f"{_b64(json.dumps({'alg': 'ES256', 'kid': KEY_ID, 'typ': 'JWT'}).encode())}." \
          f"{_b64(json.dumps({'iss': ISSUER, 'iat': now, 'exp': now + 1100, 'aud': 'appstoreconnect-v1'}).encode())}"
    der = subprocess.run(['openssl', 'dgst', '-sha256', '-sign', KEY_PATH], input=msg.encode(), capture_output=True, check=True).stdout
    _tok[0], _tok[1] = f'{msg}.{_b64(_raw(der))}', now + 1100
    return _tok[0]


def api(method, path, body=None):
    req = urllib.request.Request(BASE + path if path.startswith('/') else path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={'Authorization': f'Bearer {token()}', 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            raw = r.read()
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        raise RuntimeError(f'{method} {path} -> {e.code}: {e.read().decode()[:800]}') from None
