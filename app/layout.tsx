import type { Metadata, Viewport } from "next";
import { Header, Footer } from "@/components/Shell";
import { site } from "@/lib/server";
import "@fontsource-variable/noto-sans-thai/wght.css";
import "@fontsource-variable/inter/wght.css";
import "./styles.css";
export const metadata: Metadata = {
  metadataBase: site(),
  title: { default: "Jaixora Academy | ติวสอบเข้า ม.1 สระบุรี", template: "%s | Jaixora Academy" },
  description: "วางแผนเตรียมสอบรายบุคคลสำหรับ ป.5–ป.6 สอบวัดระดับก่อนเรียน เตรียมสอบเข้าสระบุรีวิทยาคมกับครูพี่นุ้ย",
  openGraph: {
    type: "website",
    locale: "th_TH",
    siteName: "Jaixora Academy",
    images: [new URL("learning.webp", site()).toString()],
  },
};
export const viewport: Viewport = { themeColor: "#101E3D" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" data-scroll-behavior="smooth">
      <body>
        <Header />
        <main id="main">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
