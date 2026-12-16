import type { Metadata, Viewport } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { Ubuntu_Sans } from "next/font/google";
import { DemoBanner } from "@/components/demo-banner";
import { ServiceWorkerRegistration } from "@/components/service-worker-registration";
import { isClerkAuthEnabled } from "@/lib/auth-config";
import "./globals.css";

export const metadata: Metadata = {
  title: "AthleteVault",
  description: "Youth basketball coaching intelligence platform",
  applicationName: "AthleteVault",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "AthleteVault"
  },
  icons: {
    icon: "/icons/athletevault.svg",
    apple: "/icons/athletevault-apple.svg"
  }
};

export const viewport: Viewport = {
  themeColor: "#111318",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover"
};

const ubuntuSans = Ubuntu_Sans({
  display: "swap",
  subsets: ["latin"],
  variable: "--font-ubuntu-sans"
});

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  const app = (
    <>
      <DemoBanner />
      {children}
      <ServiceWorkerRegistration />
    </>
  );
  const content = isClerkAuthEnabled() ? <ClerkProvider>{app}</ClerkProvider> : app;

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta content="yes" name="apple-mobile-web-app-capable" />
        <meta
          content="telephone=no, date=no, email=no, address=no"
          name="format-detection"
        />
      </head>
      <body className={ubuntuSans.variable} suppressHydrationWarning>
        {content}
      </body>
    </html>
  );
}
