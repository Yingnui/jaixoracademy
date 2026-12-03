import { line, phone } from "@/lib/content";
import { site } from "@/lib/server";
export const metadata = {
  title: "ติดต่อ Jaixora Academy สระบุรี",
  alternates: { canonical: new URL("contact", site()).toString() },
};
export default function Page() {
  return (
    <div className="wrap page narrow">
      <h1>ติดต่อครูพี่นุ้ย</h1>
      <p>
        สอบถามเรื่องเรียนพิเศษสระบุรี ติวออนไลน์ ป.5 ป.6 และครูสอนพิเศษตัวต่อตัวสระบุรี
        ผู้ปกครองติดต่อผ่านสองช่องทางนี้ได้โดยตรง
      </p>
      <div className="actions">
        <a className="button" href={line}>
          LINE @936wdzqy
        </a>
        <a href="tel:0642425244">โทร {phone}</a>
      </div>
    </div>
  );
}
