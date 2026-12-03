# ผลิตและตรวจฉบับร่าง
ใช้ Python 3 จากรากโครงการ:
```sh
python3 scripts/question_factory.py --milestone 180
python3 scripts/parallel_math.py tiles 42 > /tmp/parallel.json
python3 scripts/question_factory.py /tmp/parallel.json
python3 scripts/question_factory.py --milestone 180 --sql > /tmp/academy-private-drafts.sql
```
JSON รับ array; CSV ใช้ grade, subject, skill, prompt, options (JSON array), answer (index เริ่ม 0), explanation ไฟล์ SQL มีเฉลย เก็บเป็นไฟล์ส่วนตัวและใช้กับฐานทดสอบที่ลง migration 007 แล้ว การสร้างไฟล์ไม่เขียนฐานข้อมูล ปรับต้นฉบับใน private/assessment แล้วตรวจใหม่ ครูต้องตรวจเฉลย ลิขสิทธิ์ หลักสูตร และเวลา ก่อนจัดชุดและอนุมัติ

สำหรับสถิติหลังทดลองใช้ scripts/psychometrics.py ประมวลผลกลุ่มที่สอบฟอร์มเดียวกัน โดยเก็บคะแนนรายข้อและคะแนนส่วนที่เหลือแยกกัน กำหนดขั้นต่ำ 30 เป็นเกณฑ์แสดงผลเบื้องต้นของโครงการ ไม่ใช่หลักฐานปรับเทียบระดับประเทศ

จัดคู่ข้อก่อน–หลังโดยกำหนดจำนวนต่อทักษะด้วย python3 -m scripts.exam_blueprint --grade 4 --seed pilot --quotas quotas.json private/assessment/*.json ตัวอย่าง quotas.json คือ [{"subject":"math","skill":"ค่าประจำหลัก","per_form":3}] โปรแกรมตรวจว่ามีโจทย์ต่างกันอย่างน้อย 6 ข้อสำหรับทักษะนี้ก่อนสร้างคู่ฟอร์ม และแจ้งจำนวนที่ขาดถ้ามีข้อไม่พอ
