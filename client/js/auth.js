(function requireAuth() {
    document.documentElement.style.visibility = 'hidden';
    var token = localStorage.getItem('token');
    if (!token) {
        window.location.replace('/login.html');
        return;
    }

    fetch('/api/user', { headers: { Authorization: token } })
        .then(function (res) {
            if (!res.ok) throw new Error('unauthorized');
            document.documentElement.style.visibility = '';
        })
        .catch(function () {
            localStorage.removeItem('token');
            window.location.replace('/login.html');
        });
})();

function bindLogout() {
    const btn = document.getElementById('logoutButton');
    if (!btn) return;
    btn.addEventListener('click', function (e) {
        e.preventDefault();
        if (confirm('Are you sure you want to logout?')) {
            fetch('/api/logout', { method: 'POST' }).finally(function () {
                localStorage.removeItem('token');
                window.location.href = '/index.html';
            });
        }
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindLogout);
} else {
    bindLogout();
}
