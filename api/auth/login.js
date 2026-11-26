const { verifyCredentials, signToken, createSessionCookie } = require('../../lib/auth');
const { sendJson, readJsonBody } = require('../../lib/http');

module.exports = async function handler(req, res) {
    if (req.method !== 'POST') {
        return sendJson(res, 405, { error: 'Method tidak diizinkan.' });
    }

    try {
        const body = await readJsonBody(req);
        const username = String(body.username || '').trim();
        const password = String(body.password || '');

        if (!username || !password) {
            return sendJson(res, 400, { error: 'Username dan password wajib diisi.' });
        }

        if (!verifyCredentials(username, password)) {
            return sendJson(res, 401, { error: 'Username atau password salah.' });
        }

        const token = signToken(username);
        const cookieHeader = createSessionCookie(token, req);

        return sendJson(
            res,
            200,
            { ok: true, user: { username } },
            { 'Set-Cookie': cookieHeader }
        );
    } catch (err) {
        console.error('Login error:', err);
        const msg = err && err.code === 'MISSING_ENV'
            ? err.message
            : 'Gagal memproses login admin.';
        return sendJson(res, 500, { error: msg });
    }
};
