// ตัวช่วยจัดรูปแบบตัวเลข/วันที่สำหรับแสดงผล (ไม่แก้ข้อมูล)

/** ปัดชั่วโมงไว้แสดงผล (กัน 0.1 + 0.2 = 0.30000000000000004) */
export const fmtHours = (n: number) => Math.round(n * 100) / 100;

/** "2026-12-18" → "18 ธ.ค. 69" (รูปแบบเดียวกับปุ่ม DatePicker) */
export function fmtDateTH(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  if (!y || !m || !d) return key;
  return new Date(y, m - 1, d).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" });
}
