"use client";

import { useStore } from "@/lib/store";

export default function Footer() {
  const { resetDemo } = useStore();
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <span>© {new Date().getFullYear()} Gen Archives · every entry checked by an admin</span>
        <span>
          MVP demo with seed data. <button onClick={resetDemo}>Reset demo data</button>
        </span>
      </div>
    </footer>
  );
}
