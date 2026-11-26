const { neon } = require('@neondatabase/serverless');

let cachedSql = null;
let initPromise = null;

function getSql() {
    if (!process.env.DATABASE_URL) {
        const err = new Error('DATABASE_URL belum dikonfigurasi di .env / Vercel Environment Variables.');
        err.code = 'MISSING_ENV';
        throw err;
    }
    if (!cachedSql) {
        cachedSql = neon(process.env.DATABASE_URL);
    }
    return cachedSql;
}

const INITIAL_MOVIES = [
    {
        title: 'Kelulusan 2025',
        category: 'Kenangan Spesial',
        raw_url: 'https://drive.google.com/file/d/1ecL1j50pWvLL5F-dwuDAhgpxn3nHG-ym/view?usp=sharing',
        embed_url: 'https://drive.google.com/file/d/1ecL1j50pWvLL5F-dwuDAhgpxn3nHG-ym/preview?autoplay=1',
        source_type: 'drive',
        thumbnail_url: 'assets/poster_3.png',
        description: 'Dokumentasi momen kelulusan siswa-siswi SDN 231 Sukaasih angkatan 2025 yang penuh kenangan indah.',
        release_year: '2025',
        is_featured: false
    },
    {
        title: 'Paturay Tineung',
        category: 'Kenangan Spesial',
        raw_url: 'https://drive.google.com/file/d/1rLtmppKIiG8tjdBIRATY27f-Mn_eYvBP/view?usp=sharing',
        embed_url: 'https://drive.google.com/file/d/1rLtmppKIiG8tjdBIRATY27f-Mn_eYvBP/preview?autoplay=1',
        source_type: 'drive',
        thumbnail_url: 'assets/poster_2.png',
        description: 'Persembahan acara perpisahan Paturay Tineung yang hangat, ceria, dan tak terlupakan.',
        release_year: '2025',
        is_featured: false
    },
    {
        title: '64 Detak, Satu Ruang',
        category: 'Kenangan Spesial',
        raw_url: 'https://drive.google.com/file/d/1XnVrIFiJfEBxGMA0TIWM-rpwXm_byhwk/preview?autoplay=1',
        embed_url: 'https://drive.google.com/file/d/1XnVrIFiJfEBxGMA0TIWM-rpwXm_byhwk/preview?autoplay=1',
        source_type: 'drive',
        thumbnail_url: 'assets/WhatsApp Image 2026-06-02 at 10.09.38 (1).jpeg',
        description: 'Sebuah kenangan manis tentang persahabatan, tawa, dan cerita yang kita ukir bersama. Selamat melangkah ke jenjang baru, teman-teman!',
        release_year: '2026',
        is_featured: true
    }
];

async function ensureInitialized() {
    if (initPromise) {
        return initPromise;
    }

    initPromise = (async () => {
        const sql = getSql();
        await sql`
            CREATE TABLE IF NOT EXISTS movies (
                id SERIAL PRIMARY KEY,
                title TEXT NOT NULL,
                category TEXT NOT NULL DEFAULT 'Kenangan Spesial',
                raw_url TEXT NOT NULL,
                embed_url TEXT NOT NULL,
                source_type TEXT NOT NULL CHECK (source_type IN ('drive', 'youtube')),
                thumbnail_url TEXT DEFAULT '',
                description TEXT DEFAULT '',
                release_year TEXT DEFAULT '2026',
                is_featured BOOLEAN NOT NULL DEFAULT FALSE,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
        `;

        const countRows = await sql`SELECT COUNT(*)::int AS count FROM movies`;
        if (countRows[0] && countRows[0].count === 0) {
            for (const item of INITIAL_MOVIES) {
                await sql`
                    INSERT INTO movies (
                        title, category, raw_url, embed_url, source_type,
                        thumbnail_url, description, release_year, is_featured
                    ) VALUES (
                        ${item.title}, ${item.category}, ${item.raw_url}, ${item.embed_url},
                        ${item.source_type}, ${item.thumbnail_url}, ${item.description},
                        ${item.release_year}, ${item.is_featured}
                    )
                `;
            }
        }
    })().catch(err => {
        initPromise = null;
        throw err;
    });

    return initPromise;
}

module.exports = {
    getSql,
    ensureInitialized
};
