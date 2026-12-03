import { subjectLabels } from "@/lib/exam";
type Score = { subject:string; correct:number; total:number };
const labels:Record<string,string>={...subjectLabels,social:"สังคมศึกษา",logic:"การคิดเชิงตรรกะ"};

export function SubjectRadar({ scores }:{scores:Score[]}) {
  const rows=scores.filter(row=>row.total>=3);
  if(rows.length<3) return null;
  const point=(i:number, radius:number)=>{
    const angle=2*Math.PI*i/rows.length-Math.PI/2;
    return [180+Math.cos(angle)*radius,135+Math.sin(angle)*radius];
  };
  const polygon=(radius:(row:Score)=>number)=>rows.map((row,i)=>point(i,radius(row)).join(",")).join(" ");
  return <figure><svg viewBox="0 0 360 270" role="img" aria-label="สัดส่วนคำตอบถูกแยกรายวิชา ดูจำนวนข้อในรายการคะแนน" style={{width:"100%",maxWidth:480}}>
    {[0.25,0.5,0.75,1].map(r=><polygon key={r} points={polygon(()=>84*r)} fill="none" stroke="#a3afc0"/>)}
    {rows.map((row,i)=>{const [x,y]=point(i,84);const [tx,ty]=point(i,112);return <g key={row.subject}><line x1="180" y1="135" x2={x} y2={y} stroke="#a3afc0"/><text x={tx} y={ty} textAnchor="middle" fontSize="11">{labels[row.subject]??row.subject}</text></g>;})}
    <polygon points={polygon(row=>84*row.correct/row.total)} stroke="#315fea" strokeWidth="2" fill="#315fea" fillOpacity=".18"/>
  </svg><figcaption>สัดส่วนคำตอบถูกของครั้งนี้ แสดงวิชาที่มีข้อวัดอย่างน้อย 3 ข้อ</figcaption></figure>;
}
