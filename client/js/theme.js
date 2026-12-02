(function applyStoredTheme() {
    try {
        var theme = localStorage.getItem('theme');
        if (theme === 'dark' || (!theme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
            document.documentElement.classList.add('dark');
        }
    } catch (e) {}
})();

function isDarkTheme() {
    return document.documentElement.classList.contains('dark');
}

function syncThemeToggle() {
    const dark = isDarkTheme();
    const sun = document.getElementById('themeIconSun');
    const moon = document.getElementById('themeIconMoon');
    if (sun) sun.classList.toggle('hidden', !dark);
    if (moon) moon.classList.toggle('hidden', dark);
    const btn = document.getElementById('themeToggle');
    if (btn) btn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
}

function toggleTheme() {
    document.documentElement.classList.toggle('dark');
    localStorage.setItem('theme', isDarkTheme() ? 'dark' : 'light');
    syncThemeToggle();
    window.dispatchEvent(new Event('themechange'));
}

window.isDarkTheme = isDarkTheme;
window.syncThemeToggle = syncThemeToggle;
window.toggleTheme = toggleTheme;

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncThemeToggle);
} else {
    syncThemeToggle();
}
