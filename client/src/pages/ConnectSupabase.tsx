import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BellRing, LockKeyhole } from "lucide-react";

export default function ConnectSupabase() {
  return <div className="flex min-h-[calc(100vh-2rem)] w-full flex-col items-center justify-start gap-4 p-3 sm:p-5 lg:p-8">
    <Card className="w-full max-w-[1180px] rounded-3xl border-orange-500/25 bg-[#120b07] cyber-glow">
      <CardHeader>
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.25em] text-orange-300"><BellRing className="h-4 w-4" /> SUPABASE SERVICE ALERT</div>
        <CardTitle className="text-2xl text-white">ระบบแจ้งเตือนการทำงานของ Supabase</CardTitle>
        <p className="text-sm leading-6 text-orange-100/55">หน้านี้ไม่ยิงคำขอตรวจทุกห้องและไม่ใช้เป็นตัวตัดสินสถานะแชทหรือเพจ ระบบจะแจ้งเตือนจากหน้าที่ใช้งานจริงเมื่อ Supabase ตอบช้า ชนลิมิต หรือรับคำขอไม่ไหว</p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-start gap-3 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-3 text-xs leading-5 text-amber-100/80"><BellRing className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" /><span>ถ้าเห็นข้อความว่า SB ตอบไม่ไหวหรือชนลิมิต ให้รีสตาร์ท service ก่อน แล้วจึงกดโหลดหรือทำรายการใหม่</span></div>
        <div className="flex items-start gap-3 rounded-xl border border-orange-400/15 bg-black/20 p-3 text-xs leading-5 text-orange-100/70"><LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-orange-300" /><span>ค่าการเชื่อมต่อจริงอยู่บน server deployment เท่านั้น ห้ามใส่ service-role key ใน frontend</span></div>
      </CardContent>
    </Card>
  </div>;
}
