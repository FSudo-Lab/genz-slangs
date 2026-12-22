"use client";

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <span>© {new Date().getFullYear()} Gen Archives</span>
      </div>
    </footer>
  );
}
