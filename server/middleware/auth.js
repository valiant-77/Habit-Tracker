const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;
const AUTH_COOKIE = 'token';

function parseCookies(req) {
    const header = req.headers.cookie;
    const cookies = {};
    if (!header) return cookies;
    header.split(';').forEach((part) => {
        const idx = part.indexOf('=');
        if (idx === -1) return;
        const key = part.slice(0, idx).trim();
        const value = part.slice(idx + 1).trim();
        if (key) cookies[key] = decodeURIComponent(value);
    });
    return cookies;
}

function cookieOptions(req) {
    const secure = req.secure || req.headers['x-forwarded-proto'] === 'https';
    return {
        httpOnly: true,
        sameSite: 'lax',
        secure,
        maxAge: 60 * 60 * 1000,
        path: '/',
    };
}

function setAuthCookie(req, res, token) {
    res.cookie(AUTH_COOKIE, token, cookieOptions(req));
}

function clearAuthCookie(res) {
    res.clearCookie(AUTH_COOKIE, { path: '/' });
}

function authenticate(req, res, next) {
    const token = req.header('Authorization');

    if (!token) {
        return res.status(401).json({ error: 'Access denied. No token provided.' });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (err) {
        res.status(400).json({ error: 'Invalid token.' });
    }
}

function requireAppPage(req, res, next) {
    const isAppHtml = req.path.startsWith('/app/') && req.path.endsWith('.html');
    if (!isAppHtml) return next();

    const token = parseCookies(req)[AUTH_COOKIE];
    if (!token) {
        return res.redirect('/login.html');
    }

    try {
        jwt.verify(token, JWT_SECRET);
        next();
    } catch (err) {
        clearAuthCookie(res);
        return res.redirect('/login.html');
    }
}

module.exports = {
    authenticate,
    JWT_SECRET,
    setAuthCookie,
    clearAuthCookie,
    requireAppPage,
};
