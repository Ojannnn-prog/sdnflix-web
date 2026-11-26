const { clearSessionCookie } = require('../../lib/auth');
const { sendJson } = require('../../lib/http');

module.exports = async function handler(req, res) {
    if (req.method !== 'POST') {
        return sendJson(res, 405, { error: 'Method tidak diizinkan.' });
    }

    return sendJson(
        res,
        200,
        { ok: true },
        { 'Set-Cookie': clearSessionCookie(req) }
    );
};
