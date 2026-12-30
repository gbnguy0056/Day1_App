package app.day1page;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.PBEKeySpec;
import javax.crypto.spec.SecretKeySpec;

/** Password-locked backup files (AES-256-GCM) and the hash used for the PIN. Plain Java, so it can be tested off the phone. */
final class Crypt {
    static final int ROUNDS = 210_000;

    private Crypt() { }

    static byte[] random(int n) {
        byte[] b = new byte[n];
        new SecureRandom().nextBytes(b);
        return b;
    }

    static byte[] stretch(String secret, byte[] salt, int rounds) throws GeneralSecurityException {
        PBEKeySpec spec = new PBEKeySpec(secret.toCharArray(), salt, rounds, 256);
        try {
            return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
        } finally {
            spec.clearPassword();
        }
    }

    static boolean same(byte[] a, byte[] b) {
        return MessageDigest.isEqual(a, b);
    }

    static byte[] lock(byte[] plain, String password) throws GeneralSecurityException {
        byte[] salt = random(16), iv = random(12);
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(stretch(password, salt, ROUNDS), "AES"), new GCMParameterSpec(128, iv));
        Base64.Encoder e = Base64.getEncoder();
        String s = "{\"app\":\"day1page-locked\",\"v\":1,\"rounds\":" + ROUNDS + ",\"salt\":\"" + e.encodeToString(salt)
            + "\",\"iv\":\"" + e.encodeToString(iv) + "\",\"data\":\"" + e.encodeToString(c.doFinal(plain)) + "\"}";
        return s.getBytes(StandardCharsets.US_ASCII);
    }

    static boolean isLocked(byte[] file) {
        String head = new String(file, 0, Math.min(file.length, 200), StandardCharsets.UTF_8);
        return head.contains("\"day1page-locked\"");
    }

    /** Throws when the password is wrong or the file was changed. */
    static byte[] unlock(byte[] file, String password) throws GeneralSecurityException {
        String s = new String(file, StandardCharsets.UTF_8);
        int rounds = Integer.parseInt(field(s, "rounds"));
        if (rounds < 1000 || rounds > 5_000_000) throw new GeneralSecurityException("rounds");
        Base64.Decoder d = Base64.getDecoder();
        try {
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, new SecretKeySpec(stretch(password, d.decode(field(s, "salt")), rounds), "AES"),
                new GCMParameterSpec(128, d.decode(field(s, "iv"))));
            return c.doFinal(d.decode(field(s, "data")));
        } catch (IllegalArgumentException e) {
            throw new GeneralSecurityException("damaged", e);
        }
    }

    private static String field(String s, String name) throws GeneralSecurityException {
        int i = s.indexOf("\"" + name + "\"");
        if (i < 0) throw new GeneralSecurityException("missing " + name);
        int from = s.indexOf(':', i) + 1;
        while (from < s.length() && (s.charAt(from) == ' ' || s.charAt(from) == '"')) from++;
        int to = from;
        while (to < s.length() && "\",} ".indexOf(s.charAt(to)) < 0) to++;
        return s.substring(from, to);
    }
}
