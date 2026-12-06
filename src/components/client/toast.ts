"use client";
export function toast(msg: string, tone: "ok" | "err" = "ok") {
  const el = document.createElement("div");
  el.textContent = msg;
  el.setAttribute("role", "status");
  el.className = `fixed bottom-5 left-1/2 z-[100] -translate-x-1/2 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg ${tone === "ok" ? "bg-ink-900" : "bg-red-600"}`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}
