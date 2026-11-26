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
    const rawId = req.query && req.query.id;
    const movieId = Number.parseInt(String(rawId || ''), 10);
    if (!Number.isInteger(movieId) || movieId <= 0) {
        return sendJson(res, 400, { error: 'ID film tidak valid.' });
    }

    const session = getSession(req);
    if (!session) {
        return sendJson(res, 401, { error: 'Sesi admin tidak valid. Silakan login kembali.' });
    }

    try {
        await ensureInitialized();
        const sql = getSql();

        const existingRows = await sql`SELECT * FROM movies WHERE id = ${movieId} LIMIT 1`;
        if (existingRows.length === 0) {
            return sendJson(res, 404, { error: 'Film tidak ditemukan.' });
        }
        const existing = existingRows[0];

        if (req.method === 'PUT' || req.method === 'PATCH') {
            const body = await readJsonBody(req);
            const title = body.title !== undefined ? String(body.title).trim() : existing.title;
            const category = body.category !== undefined ? (String(body.category).trim() || 'Kenangan Spesial') : existing.category;
            const rawUrl = (body.videoUrl !== undefined || body.raw_url !== undefined)
                ? String(body.videoUrl !== undefined ? body.videoUrl : body.raw_url).trim()
                : existing.raw_url;
            const description = body.description !== undefined ? String(body.description).trim() : existing.description;
            const releaseYear = (body.releaseYear !== undefined || body.release_year !== undefined)
                ? String(body.releaseYear !== undefined ? body.releaseYear : body.release_year).trim()
                : existing.release_year;
            const isFeatured = body.isFeatured !== undefined ? Boolean(body.isFeatured) : existing.is_featured;

            if (!title) {
                return sendJson(res, 400, { error: 'Judul film wajib diisi.' });
            }

            const parsed = parseAndNormalizeVideoUrl(rawUrl);
            if (!parsed.ok) {
                return sendJson(res, 400, { error: parsed.error });
            }

            const thumbInput = body.thumbnailUrl !== undefined
                ? body.thumbnailUrl
                : (body.thumbnail_url !== undefined ? body.thumbnail_url : existing.thumbnail_url);
            const thumb = sanitizeThumbnailUrl(thumbInput, parsed.suggestedThumbnail);
            if (thumb === null) {
                return sendJson(res, 400, { error: 'Link thumbnail tidak valid. Gunakan path assets/ atau URL https://.' });
            }

            if (isFeatured) {
                await sql`UPDATE movies SET is_featured = FALSE WHERE is_featured = TRUE AND id != ${movieId}`;
            }

            const updated = await sql`
                UPDATE movies
                SET
                    title = ${title},
                    category = ${category},
                    raw_url = ${rawUrl},
                    embed_url = ${parsed.embedUrl},
                    source_type = ${parsed.sourceType},
                    thumbnail_url = ${thumb},
                    description = ${description},
                    release_year = ${releaseYear},
                    is_featured = ${isFeatured},
                    updated_at = NOW()
                WHERE id = ${movieId}
                RETURNING
                    id, title, category, raw_url, embed_url, source_type,
                    thumbnail_url, description, release_year, is_featured,
                    created_at, updated_at
            `;

            return sendJson(res, 200, { movie: updated[0] });
        }

        if (req.method === 'DELETE') {
            const deleted = await sql`
                DELETE FROM movies
                WHERE id = ${movieId}
                RETURNING id, is_featured
            `;

            if (deleted[0] && deleted[0].is_featured) {
                await sql`
                    UPDATE movies
                    SET is_featured = TRUE
                    WHERE id = (
                        SELECT id FROM movies ORDER BY created_at DESC, id DESC LIMIT 1
                    )
                `;
            }

            return sendJson(res, 200, { ok: true, deletedId: movieId });
        }

        return sendJson(res, 405, { error: 'Method tidak diizinkan.' });
    } catch (err) {
        console.error('Movie [id] API error:', err);
        const msg = err && err.code === 'MISSING_ENV'
            ? err.message
            : 'Gagal memperbarui data film.';
        return sendJson(res, 500, { error: msg });
    }
};
