function sendJson(res, statusCode, payload, extraHeaders = {}) {
    const body = JSON.stringify(payload);
    res.statusCode = statusCode;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    Object.entries(extraHeaders).forEach(([key, value]) => {
        if (value !== undefined) {
            res.setHeader(key, value);
        }
    });
    res.end(body);
}

async function readJsonBody(req) {
    if (req.body !== undefined && req.body !== null) {
        if (Buffer.isBuffer(req.body)) {
            const raw = req.body.toString('utf8').trim();
            return raw ? JSON.parse(raw) : {};
        }
        if (typeof req.body === 'string') {
            const raw = req.body.trim();
            return raw ? JSON.parse(raw) : {};
        }
        if (typeof req.body === 'object') {
            return req.body;
        }
    }

    if (req.readableEnded) {
        return {};
    }

    return new Promise((resolve, reject) => {
        const chunks = [];
        req.on('data', chunk => chunks.push(chunk));
        req.on('end', () => {
            const raw = Buffer.concat(chunks).toString('utf8').trim();
            if (!raw) {
                resolve({});
                return;
            }
            try {
                resolve(JSON.parse(raw));
            } catch {
                reject(new Error('Invalid JSON body'));
            }
        });
        req.on('error', reject);
    });
}

module.exports = {
    sendJson,
    readJsonBody
};
