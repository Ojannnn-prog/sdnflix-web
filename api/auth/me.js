const { getSession } = require('../../lib/auth');
const { sendJson } = require('../../lib/http');

module.exports = async function handler(req, res) {
    if (req.method !== 'GET') {
        return sendJson(res, 405, { error: 'Method tidak diizinkan.' });
    }

    const session = getSession(req);
    if (!session) {
        return sendJson(res, 200, { authenticated: false, user: null });
    }
    return sendJson(res, 200, { authenticated: true, user: session });
};
