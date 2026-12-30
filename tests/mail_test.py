"""Starts a small encrypted mail server and checks that the app's own mail code logs in, sends and delivers the file intact."""
import email, os, ssl, subprocess, sys, tempfile
from email import policy
from aiosmtpd.controller import Controller
from aiosmtpd.smtp import SMTP, AuthResult, LoginPassword

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
tmp = tempfile.mkdtemp()
got = []

class Box:
    async def handle_DATA(self, server, session, envelope):
        got.append((envelope.mail_from, envelope.rcpt_tos, envelope.content))
        return "250 OK"

def auth(server, session, envelope, mechanism, data):
    ok = isinstance(data, LoginPassword) and data.login == b"me@example.com" and data.password == b"right pass"
    return AuthResult(success=ok, handled=False)

run = lambda *c: subprocess.run(c, check=True, capture_output=True)
run("openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", f"{tmp}/k.pem", "-out", f"{tmp}/c.pem", "-days", "2", "-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost")
run("keytool", "-importcert", "-noprompt", "-alias", "t", "-file", f"{tmp}/c.pem", "-keystore", f"{tmp}/t.p12", "-storetype", "PKCS12", "-storepass", "changeit")
ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); ctx.load_cert_chain(f"{tmp}/c.pem", f"{tmp}/k.pem")
kw = dict(authenticator=auth, data_size_limit=2_000_000)

class StartTls(Controller):
    def factory(self): return SMTP(self.handler, tls_context=ctx, auth_require_tls=True, **kw)

servers = [Controller(Box(), hostname="127.0.0.1", port=465, ssl_context=ctx, auth_require_tls=False, **kw), StartTls(Box(), hostname="127.0.0.1", port=8587), Controller(Box(), hostname="127.0.0.1", port=8025, auth_require_tls=True, **kw)]
for s in servers: s.start()
data = ('{"app":"day1page","files":{"main":"' + "š.\\n.\\r" * 40000 + '"}}').encode()
open(f"{tmp}/f.json", "wb").write(data)
src = f"{ROOT}/app/src/main/java/app/day1page"
run("javac", "-d", tmp, f"{src}/Smtp.java", f"{src}/Crypt.java", f"{ROOT}/tests/java/app/day1page/OffPhoneTest.java")
r = subprocess.run(["java", f"-Djavax.net.ssl.trustStore={tmp}/t.p12", "-Djavax.net.ssl.trustStoreType=PKCS12", "-Djavax.net.ssl.trustStorePassword=changeit", "-cp", tmp, "app.day1page.OffPhoneTest", "465", "8587", "8025", f"{tmp}/f.json"], capture_output=True, text=True, env={k: v for k, v in os.environ.items() if "JAVA" not in k})
print(r.stdout, r.stderr[-1500:])
bad = r.returncode
def check(ok, what):
    global bad
    print("ok  " if ok else "FAIL", what); bad |= not ok
check(len(got) == 2, "two emails arrived")
for frm, to, raw in got:
    m = email.message_from_bytes(raw, policy=policy.default)
    att = list(m.iter_attachments())
    check(frm == "me@example.com" and to == ["to@example.com"], "right sender and address")
    check(m["subject"] == "Day 1 backup, 2026-12-30 š", "subject")
    check(m.get_body().get_content().replace("\r\n", "\n").strip() == "Hello\n.\nšê done", "text")
    check(len(att) == 1 and att[0].get_filename() == "day1.json" and att[0].get_payload(decode=True) == data, "attachment arrives byte for byte")
for s in servers: s.stop()
sys.exit(int(bad))
