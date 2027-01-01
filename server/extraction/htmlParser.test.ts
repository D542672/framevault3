import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanText,
  extractJsonLdVideos,
  extractOpenGraph,
  formatDuration,
  parseDurationToSeconds,
} from './htmlParser';
import { parsePornhubListingHtml } from './adapters/pornhubAdapter';
import { parseXVideosListingHtml } from './adapters/xvideosAdapter';

test('duration parsing and formatting handle ISO 8601 and clock strings', () => {
  assert.equal(parseDurationToSeconds('PT1H02M05S'), 3725);
  assert.equal(parseDurationToSeconds('PT12M30S'), 750);
  assert.equal(parseDurationToSeconds('14:22'), 862);
  assert.equal(parseDurationToSeconds('1:05:10'), 3910);
  assert.equal(parseDurationToSeconds('8 min 15 sec'), 495);
  assert.equal(formatDuration(3725), '1:02:05');
  assert.equal(formatDuration(862), '14:22');
});

test('cleanText strips HTML markup safely', () => {
  assert.equal(cleanText('<b>Hello</b> <script>alert(1)</script> world'), 'Hello alert(1) world');
});

test('extractJsonLdVideos and extractOpenGraph extract structured metadata', () => {
  const html = `
    <html>
      <head>
        <meta property="og:title" content="Sample Title" />
        <meta property="og:description" content="Sample Description" />
        <meta property="og:image" content="https://www.pornhub.com/thumb.jpg" />
        <script type="application/ld+json">
          {"@type":"VideoObject","name":"Clip A","duration":"PT5M10S","url":"https://www.pornhub.com/view_video.php?viewkey=1","keywords":"hd, studio"}
        </script>
      </head>
    </html>
  `;
  const videos = extractJsonLdVideos(html);
  assert.equal(videos.length, 1);
  assert.equal(videos[0].title, 'Clip A');
  assert.equal(videos[0].duration, 310);
  assert.deepEqual(videos[0].keywords, ['hd', 'studio']);

  const og = extractOpenGraph(html);
  assert.equal(og.title, 'Sample Title');
  assert.equal(og.image, 'https://www.pornhub.com/thumb.jpg');
});

test('parsePornhubListingHtml parses Pornhub-shaped HTML fixtures cleanly', () => {
  const fixture = `
    <ul>
      <li class="pcVideoListItem" data-video-vkey="abc123">
        <a href="/view_video.php?viewkey=abc123" title="Sample Listing One">
          <img data-src="https://www.pornhub.com/static/a.jpg" alt="Sample Listing One" />
        </a>
        <var class="duration">11:45</var>
        <span class="title"><a href="/view_video.php?viewkey=abc123">Sample Listing One</a></span>
        <div class="usernameWrap"><a>Creator One</a></div>
      </li>
    </ul>
  `;
  const result = parsePornhubListingHtml(fixture);
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].id, 'pornhub-abc123');
  assert.equal(result.items[0].title, 'Sample Listing One');
  assert.equal(result.items[0].duration, 705);
  assert.equal(result.items[0].durationLabel, '11:45');
  assert.equal(result.method, 'html');
});

test('parseXVideosListingHtml parses XVideos-shaped HTML fixtures cleanly', () => {
  const fixture = `
    <div>
      <div class="thumb-block" data-id="998877">
        <div class="thumb">
          <a href="/video998877/sample_entry"><img data-src="https://www.xvideos.com/static/b.jpg" alt="Sample Entry" /></a>
        </div>
        <div class="thumb-under">
          <p class="title"><a href="/video998877/sample_entry" title="Sample Entry">Sample Entry</a></p>
          <span class="duration">6:30</span>
          <span class="name">Studio Two</span>
        </div>
      </div>
    </div>
  `;
  const result = parseXVideosListingHtml(fixture);
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].id, 'xvideos-998877');
  assert.equal(result.items[0].title, 'Sample Entry');
  assert.equal(result.items[0].duration, 390);
  assert.equal(result.items[0].author, 'Studio Two');
  assert.equal(result.method, 'html');
});
