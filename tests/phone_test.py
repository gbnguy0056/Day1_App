"""Uses the app on an emulated phone: saving, reminders, PIN, and the daily backup email sent to a mail server on this machine."""
import base64, datetime, email, json, os, re, ssl, subprocess, sys, time, urllib.request
from email import policy
from aiosmtpd.controller import Controller
from aiosmtpd.smtp import AuthResult, LoginPassword
import websocket

API, APP, bad = int(sys.argv[1]), "app.day1page.test", 0

def adb(*a, raw=False):
    r = subprocess.run(["adb", *a], capture_output=True, timeout=180).stdout
    return r if raw else r.decode(errors="replace")

sh = lambda c: adb("shell", c)

def check(ok, what, more=""):
    global bad
    print("ok   " if ok else "FAIL ", what, "" if ok else str(more)[:700], flush=True)
    bad += not ok

def until(f, secs=30, step=1):
    end = time.time() + secs
    while True:
        v = f()
        if v or time.time() > end: return v
        time.sleep(step)

def shot(name):
    open(f"out/{name}.png", "wb").write(adb("exec-out", "screencap", "-p", raw=True))

class Page:
    """Talks to the web page inside the app, the way Chrome's developer tools do."""
    def __init__(self):
        pid = until(lambda: sh(f"pidof {APP}").strip(), 30)
        adb("forward", "tcp:9222", f"localabstract:webview_devtools_remote_{pid}")
        def find():
            try: return [t for t in json.load(urllib.request.urlopen("http://127.0.0.1:9222/json", timeout=5)) if t["type"] == "page"]
            except Exception: return None
        t = until(find, 40)
        self.ws, self.n = websocket.create_connection(t[0]["webSocketDebuggerUrl"].replace("localhost", "127.0.0.1"), suppress_origin=True, timeout=60), 0
        until(lambda: self("document.readyState==='complete'"), 20)
    def __call__(self, js):
        self.n += 1
        self.ws.send(json.dumps({"id": self.n, "method": "Runtime.evaluate", "params": {"expression": js, "awaitPromise": True, "returnByValue": True}}))
        while True:
            m = json.loads(self.ws.recv())
            if m.get("id") == self.n:
                r = m["result"]
                if "exceptionDetails" in r: raise RuntimeError(js[:80] + ": " + json.dumps(r["exceptionDetails"])[:500])
                return r["result"].get("value")

def start():
    sh(f"am start -W -n {APP}/app.day1page.MainActivity")
    time.sleep(3)
    return Page()

mails = []
class Box:
    async def handle_DATA(self, server, session, env):
        mails.append((env.rcpt_tos, email.message_from_bytes(env.content, policy=policy.default)))
        return "250 OK"
def auth(server, session, env, mech, data):
    return AuthResult(success=isinstance(data, LoginPassword) and data.login == b"me@example.com" and data.password == b"app password", handled=False)
ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
ctx.load_cert_chain("app/src/debug/res/raw/testca.pem", "out/k.pem")
Controller(Box(), hostname="0.0.0.0", port=465, ssl_context=ctx, authenticator=auth, auth_require_tls=False, data_size_limit=30_000_000).start()

print("Android", API, re.findall(r"Current WebView package.*", sh("dumpsys webviewupdate")), flush=True)
sh(f"pm grant {APP} android.permission.POST_NOTIFICATIONS")
p = start()
shot("1-first-run")
if API < 30:
    check(until(lambda: "needs an update" in p("document.body.innerText"), 20), "an outdated phone is told what to update")
    sys.exit(bool(bad))

p("""(()=>{$('h-why').value='To have time for the people I love';$('h-cur').value='P';$('h-cc').value='267';document.querySelector('.hello .pri').click()})()""")
check(p("S.meta.ready&&dayOf(addDays(today,3)).length===1"), "first run")
shot("2-empty")
p(open("tests/sample.js").read() + ";S=sample();saveNow();render();1")
time.sleep(1)
shot("3-page")
files = sh(f"run-as {APP} ls files/data").split()
check("main.json" in files and any(f.startswith("days-") for f in files), "saved in the phone's private files", files)
p("""(()=>{$('q').value='spent 45 lunch';$('q').form.requestSubmit();$('q').value='exam databases 14 feb';$('q').form.requestSubmit()})()""")
want = p("saveNow(),JSON.stringify(split(S))")
sh(f"am force-stop {APP}"); p = start()
check(p("JSON.stringify(split(S))") == want, "everything is there after the app is killed")
check(p("fetch('https://example.com').then(()=>'open',()=>'shut')") == "shut", "the page can't reach the internet")
check(p("new Promise(r=>{const i=new Image();i.onload=()=>r('open');i.onerror=()=>r('shut');i.src='https://www.google.com/favicon.ico'})") == "shut", "not even for a picture")
check(p("document.fonts.ready.then(()=>document.fonts.check('16px Kalam')&&document.fonts.check('16px \"Archivo Narrow\"'))"), "fonts load from the app")

