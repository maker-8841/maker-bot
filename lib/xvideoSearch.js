
const pending = new Map();

const TTL = 5 * 60 * 1000;
const MAX_SIZE = 60 * 1024 * 1024;

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const SEARCH_URLS = [
  'https://www.xvideos.com/',
  'https://xvideos.com/',
  'https://www.xvideos.com/search/'
];

function decodeHTML(value = '') {
  return String(value)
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
  let url = String(value)
    .replace(/\\\//g, '/')
    .replace(/\\u0026/g, '&')
    .replace(/&amp;/g, '&')
    .trim();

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

function absoluteVideoURL(value) {
  try {
    const url = new URL(value, 'https://www.xvideos.com');

    if (
      !['www.xvideos.com', 'xvideos.com'].includes(
        url.hostname.toLowerCase()
      )
    ) {
      return null;
    }

    if (!/\/video\./i.test(url.pathname)) {
      return null;
    }

    return url.href;
  } catch {
    return null;
  }
}

async function fetchPage(url, referer = 'https://www.xvideos.com/') {
  return fetch(url, {
    method: 'GET',
    headers: {
      'User-Agent': USER_AGENT,
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
      'Referer': referer,
      'Cache-Control': 'no-cache',
      'Pragma': 'no-cache'
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(20000)
  });
}

export async function searchXVideos(query) {
  const searchTerm = String(query || '').trim();

  if (!searchTerm) {
    throw new Error('Enter the name of the video you want to search for.');
  }

  const errors = [];
  let html = '';
  let successfulURL = '';

  for (const baseURL of SEARCH_URLS) {
    try {
      const url = new URL(baseURL);
      url.searchParams.set('k', searchTerm);

      const response = await fetchPage(url.href);

      if (!response.ok) {
        errors.push(`HTTP ${response.status} (${url.hostname}${url.pathname})`);
        continue;
      }

      const contentType = response.headers.get('content-type') || '';

      if (
        contentType &&
        !contentType.includes('text/html') &&
        !contentType.includes('application/xhtml+xml')
      ) {
        errors.push(`Invalid content type: ${contentType}`);
        continue;
      }

      const pageHTML = await response.text();

      if (!pageHTML || pageHTML.length < 100) {
        errors.push('The search page returned insufficient content.');
        continue;
      }

      if (/captcha|access denied|verify you are human/i.test(pageHTML)) {
        errors.push('XVideos imezuia ombi au inahitaji uthibitisho.');
        continue;
      }

      html = pageHTML;
      successfulURL = url.href;
      break;
    } catch (error) {
      errors.push(error.message);
    }
  }

  if (!html) {
    throw new Error(
      `Unable to open XVideos search. ${errors.join(' | ')}`
    );
  }

  const results = [];
  const seen = new Set();

  const anchorRegex = /<a\b[^>]*href\s*=\s*(["'])(.*?)\1[^>]*>/gi;
  let match;

  while (
    (match = anchorRegex.exec(html)) !== null &&
    results.length < 13
  ) {
    const tag = match[0];
    const rawURL = decodeHTML(match[2]);
    const videoURL = absoluteVideoURL(rawURL);

    if (!videoURL || seen.has(videoURL)) {
      continue;
    }

    seen.add(videoURL);

    let title = '';

    const titleMatch = tag.match(/\btitle\s*=\s*(["'])(.*?)\1/i);

    if (titleMatch) {
      title = decodeHTML(titleMatch[2]);
    }

    if (!title) {
      const ariaMatch = tag.match(/\baria-label\s*=\s*(["'])(.*?)\1/i);

      if (ariaMatch) {
        title = decodeHTML(ariaMatch[2]);
      }
    }

    if (!title) {
      const followingHTML = html.slice(
        match.index,
        Math.min(html.length, match.index + 1500)
      );

      const textMatch = followingHTML.match(
        /<(?:p|span|div)[^>]*class=["'][^"']*(?:title|video-title)[^"']*["'][^>]*>([\s\S]*?)<\/(?:p|span|div)>/i
      );

      if (textMatch) {
        title = decodeHTML(
          textMatch[1].replace(/<[^>]*>/g, ' ')
        ).trim();
      }
    }

    title = title
      .replace(/\s+/g, ' ')
      .trim();

    if (!title) {
      title = 'XVideos video';
    }

    if (unsafeTitle(title)) {
      continue;
    }

    results.push({
      title,
      url: videoURL
    });
  }

  if (!results.length) {
    throw new Error(
      `No videos were found. Try another search term. (${new URL(successfulURL).hostname})`
    );
  }

  return results;
}

export function saveXVideoSelection(m, results) {
  if (!Array.isArray(results) || !results.length) {
    throw new Error('Hakuna matokeo ya kuhifadhi.');
  }

  const key = selectionKey(m);

  pending.set(key, {
    results: results.slice(0, 13),
    expires: Date.now() + TTL
  });

  // Ondoa selections zilizoisha muda wake.
  for (const [savedKey, saved] of pending.entries()) {
    if (Date.now() > saved.expires) {
      pending.delete(savedKey);
    }
  }

  // Zuia map kukua bila kikomo.
  while (pending.size > 100) {
    const oldestKey = pending.keys().next().value;
    pending.delete(oldestKey);
  }
}

async function getVideoFile(videoURL) {
  const parsedURL = new URL(videoURL);

  if (
    !['www.xvideos.com', 'xvideos.com'].includes(
      parsedURL.hostname.toLowerCase()
    )
  ) {
    throw new Error('The video URL is not from XVideos.');
  }

  const response = await fetchPage(
    videoURL,
    'https://www.xvideos.com/'
  );

  if (!response.ok) {
    throw new Error(`Video page failed: HTTP ${response.status}`);
  }

  const html = await response.text();

  if (/captcha|access denied|verify you are human/i.test(html)) {
    throw new Error('XVideos blocked access to the video page.');
  }

  const titleMatch = html.match(
    /<title[^>]*>([\s\S]*?)<\/title>/i
  );

  const title = decodeHTML(titleMatch?.[1] || 'XVideos video')
    .replace(/\s*-\s*XVID.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (unsafeTitle(title)) {
    throw new Error(
      'This video was removed because the performers\' ages could not be verified.'
    );
  }

  let mediaURL = '';

  const videoRegex =
    /setVideo([^(]+)\(\s*(["'])(https?:\/\/.*?)\2\s*\)/gi;

  let match;
  const formats = [];

  while ((match = videoRegex.exec(html)) !== null) {
    const kind = match[1].toLowerCase();
    const link = cleanURL(match[3]);

    if (/hls|adaptive|h264.*m3u8/.test(kind)) {
      continue;
    }

    if (!/^https?:\/\//i.test(link)) {
      continue;
    }

    formats.push({
      kind,
      url: link,
      quality: /high|hd/.test(kind)
        ? 2
        : /low/.test(kind)
          ? 0
          : 1
    });
  }

  formats.sort((a, b) => b.quality - a.quality);

  mediaURL = formats[0]?.url || '';

  if (!mediaURL) {
    const flvMatch = html.match(
      /(?:flv_url|html5player\.setVideoUrlHigh)\s*=\s*["']?([^&"']+)/i
    );

    if (flvMatch) {
      mediaURL = cleanURL(flvMatch[1]);
    }
  }

  if (!mediaURL || !/^https?:\/\//i.test(mediaURL)) {
    throw new Error(
      'Unable to retrieve the video file from the video page.'
    );
  }

  const fileResponse = await fetch(mediaURL, {
    method: 'GET',
    headers: {
      'User-Agent': USER_AGENT,
      'Referer': videoURL,
      'Accept': '*/*'
    },
    redirect: 'follow'
  });

  if (!fileResponse.ok) {
    throw new Error(
      `Video download failed: HTTP ${fileResponse.status}`
    );
  }

  const contentLength = Number(
    fileResponse.headers.get('content-length') || 0
  );

  if (contentLength > MAX_SIZE) {
    throw new Error('The video is larger than 60 MB.');
  }

  const buffer = Buffer.from(
    await fileResponse.arrayBuffer()
  );

  if (!buffer.length) {
    throw new Error('The video could not be downloaded correctly.');
  }

  if (buffer.length > MAX_SIZE) {
    throw new Error('The video exceeds the 60 MB size limit.');
  }

  return {
    buffer,
    title
  };
}

export async function handlePendingXVideoReply(client, m, body) {
  const key = selectionKey(m);
  const saved = pending.get(key);

  if (!saved) {
    return false;
  }

  if (Date.now() > saved.expires) {
    pending.delete(key);

    await client.sendMessage(m.chat, {
      text: 'Your selection time has expired. Search again using .xvideo.'
    });

    return true;
  }

  const choice = String(body || '').trim();

  if (!/^\d{1,2}$/.test(choice)) {
    return false;
  }

  const number = Number(choice);

  if (number < 1 || number > saved.results.length) {
    await client.sendMessage(m.chat, {
      text: `Choose a number between 1 and ${saved.results.length}.`
    });

    return true;
  }

  const selected = saved.results[number - 1];

  if (!selected || !selected.url) {
    await client.sendMessage(m.chat, {
      text: 'That selection does not have a valid URL. Please search again.'
    });

    return true;
  }

  if (saved.busy) {
    await client.sendMessage(m.chat, {
      text: '⏳ Video nyingine bado inapakuliwa. Subiri imalizike kisha chagua tena.'
    });
    return true;
  }

  // Keep the search results alive after a successful download so the user
  // can select another result from the same list until the five-minute TTL.
  saved.busy = true;

  await client.sendMessage(m.chat, {
    text: '⏳ Downloading your selected video...'
  });

  try {
    const { buffer, title } = await getVideoFile(selected.url);

    await client.sendMessage(m.chat, {
      video: buffer,
      mimetype: 'video/mp4',
      caption:
        `╭─❏ 「 XVideos 」\n` +
        `│ 🎬 ${title.slice(0, 100)}\n` +
        `╰───────────────\n` +
        `> © Maker Bot`
    });

    saved.busy = false;
    pending.set(key, saved);
  } catch (error) {
    saved.busy = false;
    pending.set(key, saved);

    await client.sendMessage(m.chat, {
      text:
        `Failed to send the video: ${error.message}\n\n` +
        'Orodha yako bado ipo. Jaribu kuchagua namba nyingine.'
    });
  }

  return true;
}
