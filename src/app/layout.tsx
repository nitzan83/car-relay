import type { Metadata } from "next";
import { Heebo } from "next/font/google";
import type { ReactNode } from "react";
import { AppHeader } from "@/components/AppHeader";
import { LanguageProvider } from "@/components/LanguageProvider";
import "./globals.css";

const heebo = Heebo({
  subsets: ["hebrew", "latin"],
  variable: "--font-heebo",
  display: "swap",
});

export const metadata: Metadata = {
  title: "חצי-חצי · השכרת רכב הלוך-חזור בשותפות — בלי דמי החזרה",
  description:
    "תיאום השכרת רכב בכיוונים הפוכים בפטגוניה, עם מסירה באמצע הדרך וחיסכון של $1,000–$2,500+ על דמי כיוון אחד.",
  openGraph: {
    title: "חצי-חצי · השכרת רכב הלוך-חזור בשותפות — בלי דמי החזרה",
    description:
      "תיאום השכרת רכב בכיוונים הפוכים בפטגוניה, עם מסירה באמצע הדרך וחיסכון של $1,000–$2,500+ על דמי כיוון אחד.",
    locale: "he_IL",
    type: "website",
  },
};

const LANG_BOOTSTRAP = `(function(){try{var k='car-relay-lang';var l=localStorage.getItem(k);if(l!=='en'&&l!=='he'){var m=document.cookie.match(/(?:^|; )car-relay-lang=([^;]+)/);l=m?decodeURIComponent(m[1]):'he';}if(l!=='en')l='he';document.documentElement.lang=l;document.documentElement.dir=l==='he'?'rtl':'ltr';}catch(e){}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="he" dir="rtl" className={`${heebo.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LANG_BOOTSTRAP }} />
      </head>
      <body className="min-h-full bg-[#F7F5F0] font-sans text-[#16302B]">
        <LanguageProvider initialLang="he">
          <AppHeader />
          <div className="mx-auto w-full min-w-0 max-w-5xl overflow-x-hidden px-4 pb-16 pt-4">{children}</div>
        </LanguageProvider>
      </body>
    </html>
  );
}
