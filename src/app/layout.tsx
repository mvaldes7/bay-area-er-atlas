import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bay Area ER Atlas: how emergency care use differs",
  description:
    "Compare ER use, Medi-Cal share, patients leaving against advice, and preventable hospitalizations across the nine Bay Area counties, from California HCAI open data.",
};

export const viewport: Viewport = {
  themeColor: "#f6f3ec",
  colorScheme: "light",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
