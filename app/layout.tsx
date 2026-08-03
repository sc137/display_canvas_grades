import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteMetadata: Metadata = {
  title: "Grade Display | Canvas Grade Summary",
  description: "Create a clear, exportable class grade summary from a Canvas CSV file.",
};

export async function generateMetadata(): Promise<Metadata> {
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  if (!host) return siteMetadata;

  const protocol = headerList.get("x-forwarded-proto") ?? (host.includes("localhost") ? "http" : "https");
  const imageUrl = `${protocol}://${host}/og.png`;

  return {
    ...siteMetadata,
    openGraph: {
      title: "Grade Display",
      description: "Canvas grade summaries, made clear.",
      type: "website",
      images: [{ url: imageUrl, width: 1536, height: 1024, alt: "Grade Display" }],
    },
    twitter: {
      card: "summary_large_image",
      title: "Grade Display",
      description: "Canvas grade summaries, made clear.",
      images: [imageUrl],
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
