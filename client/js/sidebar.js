function isMobileNav() {
    return window.innerWidth < 768;
}

function toggleSidebar(open) {
    const sidebar = document.getElementById('appSidebar');
    const overlay = document.getElementById('sidebarOverlay');
    const main = document.getElementById('appMain');
    const footer = document.getElementById('appFooter');
    const edgeBtn = document.getElementById('sidebarEdgeToggle');
    const menuBtn = document.getElementById('sidebarMenuButton');
    if (!sidebar) return;

    const mobile = isMobileNav();
    if (typeof open !== 'boolean') {
        open = mobile ? sidebar.classList.contains('-translate-x-full') : sidebar.classList.contains('collapsed');
    }

    if (mobile) {
        sidebar.classList.remove('collapsed');
        sidebar.classList.toggle('-translate-x-full', !open);
        if (overlay) overlay.classList.toggle('hidden', !open);
        document.body.classList.toggle('overflow-hidden', open);
        if (main) main.classList.remove('rail');
        if (footer) footer.classList.remove('rail');
    } else {
        sidebar.classList.remove('-translate-x-full');
        sidebar.classList.toggle('collapsed', !open);
        if (overlay) overlay.classList.add('hidden');
        document.body.classList.remove('overflow-hidden');
        if (main) main.classList.toggle('rail', !open);
        if (footer) footer.classList.toggle('rail', !open);
        localStorage.setItem('sidebarOpen', open ? '1' : '0');
    }

    if (menuBtn) menuBtn.setAttribute('aria-expanded', mobile && open ? 'true' : 'false');
    if (edgeBtn) {
        const isExpanded = !sidebar.classList.contains('collapsed');
        edgeBtn.setAttribute('aria-label', isExpanded ? 'Collapse sidebar' : 'Expand sidebar');
    }
}

function initSidebar() {
    if (!document.getElementById('appSidebar')) return;
    if (isMobileNav()) toggleSidebar(false);
    else toggleSidebar(localStorage.getItem('sidebarOpen') !== '0');

    let lastMobile = isMobileNav();
    window.addEventListener('resize', function () {
        const mobile = isMobileNav();
        if (mobile === lastMobile) return;
        lastMobile = mobile;
        if (mobile) toggleSidebar(false);
        else toggleSidebar(localStorage.getItem('sidebarOpen') !== '0');
    });
}

window.isMobileNav = isMobileNav;
window.toggleSidebar = toggleSidebar;

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSidebar);
} else {
    initSidebar();
}
