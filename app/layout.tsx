import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Grade Display | Canvas Grade Summary",
  description: "Create a clear, exportable class grade summary from a Canvas CSV file.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
