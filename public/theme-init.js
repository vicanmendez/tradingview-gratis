// Aplica el tema persistido antes del primer paint. Lee SOLO nuestra clave.
try {
  var raw = localStorage.getItem("tv-gratis-chart-state");
  var state = raw ? JSON.parse(raw) : null;
  var theme = state && state.state && state.state.theme;
  var root = document.documentElement;
  if (theme === "light") {
    root.classList.remove("dark");
    root.classList.add("light");
  } else {
    root.classList.remove("light");
    root.classList.add("dark");
  }
} catch (e) {
  document.documentElement.classList.add("dark");
}
