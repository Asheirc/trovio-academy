import type { Metadata } from "next";
import "./globals.css";
import "@livekit/components-styles";

export const metadata: Metadata = {
  title: "TROVIO Academy | Build Skills. Build Brands.",
  description:
    "Practical e-commerce education for marketplace sellers, entrepreneurs and growing brands.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
