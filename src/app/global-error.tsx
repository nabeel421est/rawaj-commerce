"use client";

/** Last-resort boundary: shows a readable message (and the error text/digest for support) instead of a blank page. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="ar" dir="rtl">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: 24, maxWidth: 640, margin: "40px auto", lineHeight: 1.7 }}>
        <h1 style={{ fontSize: 22 }}>حدث خطأ غير متوقع / Something went wrong</h1>
        <p>نعتذر، حاول تحديث الصفحة. إذا تكرر الخطأ أرسل النص أدناه للدعم.</p>
        <pre style={{ whiteSpace: "pre-wrap", background: "#f4f4f5", padding: 12, borderRadius: 8, fontSize: 12 }}>
          {error?.name}: {error?.message}
          {error?.digest ? `\ndigest: ${error.digest}` : ""}
        </pre>
        <button onClick={() => reset()} style={{ padding: "8px 16px", borderRadius: 8, border: "1px solid #ccc" }}>إعادة المحاولة / Retry</button>
      </body>
    </html>
  );
}
