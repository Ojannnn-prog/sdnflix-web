/**
 * Parse and normalize Google Drive or YouTube links (or raw <iframe> embed snippets)
 * into clean embed URLs suitable for iframe playback.
 */

const DRIVE_ID_REGEX = /^[a-zA-Z0-9_-]{10,}$/;
const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

function extractIframeSrc(rawInput) {
    const trimmed = String(rawInput || '').trim();
    if (!trimmed.toLowerCase().includes('<iframe')) {
        return trimmed;
    }
    const srcMatch = trimmed.match(/src\s*=\s*["']([^"']+)["']/i);
    return srcMatch ? srcMatch[1].trim() : trimmed;
}

function normalizeScheme(urlString) {
    if (/^https?:\/\//i.test(urlString)) {
        return urlString;
    }
    if (/^\/\//.test(urlString)) {
        return 'https:' + urlString;
    }
    return 'https://' + urlString;
}

function parseGoogleDrive(urlObj) {
    const host = urlObj.hostname.toLowerCase();
    if (host !== 'drive.google.com' && host !== 'docs.google.com') {
        return null;
    }

    const pathname = urlObj.pathname;

    if (/\/folders\//i.test(pathname)) {
        return {
            ok: false,
            error: 'Link folder Google Drive tidak bisa diputar langsung di pemutar film. Masukkan link file videonya (contoh: .../file/d/ID/view).'
        };
    }

    let fileId = null;

    const filePathMatch = pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (filePathMatch) {
        fileId = filePathMatch[1];
    }

    if (!fileId) {
        const queryId = urlObj.searchParams.get('id');
        if (queryId) {
            fileId = queryId.trim();
        }
    }

    if (!fileId || !DRIVE_ID_REGEX.test(fileId)) {
        return {
            ok: false,
            error: 'ID file Google Drive tidak ditemukan atau tidak valid. Pastikan link berasal dari file video Google Drive.'
        };
    }

    return {
        ok: true,
        sourceType: 'drive',
        videoId: fileId,
        embedUrl: `https://drive.google.com/file/d/${fileId}/preview?autoplay=1`,
        suggestedThumbnail: ''
    };
}

function parseYouTube(urlObj) {
    const host = urlObj.hostname.toLowerCase().replace(/^www\./, '');
    const validHosts = ['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'youtu.be'];
    if (!validHosts.includes(host)) {
        return null;
    }

    let videoId = null;
    const segments = urlObj.pathname.split('/').filter(Boolean);

    if (host === 'youtu.be') {
        videoId = segments[0] || null;
    } else if (urlObj.pathname === '/watch') {
        videoId = urlObj.searchParams.get('v');
    } else if (segments.length >= 2 && ['embed', 'shorts', 'live', 'v'].includes(segments[0])) {
        videoId = segments[1];
    }

    if (!videoId || !YOUTUBE_ID_REGEX.test(videoId)) {
        return {
            ok: false,
            error: 'ID video YouTube tidak valid. Gunakan link watch, youtu.be, shorts, live, atau embed.'
        };
    }

    return {
        ok: true,
        sourceType: 'youtube',
        videoId,
        embedUrl: `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`,
        suggestedThumbnail: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
    };
}

function parseAndNormalizeVideoUrl(rawInput) {
    const extracted = extractIframeSrc(rawInput);
    if (!extracted) {
        return { ok: false, error: 'Link video wajib diisi.' };
    }

    let urlObj;
    try {
        urlObj = new URL(normalizeScheme(extracted));
    } catch {
        return { ok: false, error: 'Format URL tidak valid. Masukkan link Google Drive atau YouTube yang benar.' };
    }

    if (urlObj.protocol !== 'http:' && urlObj.protocol !== 'https:') {
        return { ok: false, error: 'URL harus menggunakan protokol http atau https.' };
    }

    const driveResult = parseGoogleDrive(urlObj);
    if (driveResult) {
        return driveResult;
    }

    const youtubeResult = parseYouTube(urlObj);
    if (youtubeResult) {
        return youtubeResult;
    }

    return {
        ok: false,
        error: 'Hanya link Google Drive atau YouTube (link biasa maupun embed) yang didukung.'
    };
}

module.exports = {
    parseAndNormalizeVideoUrl
};
