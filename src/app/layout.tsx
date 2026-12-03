import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource/gloock";
import "@fontsource-variable/instrument-sans";
import "./globals.css";
import Aurora from "@/components/Aurora";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import Toasts from "@/components/Toasts";
import { StoreProvider } from "@/lib/store";

export const metadata: Metadata = {
  title: "Gen Archives — the Gen Z slang dictionary",
  description: "A community-driven dictionary of Gen Z slang. Browse as a guest, submit as a member, verified by admins.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>
        <StoreProvider>
          <Aurora />
          <Navbar />
          <main>{children}</main>
          <Footer />
          <Toasts />
        </StoreProvider>
      </body>
    </html>
  );
}
