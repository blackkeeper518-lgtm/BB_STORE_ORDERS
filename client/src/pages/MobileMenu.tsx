import MobileAppShell from "@/components/MobileAppShell";
import { appNavigationSections } from "@/config/app-navigation";
import { ChevronRight } from "lucide-react";
import "@/styles/mobile-menu.css";

export default function MobileMenu() {
  return <MobileAppShell title="ศูนย์เมนูระบบ">
    <main className="mobile-menu-app">
      <div className="mobile-menu-shell">
        <section className="mobile-menu-intro">
          <strong>เลือกโต๊ะที่ต้องการทำงาน</strong>
          <span>เมนูนี้แยกจากหน้าคุยแชท แต่ยังใช้ธีมและข้อมูลกลางชุดเดียวกัน</span>
        </section>

        <div className="mobile-menu-sections">
          {appNavigationSections.map(section => (
            <section className="mobile-menu-section" key={section.label}>
              <div className="mobile-menu-section-title"><span>{section.label}</span><small>{section.items.length} รายการ</small></div>
              <div className="mobile-menu-grid">
                {section.items.map(item => {
                  const Icon = item.icon;
                  return <a className="mobile-menu-card" href={item.path} key={item.path}>
                    <span className="mobile-menu-card-icon"><Icon /></span>
                    <span className="mobile-menu-card-copy"><strong>{item.label}</strong><small>{item.description}</small></span>
                    <ChevronRight className="mobile-menu-card-arrow" />
                  </a>;
                })}
              </div>
            </section>
          ))}
        </div>

        <footer className="mobile-menu-footer">ข้อมูลเมนูจาก app-navigation · ธีมซิงก์กับ Room 4 · แชททำงานแยกใน Mobile Inbox</footer>
      </div>
    </main>
  </MobileAppShell>;
}
