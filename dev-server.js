require('dotenv').config();

const http = require('http');
const fs = require('fs');
const path = require('path');

const loginHandler = require('./api/auth/login');
const logoutHandler = require('./api/auth/logout');
const meHandler = require('./api/auth/me');
const moviesIndexHandler = require('./api/movies/index');
const moviesIdHandler = require('./api/movies/[id]');

const ROOT_DIR = __dirname;
const PORT = Number(process.env.PORT || 3000);

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.mp4': 'video/mp4',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon'
};

function serveStatic(req, res, pathname) {
    let targetPath = decodeURIComponent(pathname);
    if (targetPath === '/') targetPath = '/index.html';
    if (targetPath === '/admin') targetPath = '/admin.html';

    const resolved = path.normalize(path.join(ROOT_DIR, targetPath));
    if (!resolved.startsWith(ROOT_DIR)) {
        res.statusCode = 403;
        res.end('Forbidden');
        return;
    }

    fs.stat(resolved, (err, stats) => {
        if (err || !stats.isFile()) {
            res.statusCode = 404;
            res.end('Not Found');
            return;
        }

        const ext = path.extname(resolved).toLowerCase();
        const mime = MIME_TYPES[ext] || 'application/octet-stream';

        // Support Range requests for local hero trailer MP4
        const range = req.headers.range;
        if (range && ext === '.mp4') {
            const parts = range.replace(/bytes=/, '').split('-');
            const start = parseInt(parts[0], 10);
            const end = parts[1] ? parseInt(parts[1], 10) : stats.size - 1;
            const chunkSize = (end - start) + 1;
            res.writeHead(206, {
                'Content-Range': `bytes ${start}-${end}/${stats.size}`,
                'Accept-Ranges': 'bytes',
                'Content-Length': chunkSize,
                'Content-Type': mime
            });
            fs.createReadStream(resolved, { start, end }).pipe(res);
            return;
        }

        res.writeHead(200, {
            'Content-Type': mime,
            'Content-Length': stats.size
        });
        fs.createReadStream(resolved).pipe(res);
    });
}

const server = http.createServer(async (req, res) => {
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = parsedUrl.pathname;
    req.query = Object.fromEntries(parsedUrl.searchParams.entries());

    try {
        if (pathname === '/api/auth/login') return await loginHandler(req, res);
        if (pathname === '/api/auth/logout') return await logoutHandler(req, res);
        if (pathname === '/api/auth/me') return await meHandler(req, res);
        if (pathname === '/api/movies') return await moviesIndexHandler(req, res);

        const movieMatch = pathname.match(/^\/api\/movies\/([^/]+)$/);
        if (movieMatch) {
            req.query.id = decodeURIComponent(movieMatch[1]);
            return await moviesIdHandler(req, res);
        }

        return serveStatic(req, res, pathname);
    } catch (err) {
        console.error('Server error:', err);
        if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Terjadi kesalahan pada server.' }));
        }
    }
});

if (require.main === module) {
    server.listen(PORT, () => {
        console.log(`SDNFlix dev server running at http://localhost:${PORT}`);
    });
}

module.exports = server;
