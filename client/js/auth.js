(function requireAuth() {
    if (!localStorage.getItem('token')) {
        window.location.href = '/login.html';
    }
})();

function bindLogout() {
    const btn = document.getElementById('logoutButton');
    if (!btn) return;
    btn.addEventListener('click', function (e) {
        e.preventDefault();
        if (confirm('Are you sure you want to logout?')) {
            localStorage.removeItem('token');
            window.location.href = '/index.html';
        }
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindLogout);
} else {
    bindLogout();
}
