import { Tenor_Sans, League_Spartan } from "next/font/google";
import "./globals.css";
import "./mobile.css";
import Header from "@/components/ui/Header";
import Footer from "@/components/ui/Footer";
import TabBar from "@/components/ui/TabBar";
import { AuthProvider } from "@/lib/AuthContext";
import RegisterServiceWorker from "@/components/pwa/RegisterServiceWorker";

const tenor = Tenor_Sans({
  variable: "--font-tenor",
  weight: "400",
  subsets: ["latin"],
});

const spartan = League_Spartan({
  variable: "--font-spartan",
  subsets: ["latin"],
});

export const metadata = {
  title: "Resume Database | Alpha Kappa Psi - Georgia Tech",
  description: "A searchable database of member resumes for Alpha Kappa Psi at Georgia Tech",
  applicationName: "AKΨ GT",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "AKΨ GT", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
  other: { "apple-mobile-web-app-capable": "yes" },
  icons: {
    icon: [{ url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#003057",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className={`${tenor.variable} ${spartan.variable} antialiased min-h-screen flex flex-col`}>
        <AuthProvider>
          <Header />
          <main className="flex-1 flex flex-col">{children}</main>
          <Footer />
          <TabBar />
          <RegisterServiceWorker />
        </AuthProvider>
      </body>
    </html>
  );
}