# looks
p("go('settings')"); time.sleep(1); shot("4-settings")
sh("cmd uimode night yes"); time.sleep(2)
p("go('page')"); time.sleep(1); shot("5-dark")
check(p("isDark()"), "follows the phone's dark mode")
sh("cmd uimode night no"); time.sleep(2)
for t in ("mny", "goal", "hab"): p(f"go('page','{t}')"); time.sleep(0.7); shot("6-" + t)
p("go('page','day')"); time.sleep(0.5)
box = p("(()=>{const r=$('q').getBoundingClientRect(),k=devicePixelRatio;return [r.x*k+80,r.y*k+r.height*k/2]})()")
top = int(re.search(r"\d+", sh("dumpsys window | grep -m1 -oE 'statusBars.*frame=\\[0,0\\]\\[[0-9]+,[0-9]+' | grep -oE '[0-9]+$'") or "0").group() or 0)
sh(f"input tap {int(box[0])} {int(box[1]) + (top or 90)}"); time.sleep(2)
sh("input text 'gym%s17:00'"); time.sleep(1); shot("7-typing")
check(p("$('q').value") == "gym 17:00", "typing with the phone's keyboard", p("$('q').value"))
check(p("innerHeight") < p("screen.height") * 0.75, "the page makes room for the keyboard", p("[innerHeight,screen.height]"))
sh("input keyevent 4"); time.sleep(1)
p("$('q').value='';go('page','mny')"); sh("input keyevent 4"); time.sleep(1)
check(p("U.tab") == "day", "Back returns to the day")

# reminders
soon = p("(()=>{const d=new Date(Date.now()+75000);const a=keyOf(d)+'T'+pad(d.getHours())+':'+pad(d.getMinutes());window.sendReminders=()=>{};PHONE.remind(JSON.stringify([{at:a,ch:'blocks',tag:'t',title:'Test block',text:'Starts now',go:'mny'}]));return a})()")
al = sh(f"dumpsys alarm | grep -B2 -A12 '{APP}'")
check("app.day1page.FIRE" in al, "an alarm is set", al)
sh("input keyevent 3")
n = until(lambda: "Test block" in sh("dumpsys notification --noredact"), 150, 3)
check(n, f"the reminder for {soon[11:]} rings with the app in the background")
sh("cmd statusbar expand-notifications"); time.sleep(2); shot("8-reminder"); sh("cmd statusbar collapse")

# PIN
p = start()
check(p("PHONE.setPin('2468')") and p("(U.open=false,go('page','mny'),$('mny').textContent.includes('Locked'))"), "the PIN locks Money")
time.sleep(0.5); shot("9-locked")
check(p("$('jrn').querySelector('textarea')===null&&!document.body.innerHTML.includes('past paper before lunch')"), "nothing locked is left on the page")
check(p("[1,2,3,4].map(()=>PHONE.checkPin('1111')).join()+PHONE.checkPin('1111').slice(0,5)") == "no,no,no,nowait:", "wrong PINs are slowed down")
check(p("PHONE.checkPin('2468').slice(0,5)") == "wait:", "even the right PIN waits")
time.sleep(32)
check(p("PHONE.checkPin('2468')") == "ok", "then the right PIN opens it")
p("U.open=true;render()")

# a backup file, out and back in through the phone's own file picker
def tap(*names, secs=25):
    """Taps the first thing on the screen with one of these labels."""
    def look():
        sh("uiautomator dump /sdcard/ui.xml")
        x = sh("cat /sdcard/ui.xml")
        for n in names:
            m = re.search(r'<node[^>]*(?:text|content-desc)="' + n + r'"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', x, re.I)
            if m: a, b, c, d = map(int, m.groups()); sh(f"input tap {(a + c) // 2} {(b + d) // 2}"); return n
    r = until(look, secs)
    if not r: shot("x-no-" + re.sub(r"\W", "", names[0])); print("couldn't find", names)
    time.sleep(2)
    return r
for word in ("", "open sesame"):
    before = p("saveNow(),JSON.stringify(split(S))")
    p(f"PHONE.saveBackup('{word}')"); time.sleep(4)
    tap("Save"); name = "day1-backup-" + p("today") + ("-locked" if word else "") + ".json"
    check(until(lambda: name in sh("ls /sdcard/Download /sdcard/Documents"), 15), "a backup file is saved" + (", locked" if word else ""), sh("ls /sdcard/Download /sdcard/Documents"))
    p("change(()=>{S.habits={};S.journal={};S.tasks={}});saveNow();go('settings','backup');A.restorefile()"); time.sleep(4)
    tap(name)
    if word:
        check(until(lambda: p("RS.step") == "locked", 15), "a locked file asks for its password")
        p("PHONE.unlockBackup('wrong')"); check(until(lambda: "doesn't open" in p("RS.msg"), 15), "a wrong password is refused")
        p(f"PHONE.unlockBackup('{word}')")
    check(until(lambda: p("RS.step") == "ask", 20), "the file is read, and asks before replacing anything", p("JSON.stringify([RS.step,RS.msg])"))
    time.sleep(0.5); shot("13-restore" + ("-locked" if word else ""))
    p("A.restoreyes()")
    check(json.loads(p("JSON.stringify(split(S))")) == json.loads(before), "restoring brings everything back")
