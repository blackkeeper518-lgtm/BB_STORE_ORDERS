import { BBNeonCircuitLogo } from "@/components/BBNeonCircuitLogo";
import { appNavigationSections } from "@/config/app-navigation";
import { ArrowLeft, ChevronRight, Menu } from "lucide-react";
import { useLocation } from "wouter";
import "@/styles/mobile-menu.css";

export default function MobileMenu() {
  const [, setLocation] = useLocation();

  return (
    <main className="mobile-menu-app">
      <div className="mobile-menu-shell">
        <header className="mobile-menu-header">
          <button type="button" className="mobile-menu-back" onClick={() => setLocation("/mobile-inbox")} aria-label="กลับไป Mobile Inbox">
            <ArrowLeft />
          </button>
          <div className="mobile-menu-brand">
            <span className="mobile-menu-logo" aria-hidden="true"><BBNeonCircuitLogo /></span>
            <div><small>BB STORE · ADMIN CONTROL</small><h1>ศูนย์เมนูระบบ</h1></div>
          </div>
          <Menu className="mobile-menu-header-icon" aria-hidden="true" />
        </header>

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
                  return <button type="button" className="mobile-menu-card" key={item.path} onClick={() => setLocation(item.path)}>
                    <span className="mobile-menu-card-icon"><Icon /></span>
                    <span className="mobile-menu-card-copy"><strong>{item.label}</strong><small>{item.description}</small></span>
                    <ChevronRight className="mobile-menu-card-arrow" />
                  </button>;
                })}
              </div>
            </section>
          ))}
        </div>

        <footer className="mobile-menu-footer">ข้อมูลเมนูจาก app-navigation · ธีมซิงก์กับ Room 4 · แชททำงานแยกใน Mobile Inbox</footer>
      </div>
    </main>
  );
}
