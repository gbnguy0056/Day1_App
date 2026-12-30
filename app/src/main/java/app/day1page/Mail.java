package app.day1page;

import android.content.Context;
import android.content.SharedPreferences;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Date;
import java.util.Locale;
import javax.net.ssl.SSLSocketFactory;
import org.json.JSONObject;

/**
 * The daily backup email. It goes from your own mail account to one address, and only after that address is approved
 * with a code sent to it. Changing the address takes the approval away.
 */
final class Mail {
    private static final int LIMIT = 17 << 20; // most providers stop at 25 MB once the file is encoded
    private static final long CODE_LIFE = 30 * 60_000L;

    private Mail() { }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("mail", Context.MODE_PRIVATE);
    }

    static boolean on(Context c) {
        SharedPreferences p = prefs(c);
        return p.getBoolean("on", false) && !p.getString("to", "").isEmpty() && p.getString("to", "").equals(p.getString("approved", ""));
    }

    static boolean wifiOnly(Context c) {
        return prefs(c).getBoolean("wifi", false);
    }

    static String state(Context c) {
        SharedPreferences p = prefs(c);
        try {
            return new JSONObject().put("on", on(c)).put("user", p.getString("user", "")).put("host", p.getString("host", "")).put("port", p.getInt("port", 465))
                .put("to", p.getString("to", "")).put("approved", p.getString("approved", "")).put("waiting", p.contains("code"))
                .put("wifi", p.getBoolean("wifi", false)).put("locked", p.contains("filepass")).put("hasPass", p.contains("pass"))
                .put("last", p.getString("last", "")).put("lastAt", p.getString("lastAt", "")).put("note", p.getString("note", ""))
                .put("err", p.getString("err", "")).toString();
        } catch (Exception e) {
            return "{}";
        }
    }

    /** Saves the account and emails a six-digit code to the address. Returns "" or what went wrong. */
    static synchronized String start(Context c, String json) {
        try {
            JSONObject o = new JSONObject(json);
            String user = o.getString("user").trim(), to = o.getString("to").trim(), host = o.getString("host").trim(), pass = o.optString("pass").trim();
            int port = o.optInt("port", 465);
            if (!Smtp.okAddress(user) || !Smtp.okAddress(to)) return "Check the email addresses. One of them doesn't look right.";
            if (!host.matches("[A-Za-z0-9.-]{3,200}") || port < 1 || port > 65535) return "Check the mail server name and port.";
            SharedPreferences p = prefs(c);
            boolean sameAccount = user.equals(p.getString("user", "")) && host.equals(p.getString("host", ""));
            if (pass.isEmpty() && !(sameAccount && p.contains("pass"))) return "Enter the app password for " + user + ".";
            if (host.equals("smtp.gmail.com")) pass = pass.replace(" ", ""); // Google shows it in groups of four
            SharedPreferences.Editor e = p.edit().putString("user", user).putString("host", host).putInt("port", port).putString("to", to);
            if (!pass.isEmpty()) e.putString("pass", Vault.seal(pass));
            if (!to.equals(p.getString("approved", ""))) e.remove("approved").putBoolean("on", false);
            e.commit();
            String code = String.format(Locale.US, "%06d", new SecureRandom().nextInt(1_000_000));
            Smtp.send(tls(), host, port, user, Vault.open(p.getString("pass", "")), to, "Your Day 1 code is " + code,
                "Your code is " + code + ".\n\nType it into Day 1 to approve this address for your daily backup. It works for 30 minutes.\n\nIf you didn't ask for this, ignore this email and nothing will be sent here.\n",
                null, null, null);
            p.edit().putString("code", hash(code)).putString("codeFor", to).putLong("codeAt", System.currentTimeMillis()).putInt("codeTries", 0).commit();
            return "";
        } catch (Smtp.Fail f) {
            return explain(f);
        } catch (Exception x) {
            return "That didn't work. Check the details and try again.";
        }
    }

    static synchronized String approve(Context c, String code) {
        SharedPreferences p = prefs(c);
        String to = p.getString("to", "");
        if (!p.contains("code") || !to.equals(p.getString("codeFor", ""))) return "Ask for a new code first.";
        int tries = p.getInt("codeTries", 0) + 1;
        if (tries > 5 || System.currentTimeMillis() - p.getLong("codeAt", 0) > CODE_LIFE) {
            p.edit().remove("code").commit();
            return "That code has run out. Send a new one.";
        }
        p.edit().putInt("codeTries", tries).commit();
        if (!hash(code.trim()).equals(p.getString("code", ""))) return "That isn't the code. Check the newest email.";
        p.edit().remove("code").remove("codeFor").remove("err").putString("approved", to).putBoolean("on", true).commit();
        BackupJob.plan(c);
        return "";
    }

    static void option(Context c, String name, String value) {
        SharedPreferences.Editor e = prefs(c).edit();
        try {
            if (name.equals("wifi")) e.putBoolean("wifi", value.equals("true"));
            else if (name.equals("on")) e.putBoolean("on", value.equals("true"));
            else if (name.equals("filepass")) { if (value.isEmpty()) e.remove("filepass"); else e.putString("filepass", Vault.seal(value)); }
            else if (name.equals("forget")) e.clear();
        } catch (Exception x) { return; }
        e.commit();
        BackupJob.plan(c);
    }

    static boolean dueToday(Context c) {
        return on(c) && !Store.day(new Date()).equals(prefs(c).getString("last", ""));
    }

    /** Sends today's backup once. "now" sends it again on request. Returns "" or what went wrong. */
    static synchronized String send(Context c, boolean now) {
        if (!on(c)) return "Approve an address first.";
        if (!now && !dueToday(c)) return "";
        SharedPreferences p = prefs(c);
        String err;
        boolean temporary = false;
        try {
            byte[] file = Store.snapshot(c, true);
            String note = "";
            if (file.length > LIMIT) { file = Store.snapshot(c, false); note = "Vision board pictures were too big to email. Save a backup file to keep those."; }
            boolean locked = p.contains("filepass");
            if (locked) file = Crypt.lock(file, Vault.open(p.getString("filepass", "")));
            String day = Store.day(new Date()), name = "day1-backup-" + day + (locked ? "-locked" : "") + ".json";
            Smtp.send(tls(), p.getString("host", ""), p.getInt("port", 465), p.getString("user", ""), Vault.open(p.getString("pass", "")), p.getString("approved", ""),
                "Day 1 backup, " + day, "Your Day 1 backup is attached.\n\nTo restore it, open Day 1 on any Android phone, then Settings, Backup, Restore from a file, and pick this attachment."
                + (locked ? "\n\nThe file is locked. You'll need your backup password." : "") + (note.isEmpty() ? "" : "\n\n" + note) + "\n", name, "application/json", file);
            p.edit().putString("last", day).putString("lastAt", new java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm", Locale.US).format(new Date())).putString("note", note).remove("err").commit();
            return "";
        } catch (Smtp.Fail f) {
            err = explain(f);
            temporary = f.kind.equals("net");
        } catch (Throwable x) {
            err = "The backup couldn't be made on this phone.";
        }
        p.edit().putString("err", err).commit();
        // No signal is normal and is tried again quietly. A refused password needs the person, once a day at most.
        String today = Store.day(new Date());
        if (!temporary && !now && !today.equals(p.getString("told", ""))) {
            p.edit().putString("told", today).commit();
            Reminders.show(c, "backup", "backup", "Your backup wasn't emailed", err, "backup");
        }
        return err;
    }

    static String explain(Smtp.Fail f) {
        switch (f.kind) {
            case "auth": return "The mail account refused the password. Use an app password, not your normal one. Changing your account password cancels old app passwords.";
            case "net": return "Couldn't reach the mail server. Check your internet connection.";
            case "tls": return "The mail server's secure connection couldn't be checked, so nothing was sent.";
            case "size": return "The backup is too big for this mail account. Save a backup file instead.";
            default: String m = String.valueOf(f.getMessage()); return "The mail server said no: " + (m.length() > 160 ? m.substring(0, 160) : m);
        }
    }

    private static SSLSocketFactory tls() {
        return (SSLSocketFactory) SSLSocketFactory.getDefault();
    }

    private static String hash(String s) {
        try {
            return Base64.getEncoder().encodeToString(MessageDigest.getInstance("SHA-256").digest(("day1:" + s).getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
