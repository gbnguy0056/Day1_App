package app.day1page;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import javax.net.ssl.SSLSocketFactory;

/** Run by tests/mail_test.py, which starts the mail server and checks what arrives. */
public final class OffPhoneTest {
    static void check(boolean ok, String what) { System.out.println((ok ? "ok   " : "FAIL ") + what); if (!ok) System.exitValue = 1; }
    static final class System { static int exitValue = 0; static final java.io.PrintStream out = java.lang.System.out; }

    static String kind(String host, int port, String user, String pass, String to, byte[] f) {
        try {
            Smtp.send((SSLSocketFactory) SSLSocketFactory.getDefault(), host, port, user, pass, to, "Day 1 backup, 2026-12-30 š", "Hello\n.\nšê done", "day1.json", "application/json", f);
            return "sent";
        } catch (Smtp.Fail e) { return e.kind; }
    }

    public static void main(String[] a) throws Exception {
        int tls = Integer.parseInt(a[0]), start = Integer.parseInt(a[1]), plain = Integer.parseInt(a[2]);
        byte[] f = Files.readAllBytes(Paths.get(a[3]));
        check(kind("localhost", tls, "me@example.com", "right pass", "to@example.com", f).equals("sent"), "sends over TLS");
        check(kind("localhost", start, "me@example.com", "right pass", "to@example.com", f).equals("sent"), "sends over STARTTLS");
        check(kind("localhost", tls, "me@example.com", "wrong", "to@example.com", f).equals("auth"), "wrong password is reported");
        check(kind("127.0.0.1", tls, "me@example.com", "right pass", "to@example.com", f).equals("tls"), "refuses a certificate for another name");
        check(kind("localhost", plain, "me@example.com", "right pass", "to@example.com", f).equals("tls"), "refuses a server without encryption");
        check(kind("localhost", 1, "me@example.com", "right pass", "to@example.com", f).equals("net"), "no connection is reported");
        check(kind("localhost", tls, "me@example.com", "right pass", "to@example.com", new byte[3_000_000]).equals("size"), "too big is reported before sending");
        check(!Smtp.okAddress("a@b.com>\r\nRCPT TO:<x@y.com") && !Smtp.okAddress("a@b") && Smtp.okAddress("ofe.g+day1@gmail.com"), "address check");
        byte[] l = Crypt.lock(f, "pässword 1");
        check(Crypt.isLocked(l) && !Crypt.isLocked(f) && java.util.Arrays.equals(Crypt.unlock(l, "pässword 1"), f), "locked backup opens with its password");
        try { Crypt.unlock(l, "password 1"); check(false, "wrong backup password"); } catch (java.security.GeneralSecurityException e) { check(true, "wrong backup password is refused"); }
        l[l.length - 30] ^= 1;
        try { Crypt.unlock(l, "pässword 1"); check(false, "damaged backup"); } catch (java.security.GeneralSecurityException e) { check(true, "damaged backup is refused"); }
        java.lang.System.exit(System.exitValue);
    }
}
