import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { FinanceProvider } from "@/components/finance-provider";
import { HapticTaps } from "@/components/haptics";
import { InstallPrompt } from "@/components/install-prompt";
import { LockGate } from "@/components/lock-gate";
import { NativeFeel } from "@/components/native-feel";
import { PagePreview } from "@/components/page-preview";
import { PullToRefresh } from "@/components/pull-to-refresh";
import { ServiceWorkerRegistration } from "@/components/service-worker";
import { TabBar } from "@/components/tab-bar";
import { TabHistory } from "@/components/tab-history";
import { TabSwipe } from "@/components/tab-swipe";
import { AuthRedirect, SyncProvider } from "@/sync/sync-provider";
import { launchImages } from "@/lib/launch-images";
import { Suspense } from "react";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Jeev",
  description: "Personal finance ledger",
  applicationName: "Jeev",
  // icon.svg and favicon.ico are in this folder. Next links favicon.ico by itself, but not icon.svg once `icons` is set.
  icons: { icon: { url: "/icon.svg", type: "image/svg+xml" }, apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Jeev", statusBarStyle: "black-translucent", startupImage: launchImages },
};

export const viewport: Viewport = {
  themeColor: "#0b0b0c",
  viewportFit: "cover",
  // Fixed zoom like a native app. It also stops iOS zooming into a field when you tap it (its inputs are under 16px).
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} antialiased`}
    >
      {/* At least the full physical screen tall (100lvh, plus 1px) on every page. `100%` follows iOS's initial viewport,
          which in the installed app is shorter than the screen, so short pages ended above the bottom edge and the fixed
          tab bar shifted on them. Filling past the screen puts every page in the same state as the long ones. */}
      <body className="flex min-h-[calc(100lvh+1px)] flex-col font-sans">
        <ServiceWorkerRegistration />
        <HapticTaps />
        <NativeFeel />
        <LockGate />
        <FinanceProvider>
          <SyncProvider>
            <Suspense fallback={null}><AuthRedirect /></Suspense>
            {children}
            {/* These read the current path, which isn't known at build time for pages like /accounts/[id]/edit. In Suspense, that
                doesn't stop those pages being prerendered. */}
            <Suspense fallback={null}><TabHistory /></Suspense>
            <Suspense fallback={null}><PagePreview /></Suspense>
            <Suspense fallback={null}><TabSwipe /></Suspense>
            <Suspense fallback={null}><TabBar /></Suspense>
            <PullToRefresh />
            <InstallPrompt />
          </SyncProvider>
        </FinanceProvider>
      </body>
    </html>
  );
}
