// ── สีตัวอักษรบนพื้นสีที่ผู้ใช้เลือกเอง (เช่น รูปโปรไฟล์) ─────────────
// ใช้ขาวเป็นหลัก ถ้าขาวบนสีนั้นอ่านยาก (contrast < 4.5:1) จะสลับเป็นตัวเข้มแทน

const DARK_INK = "#1f1640";

function luminance(hex: string): number | null {
  let h = hex.trim().replace(/^#/, "");
  if (h.length === 3) h = h.split("").map(c => c + c).join("");
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  const ch = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

/** สีตัวอักษรที่อ่านออกบนพื้น `bg` (hex) — ขาว ถ้าได้ ≥ 4.5:1 → ม่วงเข้มของแอป ถ้าได้ ≥ 4.5:1 → ไม่งั้นดำ/ขาว ตัวที่ contrast สูงกว่า */
export function readableOn(bg: string): string {
  const L = luminance(bg);
  if (L === null) return "#fff";
  const white = 1.05 / (L + 0.05);
  if (white >= 4.5) return "#fff";
  const dark = (L + 0.05) / ((luminance(DARK_INK) ?? 0) + 0.05);
  if (dark >= 4.5) return DARK_INK;
  // สีกลาง ๆ (เช่น เขียว #059669) ที่ทั้งขาวและม่วงเข้มไม่ถึง 4.5 → ดำล้วน
  const black = (L + 0.05) / 0.05;
  return black > white ? "#000" : "#fff";
}
