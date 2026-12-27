#!/usr/bin/env python3
"""Make pkg/tls12/recorded_tests.blood: what `openssl s_server` sends to a client with fixed random bytes.

    blood build tls12.probe.main -o /tmp/tlsprobe && python3 tests/net/tlsrecord.py /tmp/tlsprobe

Run it again whenever the ClientHello changes, since the server's signatures and MACs cover it. Loopback only. Keys and
certificates are made here and thrown away; each case is two connections, the second one resumed.
"""
import pathlib
import socket
import subprocess
import sys
import tempfile
import time

ROOT = pathlib.Path(__file__).resolve().parents[2]
NOW = '1790000000'
DATES = ['-not_before', '20260101000000Z', '-not_after', '20400101000000Z']
V12 = ['-tls1_2', '-cipher']
CASES = {
    'RSA12': ('rsa', [*V12, 'ECDHE-RSA-AES128-GCM-SHA256', '-groups', 'X25519', '-alpn', 'http/1.1']),
    'EC12': ('ec', [*V12, 'ECDHE-ECDSA-AES256-GCM-SHA384', '-groups', 'P-384']),
    'CHACHA12': ('ec', [*V12, 'ECDHE-ECDSA-CHACHA20-POLY1305', '-groups', 'P-256']),
    'SEALED12': ('rsa', [*V12, 'AES256-GCM-SHA384']),
    # CBC, and with it the certificate's status between the certificate and the key.
    'CBC12': ('rsa', [*V12, 'ECDHE-RSA-AES128-SHA', '-groups', 'X25519', '-status_file', 'ocsp.der']),
    'SEALEDCBC12': ('rsa', [*V12, 'AES256-SHA', '-status_file', 'ocsp.der']),
    'RSA13': ('rsa', ['-tls1_3', '-ciphersuites', 'TLS_AES_128_GCM_SHA256', '-groups', 'X25519', '-alpn', 'http/1.1', '-status_file', 'ocsp.der']),
    'HYBRID13': ('ec', ['-tls1_3', '-ciphersuites', 'TLS_AES_128_GCM_SHA256', '-groups', 'X25519MLKEM768']),
    'RETRY13': ('ec', ['-tls1_3', '-ciphersuites', 'TLS_AES_256_GCM_SHA384', '-groups', 'P-256']),
}


def main():
    probe = pathlib.Path(sys.argv[1]).resolve()
    with tempfile.TemporaryDirectory() as d:
        def ssl(*args, **more):
            return subprocess.run(['openssl', *args], cwd=d, check=True, capture_output=True, **more).stdout

        def write(name, text):
            pathlib.Path(d, name).write_text(text)

        write('ca.cnf', '[req]\ndistinguished_name=n\nprompt=no\nx509_extensions=e\n[n]\nO=Blood Test\nCN=Blood Test Root\n[e]\nbasicConstraints=critical,CA:TRUE\nkeyUsage=critical,keyCertSign,digitalSignature\nsubjectKeyIdentifier=hash\n')
        write('leaf.cnf', 'basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=DNS:site.example.test\n')
        write('page', 'hello from the test server\n')
        ssl('req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:P-256', '-nodes', '-keyout', 'ca.key', '-out', 'ca.pem', '-config', 'ca.cnf', *DATES)
        for name, how in {'rsa': ['rsa:2048'], 'ec': ['ec', '-pkeyopt', 'ec_paramgen_curve:P-256']}.items():
            ssl('req', '-newkey', *how, '-nodes', '-keyout', name + '.key', '-out', name + '.csr', '-subj', '/CN=site.example.test')
            ssl('x509', '-req', '-in', name + '.csr', '-CA', 'ca.pem', '-CAkey', 'ca.key', '-extfile', 'leaf.cnf', '-out', name + '.pem', *DATES)
        serial = ssl('x509', '-in', 'rsa.pem', '-noout', '-serial', text=True).strip().split('=')[1]
        write('index.txt', f'V\t400101000000Z\t\t{serial}\tunknown\t/CN=site.example.test\n')
        ssl('ocsp', '-index', 'index.txt', '-CA', 'ca.pem', '-rsigner', 'ca.pem', '-rkey', 'ca.key', '-issuer', 'ca.pem', '-cert', 'rsa.pem', '-respout', 'ocsp.der', '-noverify')
        lines = [f'priv const REC_ROOT: str = "{ssl("x509", "-in", "ca.pem", "-outform", "DER").hex()}"']
        for case, (key, args) in CASES.items():
            with socket.socket() as s:
                s.bind(('127.0.0.1', 0))
                port = s.getsockname()[1]
            server = subprocess.Popen(['openssl', 's_server', '-accept', f'127.0.0.1:{port}', '-cert', key + '.pem', '-key', key + '.key', '-WWW', '-quiet', *args],
                                      cwd=d, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
            time.sleep(.5)
            out = subprocess.run([probe, 'site.example.test', str(port), '--connect', '127.0.0.1', '--ca', 'ca.pem', '--alpn', 'http/1.1', '--get', '/page', '--now', NOW,
                                  '--times', '2', '--record', 'got'], cwd=d, capture_output=True, text=True, timeout=20).stdout
            server.kill()
            print(case, out.strip())
            if [f'resumed={r}' in line for r, line in zip(('false', 'true'), out.splitlines())] != [True, True]:
                sys.exit(server.stderr.read().decode())
            for n in (0, 1):
                lines.append(f'priv const REC_{case}_{n + 1}: str = "{pathlib.Path(d, f"got.{n}").read_bytes().hex()}"')
        head = '/// Made by `tests/net/tlsrecord.py`: what `openssl s_server` sent to a client with fixed random bytes. Every\n/// case is two connections in a row, the second one resumed. The certificates are test ones.\nnamespace tls12\n\n'
        (ROOT / 'pkg/tls12/recorded_tests.blood').write_text(head + '\n'.join(lines) + '\n')


main()
