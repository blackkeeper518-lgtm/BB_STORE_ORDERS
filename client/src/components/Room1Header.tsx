import { useEffect, useState } from "react";
import { OrderControlHero } from "@/components/OrderControlHero";

export function Room1Header() {
  const [clock, setClock] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  return <OrderControlHero clock={clock} />;
}
