"""Emit reproducible parallel drafts for a chosen template. Keys are recomputed independently."""
import argparse
import json
import random
from fractions import Fraction


def generate(template, seed):
    rand = random.Random(seed)
    if template == "tiles":
        width, length = rand.sample(range(4, 17), 2)
        prompt = f"แผ่นป้ายรูปสี่เหลี่ยมผืนผ้ากว้าง {width} ซม. ยาว {length} ซม. ต้องใช้กระดาษสีอย่างน้อยกี่ตารางเซนติเมตรจึงจะปิดหน้าป้ายได้เต็มหนึ่งด้าน"
        key = width * length
        assert key == sum(width for _ in range(length))
        distractors = [width + length, 2 * (width + length), key - width]
        grade, skill = 4, "หาพื้นที่สี่เหลี่ยมผืนผ้า"
        explanation = f"กระดาษต้องคลุมพื้นที่ทั้งหน้า คูณความกว้างกับความยาว ได้ {width} × {length} = {key} ตารางเซนติเมตร"
    else:
        price, percent = rand.randrange(4, 30)*20, rand.choice([5,10,15,20,25,30])
        key = price - price*percent//100
        assert Fraction(price*(100-percent),100) == key
        prompt = f"ร้านสหกรณ์ติดราคากระเป๋า {price} บาท และลดราคา {percent}% ของราคาป้าย นักเรียนต้องจ่ายกี่บาท"
        distractors = [price-key,price+price-key,price]
        grade, skill = 5, "คำนวณราคาหลังหักส่วนลด"
        explanation = f"ส่วนลดคือ {price} × {percent}/100 = {price-key} บาท หักจากราคาป้ายเหลือ {key} บาท"
    options = list(dict.fromkeys([key,*distractors]))
    while len(options)<4:
        candidate = key + rand.randint(1,9)
        if candidate not in options:
            options.append(candidate)
    rand.shuffle(options)
    return dict(grade=grade, subject="math", prompt=prompt, skill=skill, options=list(map(str,options)),
                answer=options.index(key), explanation=explanation)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("template", choices=["tiles","discount"])
    parser.add_argument("seed",type=int)
    args = parser.parse_args()
    print(json.dumps([generate(args.template,args.seed)],ensure_ascii=False,indent=2))