check(p("JSON.parse(PHONE.copies()).some(c=>c.includes('before-restore'))"), "a copy from before the restore is kept")

# the backup email
hear = "window.heard=[];if(!window.ph0){window.ph0=phone;phone=(k,v)=>{if(k==='mailDone')heard.push(v.step+':'+v.err);ph0(k,v)}}"
p(hear)
said = lambda s=60: until(lambda: p("heard.shift()"), s)
form = lambda pw: "PHONE.mailStart(JSON.stringify({host:'10.0.2.2',port:465,user:'me@example.com',to:'me@example.com',pass:'%s'}))" % pw
p(form("wrong")); r = said()
check(r and "app password" in r, "a wrong mail password is explained", r)
p(form("app password")); r = said()
check(r == "code:" and len(mails) == 1, "the code email arrives", (r, len(mails)))
code = re.search(r"\d{6}", mails[0][1]["subject"]).group()
check(not json.loads(p("PHONE.mail()"))["on"], "nothing is sent before the address is approved")
p("PHONE.mailNow()"); check("Approve" in (said() or ""), "not even on request")
p("PHONE.mailApprove('000000')"); check("isn't the code" in (said() or ""), "a wrong code is refused")
p("go('settings','backup')"); time.sleep(0.5); shot("10-code")
p(f"PHONE.mailApprove('{code}')"); r = said(); r2 = said()
check(r == "approved:" and r2 == "sent:" and len(mails) == 2, "approving sends the first backup", (r, r2, len(mails)))
att = next(mails[1][1].iter_attachments()).get_payload(decode=True)
check(mails[1][0] == ["me@example.com"] and json.loads(att)["files"] == json.loads(p("JSON.stringify(split(S))")), "the attachment is a full copy of the data")
check(b"app password" not in att and b"2468" not in att, "with no passwords in it")
time.sleep(1); shot("11-backup-on")
check("app password" not in sh(f"run-as {APP} cat shared_prefs/mail.xml"), "the mail password is stored encrypted")
p("PHONE.mailOption('filepass','secret file');PHONE.mailNow()"); said()
check(b"day1page-locked" in next(mails[-1][1].iter_attachments()).get_payload(decode=True)[:60], "with a file password, the attachment is locked")
p("PHONE.mailOption('filepass','')")
sh("svc wifi disable; svc data disable"); time.sleep(4)
p("PHONE.mailNow()"); r = said(90); check(r and "internet" in r, "no internet is explained", r)
job = sh(f"dumpsys jobscheduler | grep -A25 '{APP}/app.day1page.BackupJob'")
check("BackupJob" in job, "the daily job waits for internet", job)
sh("svc wifi enable; svc data enable"); time.sleep(12)

# the next day, app closed
adb("root"); time.sleep(3); adb("wait-for-device")
sh("input keyevent 3"); sh("settings put global auto_time 0")
n = len(mails)
sh("date @%d" % (int(sh("date +%s")) + 86400)); time.sleep(3)
sh(f"am kill {APP}")
def nudge(): sh(f"cmd jobscheduler run -f {APP} 7"); time.sleep(5); return len(mails) > n
check(until(nudge, 90), "the next day's backup goes out by itself, with the app closed")
nudge(); time.sleep(5)
check(len(mails) == n + 1, "and only once a day", len(mails) - n)

# a restart
p = start()
p("sentList='';sendReminders()"); time.sleep(1)
adb("reboot"); time.sleep(20)
adb("wait-for-device", "shell", 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 2; done')
sh("input keyevent 82")
check(until(lambda: "app.day1page.FIRE" in sh(f"dumpsys alarm | grep -A12 '{APP}'"), 120, 5), "reminders survive a restart")

# the release build starts too
subprocess.run("""B=$(ls -d $ANDROID_HOME/build-tools/* | sort -V | tail -1); keytool -genkeypair -keystore out/tmp.p12 -storepass testing -alias t -keyalg RSA -dname CN=t 2>/dev/null
$B/zipalign -f 4 app/build/outputs/apk/release/app-release-unsigned.apk out/tmp.apk; $B/apksigner sign --ks out/tmp.p12 --ks-pass pass:testing out/tmp.apk""", shell=True)
print(adb("install", "-r", "out/tmp.apk").strip())
sh("am start -W -n app.day1page/.MainActivity"); time.sleep(5); shot("12-release")
check("app.day1page/.MainActivity" in sh("dumpsys activity activities | grep -i resumed"), "the release build opens")
for f in ("out/tmp.p12", "out/tmp.apk", "out/tmp.apk.idsig"):
    if os.path.exists(f): os.remove(f)
crash = adb("logcat", "-d", "-s", "AndroidRuntime:E")
check("day1page" not in crash, "no crashes", crash[-1500:])
print("\n%d FAILED" % bad if bad else "\nall passed")
os._exit(bool(bad))
