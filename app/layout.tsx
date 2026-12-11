import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SupaConnect — Find your people in the room",
  description: "A real-time networking room for people building bold things.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
