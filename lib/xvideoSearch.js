
const pending = new Map();

const TTL = 5 * 60 * 1000;
const MAX_SIZE = 60 * 1024 * 1024;

function decodeHTML(value = '') {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) =>
      String.fromCharCode(Number(n))
    );
}

function cleanURL(value = '') {
  let url = value
    .replace(/\\\//g, '/')
    .replace(/\\u0026/g, '&')
    .replace(/&amp;/g, '&');

  try {
    url = decodeURIComponent(url);
  } catch {}

  return url;
}

function unsafeTitle(title = '') {
  return /\b(underage|minor|child|children|kid|kids|loli|lolita|schoolgirl|teenager|barely legal)\b/i.test(title);
}

function selectionKey(m) {
  return `${m.chat}:${m.sender}`;
}

export async function searchXVideos(query) {
  if (!query || !String(query).trim()) {
    throw new Error('Andika jina la video unayotafuta.');
  }

  const url = `https://www.xvideos.com/?k=${encodeURIComponent(String(query).trim())}`;

  const response = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml'
    },
    redirect: 'follow'
  });

  if (!response.ok) {
    throw new Error(`XVideos search failed: HTTP ${response.status}`);
  }

  const html = await response.text();

  if (/captcha|access denied|verify you are human/i.test(html)) {
    throw new Error('XVideos haijaruhusu ukurasa wa utafutaji kufunguka.');
  }

  const results = [];
  const seen = new Set();

  const anchorRegex = /<a\b[^>]*href=(["'])([^"']*\/video\.[^"']+)\1[^>]*>/gi;
  let match;

  while ((match = anchorRegex.exec(html)) !== null && results.length < 13) {
    const tag = match[0];
    let videoURL = decodeHTML(match[2]);

    if (videoURL.startsWith('//')) {
      videoURL = `https:${videoURL}`;
    } else if (videoURL.startsWith('/')) {
      videoURL = `https://www.xvideos.com${videoURL}`;
    }

    if (!/^https:\/\/(?:www\.)?xvideos\.com\/video\./i.test(videoURL)) continue;
    if (seen.has(videoURL)) continue;

    seen.add(videoURL);

    const titleMatch = tag.match(/\btitle=(["'])(.*?)\1/i);
    const title = decodeHTML(titleMatch?.[2] || 'XVideos video');

    if (unsafeTitle(title)) continue;

    results.push({
      title,
      url: videoURL
    });
  }

  if (!results.length) {
    throw new Error('Sijapata matokeo ya video. Jaribu jina jingine.');
  }

  return results;
}

export function saveXVideoSelection(m, results) {
  pending.set(selectionKey(m), {
    results,
    expires: Date.now() + TTL
  });
}

async function getVideoFile(videoURL) {
  const parsedURL = new URL(videoURL);

  if (!['www.xvideos.com', 'xvideos.com'].includes(parsedURL.hostname)) {
    throw new Error('Kiungo cha video si cha XVideos.');
  }

  const response = await fetch(videoURL, {
    headers: {
      'User-Agent': 'Mozilla/5.0',
      'Referer': 'https://www.xvideos.com/'
    },
    redirect: 'follow'
  });

  if (!response.ok) {
    throw new Error(`Video page failed: HTTP ${response.status}`);
  }

  const html = await response.text();

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = decodeHTML(titleMatch?.[1] || 'XVideos video')
    .replace(/\s*-\s*XVID.*$/i, '')
    .trim();

  if (unsafeTitle(title)) {
    throw new Error('Video hii imeondolewa kwa sababu umri wa wahusika hauko wazi.');
  }

  let mediaURL = '';

  const videoRegex = /setVideo([^(]+)\(\s*(["'])(https?:\/\/.*?)\2\s*\)/gi;
  let match;
  const formats = [];

  while ((match = videoRegex.exec(html)) !== null) {
    const kind = match[1].toLowerCase();
    const link = cleanURL(match[3]);

    if (/hls|adaptive/.test(kind)) continue;

    formats.push({
      kind,
      url: link,
      quality: /high|hd/.test(kind) ? 2 : /low/.test(kind) ? 0 : 1
    });
  }

  formats.sort((a, b) => b.quality - a.quality);
  mediaURL = formats[0]?.url || '';

  if (!mediaURL) {
    const flvMatch = html.match(/flv_url=([^&"']+)/i);
    if (flvMatch) mediaURL = cleanURL(flvMatch[1]);
  }

  if (!mediaURL || !/^https?:\/\//i.test(mediaURL)) {
    throw new Error('Sijaweza kupata video file kutoka ukurasa wa video.');
  }

  const fileResponse = await fetch(mediaURL, {
    headers: {
      'User-Agent': 'Mozilla/5.0',
      'Referer': videoURL
    },
    redirect: 'follow'
  });

  if (!fileResponse.ok) {
    throw new Error(`Video download failed: HTTP ${fileResponse.status}`);
  }

  const length = Number(fileResponse.headers.get('content-length') || 0);

  if (length > MAX_SIZE) {
    throw new Error('Video ni kubwa kuliko 60MB.');
  }

  const buffer = Buffer.from(await fileResponse.arrayBuffer());

  if (!buffer.length || buffer.length > MAX_SIZE) {
    throw new Error('Video imezidi ukubwa unaoruhusiwa au haijapakuliwa vizuri.');
  }

  return {
    buffer,
    title
  };
}

export async function handlePendingXVideoReply(client, m, body) {
  const key = selectionKey(m);
  const saved = pending.get(key);

  if (!saved) return false;

  if (Date.now() > saved.expires) {
    pending.delete(key);

    await client.sendMessage(m.chat, {
      text: 'Muda wa kuchagua video umeisha. Tafuta tena kwa kutumia .xvideo.'
    });

    return true;
  }

  const choice = String(body || '').trim();

  if (!/^\d{1,2}$/.test(choice)) return false;

  const number = Number(choice);

  if (number < 1 || number > saved.results.length) {
    await client.sendMessage(m.chat, {
      text: `Chagua namba kati ya 1 na ${saved.results.length}.`
    });

    return true;
  }

  pending.delete(key);

  await client.sendMessage(m.chat, {
    text: '⏳ Napakua video uliyochagua...'
  });

  try {
    const selected = saved.results[number - 1];
    const { buffer, title } = await getVideoFile(selected.url);

    await client.sendMessage(m.chat, {
      video: buffer,
      mimetype: 'video/mp4',
      caption: `╭─❏ 「 XVideos 」\n│ 🎬 ${title.slice(0, 100)}\n╰───────────────\n> © Maker Bot`
    });
  } catch (error) {
    pending.set(key, saved);

    await client.sendMessage(m.chat, {
      text: `Imeshindikana kutuma video: ${error.message}\n\nJaribu kuchagua video nyingine.`
    });
  }

  return true;
             }
      
