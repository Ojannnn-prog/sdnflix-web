const crypto = require('crypto');

const COOKIE_NAME = 'sdnflix_admin';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function getAuthSecret() {
    if (process.env.AUTH_SECRET && process.env.AUTH_SECRET.trim()) {
        return process.env.AUTH_SECRET.trim();
    }
    const fallbackSeed = process.env.ADMIN_PASSWORD || '';
    if (!fallbackSeed) {
        const err = new Error('AUTH_SECRET atau ADMIN_PASSWORD belum dikonfigurasi.');
        err.code = 'MISSING_ENV';
        throw err;
    }
    return crypto.createHash('sha256').update(`${fallbackSeed}:sdnflix-session`).digest('hex');
}

function safeCompareText(a, b) {
    const hashA = crypto.createHash('sha256').update(String(a || '')).digest();
    const hashB = crypto.createHash('sha256').update(String(b || '')).digest();
    return crypto.timingSafeEqual(hashA, hashB);
}

function verifyCredentials(username, password) {
    const expectedUser = (process.env.ADMIN_USERNAME || '').trim();
    const expectedPass = process.env.ADMIN_PASSWORD || '';
    if (!expectedUser || !expectedPass) {
        const err = new Error('ADMIN_USERNAME atau ADMIN_PASSWORD belum dikonfigurasi di .env / Vercel Environment Variables.');
        err.code = 'MISSING_ENV';
        throw err;
    }
    return safeCompareText(String(username || '').trim(), expectedUser) && safeCompareText(password, expectedPass);
}

function signToken(username) {
    const payload = {
        u: username,
        exp: Date.now() + SESSION_TTL_MS
    };
    const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const signature = crypto
        .createHmac('sha256', getAuthSecret())
        .update(encodedPayload)
        .digest('base64url');
    return `${encodedPayload}.${signature}`;
}

function verifyToken(token) {
    if (!token || typeof token !== 'string' || !token.includes('.')) {
        return null;
    }
    const [encodedPayload, signature] = token.split('.');
    if (!encodedPayload || !signature) {
        return null;
    }

    let expectedSig;
    try {
        expectedSig = crypto
            .createHmac('sha256', getAuthSecret())
            .update(encodedPayload)
            .digest('base64url');
    } catch {
        return null;
    }

    const sigBuf = Buffer.from(signature);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
        return null;
    }

    try {
        const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
        if (!parsed.u || !parsed.exp || Date.now() > parsed.exp) {
            return null;
        }
        return { username: parsed.u };
    } catch {
        return null;
    }
}

function parseCookies(req) {
    const header = req.headers && req.headers.cookie;
    const cookies = {};
    if (!header) return cookies;

    header.split(';').forEach(part => {
        const idx = part.indexOf('=');
        if (idx === -1) return;
        const key = part.slice(0, idx).trim();
        const val = part.slice(idx + 1).trim();
        if (key) {
            try {
                cookies[key] = decodeURIComponent(val);
            } catch {
                cookies[key] = val;
            }
        }
    });
    return cookies;
}

function getSession(req) {
    const cookies = parseCookies(req);
    return verifyToken(cookies[COOKIE_NAME]);
}

function isHttpsRequest(req) {
    const proto = req.headers && (req.headers['x-forwarded-proto'] || '');
    if (proto) {
        return proto.split(',')[0].trim().toLowerCase() === 'https';
    }
    return Boolean(req.socket && req.socket.encrypted);
}

function createSessionCookie(token, req) {
    const parts = [
        `${COOKIE_NAME}=${encodeURIComponent(token)}`,
        'Path=/',
        'HttpOnly',
        'SameSite=Lax',
        `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`
    ];
    if (isHttpsRequest(req)) {
        parts.push('Secure');
    }
    return parts.join('; ');
}

function clearSessionCookie(req) {
    const parts = [
        `${COOKIE_NAME}=`,
        'Path=/',
        'HttpOnly',
        'SameSite=Lax',
        'Max-Age=0'
    ];
    if (isHttpsRequest(req)) {
        parts.push('Secure');
    }
    return parts.join('; ');
}

module.exports = {
    verifyCredentials,
    signToken,
    getSession,
    createSessionCookie,
    clearSessionCookie
};
