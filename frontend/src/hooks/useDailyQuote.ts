import { useEffect, useState } from "react";
import {
  getDailyQuote,
  localDateKey,
  type DailyQuote,
} from "../data/dailyQuotes";

export interface DailyQuoteState {
  quote: DailyQuote;
  date: Date;
  dateKey: string;
}

export function useDailyQuote(): DailyQuoteState {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timer = 0;
    let active = true;

    function update() {
      if (!active) return;
      const current = new Date();
      setNow(current);
      window.clearTimeout(timer);
      const nextMidnight = new Date(current);
      nextMidnight.setHours(24, 0, 0, 0);
      timer = window.setTimeout(
        update,
        Math.max(1_000, nextMidnight.getTime() - current.getTime() + 250),
      );
    }

    function onVisibilityChange() {
      if (document.visibilityState === "visible") update();
    }

    update();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      active = false;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  return { quote: getDailyQuote(now), date: now, dateKey: localDateKey(now) };
}
