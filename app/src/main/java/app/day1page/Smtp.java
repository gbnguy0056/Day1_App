package app.day1page;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.FilterOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Base64;
import java.util.Date;
import java.util.Locale;
import java.util.UUID;
import javax.net.ssl.SSLException;
import javax.net.ssl.SSLParameters;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;

/** Sends one email with one attachment, straight from the phone to the mail provider. Always encrypted; it refuses to send in the clear. */
final class Smtp {
    /** What went wrong, in a form the app can explain: net, tls, auth, size or refused. */
    static final class Fail extends Exception {
        final String kind;
        Fail(String kind, String detail) { super(detail); this.kind = kind; }
    }

    private static final int TIMEOUT = 30_000;
    private Socket sock;
    private InputStream in;
    private OutputStream out;
    private long maxSize = 0;

    private Smtp() { }

    static boolean okAddress(String a) {
        return a != null && a.length() < 255 && a.matches("[A-Za-z0-9._%+'\\-]+@[A-Za-z0-9.\\-]+\\.[A-Za-z]{2,}");
    }

    static void send(SSLSocketFactory tls, String host, int port, String user, String pass, String to,
                     String subject, String text, String fileName, String mime, byte[] file) throws Fail {
        if (!okAddress(user) || !okAddress(to)) throw new Fail("refused", "That email address doesn't look right.");
        Smtp s = new Smtp();
        try {
            s.run(tls, host, port, user, pass, to, subject, text, fileName, mime, file);
        } catch (SSLException e) {
            throw new Fail("tls", String.valueOf(e.getMessage()));
        } catch (IOException e) {
            throw new Fail("net", String.valueOf(e.getMessage()));
        } finally {
            try { if (s.sock != null) s.sock.close(); } catch (IOException ignored) { }
        }
    }

    private void run(SSLSocketFactory tls, String host, int port, String user, String pass, String to,
                     String subject, String text, String fileName, String mime, byte[] file) throws IOException, Fail {
        Socket raw = new Socket();
        sock = raw;
        raw.connect(new InetSocketAddress(host, port), TIMEOUT);
        raw.setSoTimeout(TIMEOUT);
        if (port == 465) secure(tls, raw, host, port); else streams(raw);
        expect(220, null);
        String caps = hello();
        if (port != 465) {
            if (!caps.contains("STARTTLS")) throw new Fail("tls", "This mail server has no encrypted connection.");
            expect(220, "STARTTLS");
            secure(tls, raw, host, port);
            hello();
        }
        String token = Base64.getEncoder().encodeToString(("\0" + user + "\0" + pass).getBytes(StandardCharsets.UTF_8));
        line("AUTH PLAIN " + token);
        String r = reply();
        if (!r.startsWith("235")) throw new Fail(r.startsWith("5") ? "auth" : "refused", r);
        // Base64 with line breaks adds about 37%.
        if (file != null && maxSize > 0 && file.length * 1.38 + 4000 > maxSize) throw new Fail("size", "Too big for this mail provider.");
        expect(250, "MAIL FROM:<" + user + ">");
        expect(250, "RCPT TO:<" + to + ">");
        expect(354, "DATA");
        String edge = "day1-" + UUID.randomUUID();
        StringBuilder h = new StringBuilder();
        h.append("From: Day 1 <").append(user).append(">\r\n");
        h.append("To: <").append(to).append(">\r\n");
        h.append("Subject: ").append(word(subject)).append("\r\n");
        h.append("Date: ").append(new SimpleDateFormat("EEE, d MMM yyyy HH:mm:ss Z", Locale.US).format(new Date())).append("\r\n");
        h.append("Message-ID: <").append(UUID.randomUUID()).append("@").append(user.substring(user.indexOf('@') + 1)).append(">\r\n");
        h.append("MIME-Version: 1.0\r\nContent-Type: multipart/mixed; boundary=\"").append(edge).append("\"\r\n\r\n");
        h.append("--").append(edge).append("\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n");
        write(h.toString());
        base64(text.getBytes(StandardCharsets.UTF_8));
        if (file != null) {
            write("\r\n--" + edge + "\r\nContent-Type: " + mime + "; name=\"" + fileName + "\"\r\nContent-Disposition: attachment; filename=\""
                + fileName + "\"\r\nContent-Transfer-Encoding: base64\r\n\r\n");
            base64(file);
        }
        write("\r\n--" + edge + "--\r\n");
        expect(250, ".");
        try { line("QUIT"); } catch (IOException ignored) { }
    }

    private void secure(SSLSocketFactory tls, Socket raw, String host, int port) throws IOException {
        SSLSocket s = (SSLSocket) tls.createSocket(raw, host, port, true);
        SSLParameters p = s.getSSLParameters();
        p.setEndpointIdentificationAlgorithm("HTTPS"); // the certificate must belong to this mail server
        s.setSSLParameters(p);
        s.startHandshake();
        sock = s;
        streams(s);
    }

    private void streams(Socket s) throws IOException {
        in = new BufferedInputStream(s.getInputStream());
        out = new BufferedOutputStream(s.getOutputStream(), 16384);
    }

    private String hello() throws IOException, Fail {
        line("EHLO day1.app");
        String r = reply();
        if (!r.startsWith("250")) throw new Fail("refused", r);
        String up = r.toUpperCase(Locale.US);
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("250[ -]SIZE (\\d{1,15})").matcher(up);
        maxSize = m.find() ? Long.parseLong(m.group(1)) : 0;
        return up;
    }

    private void expect(int code, String cmd) throws IOException, Fail {
        if (cmd != null) line(cmd);
        String r = reply();
        if (!r.startsWith(String.valueOf(code))) throw new Fail(r.startsWith("552") ? "size" : "refused", r);
    }

    /** One whole reply; long ones come as several lines. */
    private String reply() throws IOException {
        StringBuilder all = new StringBuilder();
        for (int n = 0; n < 100; n++) {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            int c;
            while ((c = in.read()) != '\n') {
                if (c < 0) throw new IOException("The mail server closed the connection.");
                if (c != '\r') b.write(c);
                if (b.size() > 4000) throw new IOException("Odd reply from the mail server.");
            }
            String s = new String(b.toByteArray(), StandardCharsets.UTF_8);
            all.append(s).append('\n');
            if (s.length() < 4 || s.charAt(3) != '-') return all.toString().trim();
        }
        throw new IOException("Odd reply from the mail server.");
    }

    private void line(String s) throws IOException {
        write(s + "\r\n");
        out.flush();
    }

    private void write(String s) throws IOException {
        out.write(s.getBytes(StandardCharsets.UTF_8));
    }

    private void base64(byte[] b) throws IOException {
        OutputStream keepOpen = new FilterOutputStream(out) {
            @Override public void write(byte[] d, int o, int n) throws IOException { out.write(d, o, n); }
            @Override public void close() { }
        };
        try (OutputStream e = Base64.getMimeEncoder().wrap(keepOpen)) { e.write(b); }
        write("\r\n");
    }

    private static String word(String s) {
        return "=?utf-8?B?" + Base64.getEncoder().encodeToString(s.getBytes(StandardCharsets.UTF_8)) + "?=";
    }
}
