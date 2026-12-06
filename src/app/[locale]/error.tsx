"use client";
import { useEffect } from "react";

export default function StoreError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="text-xl font-bold">حدث خطأ غير متوقع / Something went wrong</h1>
      <p className="mt-2 text-sm opacity-80">حاول تحديث الصفحة. إذا تكرر الخطأ أرسل النص أدناه للدعم.</p>
      <pre className="mt-4 whitespace-pre-wrap rounded-xl bg-black/5 p-3 text-start text-xs dark:bg-white/10">{error?.name}: {error?.message}{error?.digest ? `\ndigest: ${error.digest}` : ""}</pre>
      <button className="btn-primary mt-4" onClick={() => reset()}>إعادة المحاولة / Retry</button>
    </div>
  );
}
