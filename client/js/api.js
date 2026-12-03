async function api(url, options) {
    const opts = Object.assign({}, options);
    const headers = Object.assign({}, opts.headers);
    const token = localStorage.getItem('token');

    if (token && !headers.Authorization) {
        headers.Authorization = token;
    }

    if (opts.body && typeof opts.body === 'string' && !headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
    }

    opts.headers = headers;
    const response = await fetch(url, opts);

    if (response.status === 401) {
        localStorage.removeItem('token');
        fetch('/api/logout', { method: 'POST' }).finally(function () {
            window.location.href = '/login.html';
        });
        throw new Error('Unauthorized');
    }

    return response;
}

window.api = api;
