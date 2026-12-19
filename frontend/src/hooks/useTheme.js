import { useCallback, useEffect, useState } from "react";

// Dark/Light theme ka hook — choice localStorage me save hoti hai.
// Pehli baar system ki setting (prefers-color-scheme) follow karta hai.
export function useTheme() {
  const [theme, setTheme] = useState(() =>
    document.documentElement.classList.contains("dark") ? "dark" : "light"
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#0b0b12" : "#ffffff");
    try {
      localStorage.setItem("aichat-theme", theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  const toggleTheme = useCallback(() => setTheme((t) => (t === "dark" ? "light" : "dark")), []);
  return { theme, toggleTheme };
}
