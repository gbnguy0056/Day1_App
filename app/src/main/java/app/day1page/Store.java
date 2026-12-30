package app.day1page;

import android.content.Context;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Arrays;
import java.util.Date;
import java.util.Locale;
import java.util.zip.GZIPInputStream;
import java.util.zip.GZIPOutputStream;

/** Your data, in the app's private files: one small JSON file per part and period, each with a spare copy of its last version. */
final class Store {
    private static final int KEEP_DAYS = 7;

    private Store() { }

    static String day(Date d) {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(d);
    }

    static File dir(Context c, String name) {
        File d = new File(c.getFilesDir(), name);
        d.mkdirs();
        return d;
    }

    static boolean ok(String key) {
        return key != null && key.matches("[a-z0-9-]{1,80}");
    }

    static byte[] all(InputStream in, int max) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        for (int n; (n = in.read(buf)) > 0; ) {
            if (b.size() + n > max) throw new IOException("too big");
            b.write(buf, 0, n);
        }
        return b.toByteArray();
    }

    private static String read(File f) {
        if (!f.exists()) return "";
        try (FileInputStream in = new FileInputStream(f)) {
            return new String(all(in, 64 << 20), StandardCharsets.UTF_8);
        } catch (IOException e) {
            return "";
        }
    }

    static synchronized String keys(Context c) {
        StringBuilder b = new StringBuilder("[");
        String[] names = dir(c, "data").list();
        if (names != null) for (String n : names) {
            // A spare with no main file means the phone stopped mid-save; the key still counts.
            String k = n.endsWith(".json") ? n.substring(0, n.length() - 5) : n.endsWith(".old") && !new File(dir(c, "data"), n.replace(".old", ".json")).exists() ? n.substring(0, n.length() - 4) : null;
            if (k != null) b.append(b.length() > 1 ? "," : "").append('"').append(k).append('"');
        }
        return b.append(']').toString();
    }

    static synchronized String get(Context c, String k, boolean spare) {
        return ok(k) ? read(new File(dir(c, "data"), k + (spare ? ".old" : ".json"))) : "";
    }

    static synchronized boolean put(Context c, String k, String v) {
        if (!ok(k) || v == null) return false;
        File d = dir(c, "data"), tmp = new File(d, k + ".tmp"), f = new File(d, k + ".json"), old = new File(d, k + ".old");
        try (FileOutputStream o = new FileOutputStream(tmp)) {
            o.write(v.getBytes(StandardCharsets.UTF_8));
            o.getFD().sync();
        } catch (IOException e) {
            tmp.delete();
            return false;
        }
        if (f.exists()) f.renameTo(old);
        return tmp.renameTo(f);
    }

    static synchronized void del(Context c, String k) {
        if (!ok(k)) return;
        new File(dir(c, "data"), k + ".json").delete();
        new File(dir(c, "data"), k + ".old").delete();
    }

    /** Everything in one JSON file: {"app":"day1page","files":{...}}. */
    static synchronized byte[] snapshot(Context c, boolean pictures) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        b.write(("{\"app\":\"day1page\",\"v\":1,\"at\":\"" + new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US).format(new Date())
            + "\",\"pictures\":" + pictures + ",\"files\":{").getBytes(StandardCharsets.UTF_8));
        File[] fs = dir(c, "data").listFiles((d, n) -> n.endsWith(".json"));
        if (fs == null) fs = new File[0];
        Arrays.sort(fs);
        boolean first = true;
        for (File f : fs) {
            String k = f.getName().substring(0, f.getName().length() - 5);
            if (!pictures && k.startsWith("vision-")) continue;
            String v = read(f).trim();
            if (v.isEmpty()) continue;
            b.write(((first ? "" : ",") + "\"" + k + "\":").getBytes(StandardCharsets.UTF_8));
            b.write(v.getBytes(StandardCharsets.UTF_8));
            first = false;
        }
        b.write("}}".getBytes(StandardCharsets.UTF_8));
        return b.toByteArray();
    }

    /** A copy a day on the phone itself, for undoing a bad day or a wrong restore. The last seven are kept. */
    static synchronized void dailyCopy(Context c, String name) {
        File d = dir(c, "copies"), f = new File(d, name + ".json.gz"), tmp = new File(d, "tmp");
        String[] data = dir(c, "data").list();
        if (f.exists() || data == null || data.length == 0) return;
        try (OutputStream o = new GZIPOutputStream(new FileOutputStream(tmp))) {
            o.write(snapshot(c, true));
        } catch (IOException e) {
            tmp.delete();
            return;
        }
        tmp.renameTo(f);
        String[] all = copies(c);
        for (int i = KEEP_DAYS; i < all.length; i++) new File(d, all[i] + ".json.gz").delete();
    }

    /** Newest first. */
    static String[] copies(Context c) {
        String[] n = dir(c, "copies").list((d, s) -> s.endsWith(".json.gz"));
        if (n == null) return new String[0];
        Arrays.sort(n, (a, b) -> b.compareTo(a));
        for (int i = 0; i < n.length; i++) n[i] = n[i].replace(".json.gz", "");
        return n;
    }

    static String copy(Context c, String name) {
        if (name == null || !name.matches("[0-9a-z-]{1,40}")) return "";
        try (InputStream in = new GZIPInputStream(new FileInputStream(new File(dir(c, "copies"), name + ".json.gz")))) {
            return new String(all(in, 128 << 20), StandardCharsets.UTF_8);
        } catch (IOException e) {
            return "";
        }
    }
}
