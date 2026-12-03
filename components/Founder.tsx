import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, BookOpen } from "lucide-react";
import { founder, line } from "@/lib/content";
export function Founder({ full = false }: { full?: boolean }) {
  return (
    <div className="profile">
      <div className="profile-mark" aria-hidden="true">
        {founder.ownerPortrait ? (
          <Image width={150} height={150} alt="" src={founder.ownerPortrait} />
        ) : (
          <BookOpen size={68} strokeWidth={1.25} />
        )}
      </div>
      <div>
        <p className="caption">ผู้ก่อตั้ง Jaixora Academy</p>
        <h2>{founder.display}</h2>
        <p className="lead-text">
          {founder.thai} · {founder.english}
        </p>
        <p>{founder.role}</p>
        {founder.approvedBio && <p>{founder.approvedBio}</p>}
        {full ? (
          <div className="actions">
            <a className="button" href={line}>
              ปรึกษาครูพี่นุ้ย
            </a>
            <a href="https://www.jaixora.com/">ข้อมูลจาก JAIXORA ↗</a>
            <a href={founder.linkedIn}>LinkedIn ↗</a>
          </div>
        ) : (
          <Link className="text-link" href="/founder">
            รู้จักครูพี่นุ้ย <ArrowUpRight size={17} />
          </Link>
        )}
      </div>
    </div>
  );
}
