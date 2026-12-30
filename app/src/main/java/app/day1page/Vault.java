package app.day1page;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Keeps the mail password locked with a key that never leaves the phone's own key store, and checks the PIN. */
final class Vault {
    private static final String ALIAS = "day1-vault";

    private Vault() { }

    private static SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        SecretKey k = (SecretKey) ks.getKey(ALIAS, null);
        if (k != null) return k;
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return g.generateKey();
    }

    static String seal(String s) throws Exception {
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, key());
        Base64.Encoder e = Base64.getEncoder();
        return e.encodeToString(c.getIV()) + ":" + e.encodeToString(c.doFinal(s.getBytes(StandardCharsets.UTF_8)));
    }

    static String open(String sealed) throws Exception {
        if (sealed == null || sealed.isEmpty()) return "";
        String[] p = sealed.split(":");
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.getDecoder().decode(p[0])));
        return new String(c.doFinal(Base64.getDecoder().decode(p[1])), StandardCharsets.UTF_8);
    }

    // ---- PIN ----
    private static SharedPreferences pin(Context c) {
        return c.getSharedPreferences("pin", Context.MODE_PRIVATE);
    }

    static boolean hasPin(Context c) {
        return pin(c).contains("hash");
    }

    static boolean setPin(Context c, String p) {
        if (p == null || !p.matches("\\d{4,8}")) return false;
        try {
            byte[] salt = Crypt.random(16);
            Base64.Encoder e = Base64.getEncoder();
            return pin(c).edit().clear().putString("salt", e.encodeToString(salt))
                .putString("hash", e.encodeToString(Crypt.stretch(p, salt, 60_000))).commit();
        } catch (Exception e) {
            return false;
        }
    }

    /** "ok", "no", or "wait:seconds" after five wrong tries. */
    static synchronized String checkPin(Context c, String p) {
        SharedPreferences s = pin(c);
        long wait = s.getLong("until", 0) - System.currentTimeMillis();
        if (wait > 0 && wait < 3_600_000) return "wait:" + (wait / 1000 + 1);
        try {
            Base64.Decoder d = Base64.getDecoder();
            if (Crypt.same(Crypt.stretch(String.valueOf(p), d.decode(s.getString("salt", "")), 60_000), d.decode(s.getString("hash", "")))) {
                s.edit().remove("tries").remove("until").commit();
                return "ok";
            }
        } catch (Exception ignored) { }
        int n = s.getInt("tries", 0) + 1;
        SharedPreferences.Editor e = s.edit().putInt("tries", n);
        long hold = n < 5 ? 0 : Math.min(1800, 30L << Math.min(6, n - 5));
        if (hold > 0) e.putLong("until", System.currentTimeMillis() + hold * 1000);
        e.commit();
        return hold > 0 ? "wait:" + hold : "no";
    }

    static void clearPin(Context c) {
        pin(c).edit().clear().commit();
    }
}
