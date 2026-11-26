import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { parseAndNormalizeVideoUrl } = require('../lib/videoUrl.js');

test('normalizes Google Drive /view, /preview, /edit, open?id, and uc?id links', () => {
    const id = '1rLtmppKIiG8tjdBIRATY27f-Mn_eYvBP';
    const expected = `https://drive.google.com/file/d/${id}/preview?autoplay=1`;

    const variants = [
        `https://drive.google.com/file/d/${id}/view?usp=sharing`,
        `https://drive.google.com/file/d/${id}/view?usp=drive_link`,
        `https://drive.google.com/file/d/${id}/preview`,
        `https://drive.google.com/file/d/${id}/edit`,
        `https://drive.google.com/open?id=${id}`,
        `https://drive.google.com/uc?id=${id}&export=download`,
        `<iframe src="https://drive.google.com/file/d/${id}/preview" width="640" height="480"></iframe>`
    ];

    for (const url of variants) {
        const res = parseAndNormalizeVideoUrl(url);
        assert.equal(res.ok, true, `Expected valid Drive URL: ${url}`);
        assert.equal(res.sourceType, 'drive');
        assert.equal(res.embedUrl, expected);
    }
});

test('rejects Google Drive folder links', () => {
    const res = parseAndNormalizeVideoUrl('https://drive.google.com/drive/folders/1eby_OibzzwxbTKVpJ0WWhj38ZBpyuQje?usp=sharing');
    assert.equal(res.ok, false);
});

test('normalizes YouTube watch, youtu.be, shorts, live, embed, and iframe snippets', () => {
    const id = 'EHRldTCdSUk';
    const expected = `https://www.youtube.com/embed/${id}?autoplay=1&rel=0`;

    const variants = [
        `https://www.youtube.com/watch?v=${id}`,
        `https://www.youtube.com/watch?v=${id}&t=25s`,
        `https://youtu.be/${id}?si=abc123`,
        `https://www.youtube.com/shorts/${id}`,
        `https://www.youtube.com/live/${id}`,
        `https://www.youtube.com/embed/${id}`,
        `<iframe width="560" height="315" src="https://www.youtube.com/embed/${id}?si=xyz" frameborder="0"></iframe>`
    ];

    for (const url of variants) {
        const res = parseAndNormalizeVideoUrl(url);
        assert.equal(res.ok, true, `Expected valid YouTube URL: ${url}`);
        assert.equal(res.sourceType, 'youtube');
        assert.equal(res.embedUrl, expected);
        assert.equal(res.suggestedThumbnail, `https://img.youtube.com/vi/${id}/hqdefault.jpg`);
    }
});

test('rejects non-Drive / non-YouTube URLs', () => {
    const res = parseAndNormalizeVideoUrl('https://example.com/video.mp4');
    assert.equal(res.ok, false);
});
