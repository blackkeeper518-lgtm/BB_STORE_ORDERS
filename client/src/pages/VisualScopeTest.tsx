import { useGlobalThemeRuntime } from "@/contexts/GlobalThemeRuntime";

const scopeCards = [
  {
    key: "root",
    label: "ROOT / PLAIN",
    description: "การ์ดใหม่บนหน้าเปล่า ไม่ครอบด้วยห้องแชทหรือ Order Control",
    className: "visual-scope-test-root",
  },
  {
    key: "order",
    label: "ORDER CONTROL SCOPE",
    description: "การ์ดใหม่ภายในขอบเขต .order-control-room เท่านั้น",
    className: "order-control-room visual-scope-test-order",
  },
  {
    key: "chat",
    label: "CHAT SCOPE",
    description: "การ์ดใหม่ภายในขอบเขต .chat-cosmos-shell เท่านั้น",
    className: "chat-cosmos-shell visual-scope-test-chat",
  },
] as const;

export default function VisualScopeTest() {
  const { theme, connected } = useGlobalThemeRuntime();
  const themeStyle = {
    "--visual-test-primary": theme.primary,
    "--visual-test-accent": theme.accent,
    "--visual-test-bg": theme.bg,
    "--visual-test-surface": theme.surface,
  } as React.CSSProperties;

  return (
    <main className="visual-scope-test-page" style={themeStyle}>
      <header className="visual-scope-test-header">
        <div>
          <p className="visual-scope-test-kicker">ST STORE · VISUAL SCOPE LAB</p>
          <h1>ห้องทดลองขอบการ์ด</h1>
          <p className="visual-scope-test-intro">
            หน้าเปล่าสำหรับแยกต้นเหตุเท่านั้น ไม่มีข้อมูลออเดอร์ แชท บิล หรือสต๊อก
          </p>
        </div>
        <div className="visual-scope-test-theme" data-testid="visual-test-theme">
          <span className="visual-scope-test-dot" />
          <div>
            <strong>{theme.name}</strong>
            <small>{connected ? "CONNECTED THEME" : "LOCAL THEME"} · {theme.themeKey}</small>
          </div>
        </div>
      </header>

      <section className="visual-scope-test-grid" aria-label="เปรียบเทียบขอบเขต CSS">
        {scopeCards.map((card) => (
          <section className={card.className} key={card.key}>
            <div className="visual-scope-test-label">{card.label}</div>
            <article className="visual-scope-test-card">
              <div className="visual-scope-test-card-mark">NEW CARD</div>
              <h2>การ์ดใหม่ ไม่มีคลาส legacy</h2>
              <p>{card.description}</p>
              <div className="visual-scope-test-readout">
                <span>border source</span>
                <b>var(--global-primary)</b>
              </div>
            </article>
          </section>
        ))}
      </section>

      <footer className="visual-scope-test-footer">
        ถ้าการ์ด ROOT สะอาด แต่ใบ ORDER หรือ CHAT มีขอบรั่ว แปลว่าต้นเหตุอยู่ใน scope นั้น ไม่ใช่การ์ดใหม่
      </footer>
    </main>
  );
}
