// 启动前同步深浅色主题，避免首屏闪烁（独立外链脚本以配合严格 CSP script-src 'self'）
(function () {
  try {
    var params = new URLSearchParams(window.location.search);
    var qTheme = params.get("theme");
    var stored = window.localStorage.getItem("aidle.registry.theme.v1");
    var chosen = qTheme === "light" || qTheme === "dark" ? qTheme : stored;
    if (chosen === "light") {
      document.documentElement.classList.add("light");
    } else if (chosen === "dark") {
      document.documentElement.classList.remove("light");
    } else if (
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: light)").matches
    ) {
      document.documentElement.classList.add("light");
    }
  } catch {
    // 隐私模式禁用存储时保持默认深色主题
  }
})();
