"use client";

export default function CertificatePrintButton() {
  return <button type="button" onClick={() => window.print()}>Download / Print PDF ↓</button>;
}
