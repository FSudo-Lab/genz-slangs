"use client";

import Logo from "@/components/Logo";
import { useStore } from "@/lib/store";

export default function Footer() {
  const { resetDemo } = useStore();
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <span className="footer-brand">
          <Logo height={26} />
          <span>© {new Date().getFullYear()} Slang explained, checked by admins.</span>
        </span>
        <span>
          MVP demo with seed data. <button onClick={resetDemo}>Reset demo data</button>
        </span>
      </div>
    </footer>
  );
}
