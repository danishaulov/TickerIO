import type { Metadata, Viewport } from "next";
import "./globals.css";
import { geistSans, geistMono, display, heebo } from "@/lib/fonts";
import { Providers } from "./providers";
import { CommandPalette } from "@/components/CommandPalette";
import { AlertWatcher } from "@/components/AlertWatcher";

export const metadata: Metadata = {
  metadataBase: new URL("https://ticker-io.vercel.app"),
  title: "TickerIO | חדשות השווקים ומסחר בעברית",
  description:
    "חדשות מישראל ומהעולם, גרפים, השוואת נכסים ומדריכים בעברית למניות, קריפטו וסחורות.",
  applicationName: "TickerIO",
  openGraph: {
    title: "TickerIO",
    description: "חדשות פיננסיות, גרפים ומדריכי מסחר בעברית.",
    type: "website",
    locale: "he_IL",
  },
};

export const viewport: Viewport = {
  themeColor: "#0a0e16",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="he"
      dir="rtl"
      className={`${geistSans.variable} ${geistMono.variable} ${display.variable} ${heebo.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.getItem('tickerio-theme')==='light'){document.documentElement.dataset.theme='light'}}catch(e){}",
          }}
        />
        <Providers>
          {children}
          <CommandPalette />
          <AlertWatcher />
        </Providers>
      </body>
    </html>
  );
}
