import "../globals.css";
import { themeScript } from "@/components/client/ThemeToggle";
export const metadata = { title: { default: "لوحة الإدارة", template: "%s | الإدارة" }, robots: { index: false, follow: false } };
export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap" /></head>
      <body>{children}</body>
    </html>
  );
}
