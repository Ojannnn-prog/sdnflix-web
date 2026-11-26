const { getSql, ensureInitialized } = require('../../lib/db');
const { getSession } = require('../../lib/auth');
const { parseAndNormalizeVideoUrl } = require('../../lib/videoUrl');
const { sendJson, readJsonBody } = require('../../lib/http');

function sanitizeThumbnailUrl(input, fallback) {
    const val = String(input || '').trim();
    if (!val) return fallback || '';
    if (val.startsWith('assets/') || /^https?:\/\//i.test(val)) {
        return val;
    }
    return null;
}

module.exports = async function handler(req, res) {
    try {
        await ensureInitialized();
        const sql = getSql();

        if (req.method === 'GET') {
            const movies = await sql`
                SELECT
                    id, title, category, raw_url, embed_url, source_type,
                    thumbnail_url, description, release_year, is_featured,
                    created_at, updated_at
                FROM movies
                ORDER BY is_featured DESC, created_at DESC, id DESC
            `;
            return sendJson(res, 200, { movies });
        }

        if (req.method === 'POST') {
            const session = getSession(req);
            if (!session) {
                return sendJson(res, 401, { error: 'Sesi admin tidak valid. Silakan login kembali.' });
            }

            const body = await readJsonBody(req);
            const title = String(body.title || '').trim();
            const category = String(body.category || 'Kenangan Spesial').trim() || 'Kenangan Spesial';
            const rawUrl = String(body.videoUrl || body.raw_url || '').trim();
            const description = String(body.description || '').trim();
            const releaseYear = String(body.releaseYear || body.release_year || new Date().getFullYear()).trim();
            const isFeatured = body.isFeatured !== undefined ? Boolean(body.isFeatured) : true;

            if (!title) {
                return sendJson(res, 400, { error: 'Judul film wajib diisi.' });
            }

            const parsed = parseAndNormalizeVideoUrl(rawUrl);
            if (!parsed.ok) {
                return sendJson(res, 400, { error: parsed.error });
            }

            const thumb = sanitizeThumbnailUrl(body.thumbnailUrl || body.thumbnail_url, parsed.suggestedThumbnail);
            if (thumb === null) {
                return sendJson(res, 400, { error: 'Link thumbnail tidak valid. Gunakan path assets/ atau URL https://.' });
            }

            if (isFeatured) {
                await sql`UPDATE movies SET is_featured = FALSE WHERE is_featured = TRUE`;
            }

            const inserted = await sql`
                INSERT INTO movies (
                    title, category, raw_url, embed_url, source_type,
                    thumbnail_url, description, release_year, is_featured
                ) VALUES (
                    ${title}, ${category}, ${rawUrl}, ${parsed.embedUrl}, ${parsed.sourceType},
                    ${thumb}, ${description}, ${releaseYear}, ${isFeatured}
                )
                RETURNING
                    id, title, category, raw_url, embed_url, source_type,
                    thumbnail_url, description, release_year, is_featured,
                    created_at, updated_at
            `;

            return sendJson(res, 201, { movie: inserted[0] });
        }

        return sendJson(res, 405, { error: 'Method tidak diizinkan.' });
    } catch (err) {
        console.error('Movies API error:', err);
        const msg = err && err.code === 'MISSING_ENV'
            ? err.message
            : 'Gagal memproses data film di database.';
        return sendJson(res, 500, { error: msg });
    }
};
