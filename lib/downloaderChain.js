import { ytAudioLocal, ytVideoLocal, ytSearchLocal } from './ytdlpLocal.js';
import { getProxy, getProxies, markBad, proxyDispatcher } from './proxyPool.js';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const MOBILE_UA = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
const NEXRAY = 'https://api.nexray.eu.cc';
const ELLYTUBE_KEY = process.env.ELLYTUBE_API_KEY || 'Agustus2026';

export async function dlFetchJson(url, { headers = {}, timeout = 45000, allowProxy = true } = {}) {
  const attempt = async (proxy = null) => {
    const opts = {
      headers: { 'User-Agent': UA, Accept: 'application/json', ...headers },
      signal: AbortSignal.timeout(timeout)
    };

    if (proxy) {
      const dispatcher = await proxyDispatcher(proxy).catch(() => null);
      if (!dispatcher) throw new Error('proxy unavailable');
      opts.dispatcher = dispatcher;
    }

    const res = await fetch(url, opts);
    const text = await res.text();

    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(`invalid JSON (HTTP ${res.status})`);
    }

    if (!res.ok || data?.status === false) {
      throw new Error(data?.error || data?.message || `HTTP ${res.status}`);
    }

    return data;
  };

  try {
    return await attempt();
  } catch (e) {
    const msg = String(e?.message || '');
    const blocked = /HTTP (403|429|503)/.test(msg);

    if (blocked && !allowProxy) {
      await new Promise(r => setTimeout(r, 2000));
      return attempt();
    }

    if (!allowProxy) throw e;

    const proxies = await getProxies(3).catch(() => []);

    for (const proxy of proxies) {
      try {
        return await attempt(proxy);
      } catch (pe) {
        if (/proxy unavailable|fetch failed|timeout|aborted|ECONN|socket/i.test(String(pe?.message || ''))) {
          markBad(proxy);
        }
      }
    }

    if (blocked) {
      await new Promise(r => setTimeout(r, 2000));
      return attempt();
    }

    throw e;
  }
}

async function downloadOnce(url, { timeout = 120000, headers = {}, minBytes = 10000, proxy = null } = {}) {
  const opts = {
    headers: { 'User-Agent': UA, Accept: '*/*', ...headers },
    signal: AbortSignal.timeout(timeout)
  };

  if (proxy) {
    const dispatcher = await proxyDispatcher(proxy).catch(() => null);
    if (!dispatcher) throw new Error('proxy unavailable');
    opts.dispatcher = dispatcher;
  }

  const res = await fetch(url, opts);

  if (!res.ok) throw new Error(`download HTTP ${res.status}`);

  const buf = Buffer.from(await res.arrayBuffer());

  if (!buf.length) throw new Error('download empty');

  const head = buf.slice(0, 64).toString('utf8').toLowerCase();

  if (head.includes('<!doctype') || head.includes('<html')) {
    throw new Error('download returned HTML not media');
  }

  if (buf.length < minBytes) {
    throw new Error(`media too small (${buf.length} bytes)`);
  }

  return buf;
}

export async function dlDownload(url, { timeout = 120000, headers = {}, minBytes = 10000 } = {}) {
  try {
    return await downloadOnce(url, { timeout, headers, minBytes });
  } catch (e) {
    const proxies = await getProxies(3).catch(() => []);

    for (const proxy of proxies) {
      try {
        return await downloadOnce(url, { timeout, headers, minBytes, proxy });
      } catch {
        markBad(proxy);
      }
    }

    throw e;
  }
}

async function verifyOnce(link, { headers = {}, proxy = null } = {}) {
  const opts = {
    headers: { 'User-Agent': UA, Accept: '*/*', Range: 'bytes=0-65535', ...headers },
    signal: AbortSignal.timeout(30000)
  };

  if (proxy) {
    const dispatcher = await proxyDispatcher(proxy).catch(() => null);
    if (!dispatcher) throw new Error('proxy unavailable');
    opts.dispatcher = dispatcher;
  }

  const res = await fetch(link, opts);

  if (!res.ok && res.status !== 206) {
    throw new Error(`link HTTP ${res.status}`);
  }

  const buf = Buffer.from(await res.arrayBuffer());
  const head = buf.slice(0, 64).toString('utf8').toLowerCase();

  if (head.includes('<!doctype') || head.includes('<html')) {
    throw new Error('link returned HTML not media');
  }

  if (buf.length < 1000) {
    throw new Error('link media too small');
  }

  return true;
}

export async function verifyLink(link, { headers = {} } = {}) {
  if (!link || !/^https?:\/\//i.test(link)) {
    throw new Error('no link');
  }

  try {
    return await verifyOnce(link, { headers });
  } catch (e) {
    const proxies = await getProxies(3).catch(() => []);

    for (const proxy of proxies) {
      try {
        return await verifyOnce(link, { headers, proxy });
      } catch {
        markBad(proxy);
      }
    }

    throw e;
  }
}

export async function mediaBuffer(media) {
  if (media?.buffer) return media.buffer;

  if (!media?.link) throw new Error('no media link');

  return dlDownload(media.link, {
    headers: media.referer ? { Referer: media.referer } : {}
  });
}

export async function tryChain(label, attempts) {
  const errors = [];

  for (const attempt of attempts) {
    try {
      const out = await attempt();

      if (out) return out;

      errors.push('empty result');
    } catch (e) {
      errors.push(e?.message || String(e));
    }
  }

  throw new Error(`${label}: ${errors.join(' | ')}`);
}

export function pickLink(obj, keys) {
  if (!obj || typeof obj !== 'object') return null;

  for (const key of keys) {
    const v = obj[key];

    if (typeof v === 'string' && /^https?:\/\//i.test(v)) {
      return v;
    }
  }

  return null;
}

export function extractYtId(url) {
  const m = String(url || '').match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/|v\/|live\/))([A-Za-z0-9_-]{11})/
  );

  return m ? m[1] : null;
}

export function isYoutubeUrl(text) {
  return /(?:https?:\/\/)?(?:youtu\.be\/|(?:www\.|m\.)?youtube\.com\/)/i.test(String(text || ''));
}

async function nexrayYtmp3(url) {
  const d = await dlFetchJson(
    `${NEXRAY}/downloader/ytmp3?url=${encodeURIComponent(url)}`,
    { timeout: 60000 }
  );

  const r = d.result || {};
  const link = pickLink(r, ['url', 'download_url', 'download', 'link']);

  if (!link) throw new Error('nexray ytmp3: no link');

  await verifyLink(link);

  return {
    link,
    title: r.title || 'YouTube Audio',
    duration: r.duration || '',
    thumbnail: r.thumbnail || '',
    channel: r.channel || r.author || '',
    provider: 'nexray'
  };
}

async function nexrayYtplay(query) {
  const d = await dlFetchJson(
    `${NEXRAY}/downloader/ytplay?q=${encodeURIComponent(query)}`,
    { timeout: 60000 }
  );

  const r = d.result || {};
  const link = pickLink(r, ['download_url', 'url', 'download', 'link']);

  if (!link) throw new Error('nexray ytplay: no link');

  await verifyLink(link);

  return {
    link,
    title: r.title || query,
    duration: r.duration || '',
    thumbnail: r.thumbnail || '',
    channel: r.channel || '',
    videoUrl: r.url || '',
    provider: 'nexray-play'
  };
}

async function ellytube(url, type = 'audio', quality = '320kbps') {
  const params = new URLSearchParams({
    url,
    type,
    quality,
    apikey: ELLYTUBE_KEY
  });

  const d = await dlFetchJson(
    `https://ellytube.web.id/api/v1/youtube/download?${params}`,
    { timeout: 60000, allowProxy: false }
  );

  const r = d.result || d.data || {};
  const link = pickLink(r, ['download', 'downloadUrl', 'url', 'link', 'cdn', 'media']);

  if (!link) throw new Error('ellytube: no link');

  await verifyLink(link, {
    headers: { Referer: 'https://ellytube.web.id/' }
  });

  return {
    link,
    title: r.title || 'YouTube',
    duration: r.duration || '',
    thumbnail: r.thumbnail || '',
    channel: r.author || r.channel || '',
    provider: 'ellytube',
    referer: 'https://ellytube.web.id/'
  };
}

async function faaYtmp3(url) {
  const d = await dlFetchJson(
    `https://api-faa.my.id/faa/ytmp3?url=${encodeURIComponent(url)}`,
    { timeout: 60000 }
  );

  const r = d.result || {};
  const link = pickLink(r, ['mp3', 'url', 'download_url', 'download']);

  if (!link) throw new Error('faa ytmp3: no link');

  await verifyLink(link);

  return {
    link,
    title: r.title || 'YouTube Audio',
    duration: r.duration || '',
    thumbnail: r.thumbnail || '',
    channel: r.author || '',
    provider: 'faa'
  };
}

async function faaYtplay(query) {
  const d = await dlFetchJson(
    `https://api-faa.my.id/faa/ytplay?query=${encodeURIComponent(query)}`,
    { timeout: 60000 }
  );

  const r = d.result || {};
  const link = pickLink(r, ['mp3', 'download_url', 'download', 'url']);

  if (!link) throw new Error('faa ytplay: no link');

  if (isYoutubeUrl(link)) {
    const media = await faaYtmp3(link);

    media.title = r.title || media.title;
    media.thumbnail = r.thumbnail || media.thumbnail;
    media.channel = r.author || media.channel;
    media.videoUrl = link;

    return media;
  }

  await verifyLink(link);

  return {
    link,
    title: r.title || query,
    duration: r.duration_timestamp || r.duration || '',
    thumbnail: r.thumbnail || '',
    channel: r.author || '',
    videoUrl: r.url || '',
    provider: 'faa-play'
  };
}

async function faaYtmp4(url) {
  const d = await dlFetchJson(
    `https://api-faa.my.id/faa/ytmp4?url=${encodeURIComponent(url)}`,
    { timeout: 60000 }
  );

  const r = d.result || {};
  const link = pickLink(r, ['download_url', 'mp4', 'url', 'download']);

  if (!link) throw new Error('faa ytmp4: no link');

  await verifyLink(link);

  return {
    link,
    title: r.title || 'YouTube Video',
    duration: r.duration || '',
    thumbnail: r.thumbnail || '',
    provider: 'faa'
  };
}

async function ytSearchThenAudio(query) {
  const yts = (await import('yt-search')).default;
  const search = await yts(query);
  const video = search?.videos?.[0];

  if (!video?.url) throw new Error('no YouTube search results');

  const media = await nexrayYtmp3(video.url);

  media.title = media.title || video.title;
  media.thumbnail = media.thumbnail || video.thumbnail;
  media.videoUrl = video.url;

  return media;
}

export async function spotidownSpotify(input) {
  const jar = new Map();

  const updateCookies = (res) => {
    const sc = res.headers.getSetCookie?.() || res.headers.get('set-cookie');

    if (!sc) return;

    const arr = typeof sc === 'string' ? [sc] : sc;

    for (const c of arr) {
      const p = c.split(';')[0].split('=');

      if (p.length >= 2) {
        jar.set(p[0].trim(), p.slice(1).join('=').trim());
      }
    }
  };

  const cookieHeader = () =>
    [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');

  const baseHeaders = {
    'User-Agent': UA,
    Origin: 'https://spotidown.app',
    Referer: 'https://spotidown.app/',
    'X-Requested-With': 'XMLHttpRequest'
  };

  const init = await fetch('https://spotidown.app/', {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(20000)
  });

  updateCookies(init);

  const action = await fetch('https://spotidown.app/action', {
    method: 'POST',
    headers: {
      ...baseHeaders,
      Cookie: cookieHeader(),
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      Accept: 'application/json, text/javascript, */*; q=0.01'
    },
    body: new URLSearchParams({
      url: input,
      'g-recaptcha-response': ''
    }).toString(),
    signal: AbortSignal.timeout(30000)
  });

  updateCookies(action);

  const aj = await action.json().catch(() => null);

  if (!aj?.data) throw new Error('spotidown: no results');

  const form = [
    ...aj.data.matchAll(/<form[^>]*name=["']submitspurl["'][^>]*>([\s\S]*?)<\/form>/gi)
  ][0]?.[1] || '';

  const data = form.match(/name="data"\s+value=['"]([^'"]+)['"]/i)?.[1];
  const token = form.match(/name="token"\s+value=['"]([^'"]+)['"]/i)?.[1];
  const b64 = form.match(/name="base"\s+value=['"]([^'"]+)['"]/i)?.[1];

  if (!data || !token) throw new Error('spotidown: no download form');

  let meta = {};

  try {
    meta = JSON.parse(Buffer.from(data, 'base64').toString('utf-8'));
  } catch {}

  const track = await fetch('https://spotidown.app/action/track', {
    method: 'POST',
    headers: {
      ...baseHeaders,
      Cookie: cookieHeader(),
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      Accept: 'application/json, text/javascript, */*; q=0.01'
    },
    body: new URLSearchParams({
      data,
      base: b64 || input,
      token
    }).toString(),
    signal: AbortSignal.timeout(30000)
  });

  const tj = await track.json().catch(() => null);

  const links = tj?.data
    ? [...tj.data.matchAll(/href="(https:\/\/rapid\.spotidown\.app\/[^"]+)"/gi)].map(m => m[1])
    : [];

  if (!links.length || !links[0]) {
    throw new Error('spotidown: no mp3 link');
  }

  const link = links[0];

  await verifyLink(link);

  return {
    link,
    title: meta.name || 'Spotify Track',
    artist: meta.artist || '',
    thumbnail: meta.cover || '',
    provider: 'spotidown'
  };
}

export async function notubeAudio(url) {
  const id = extractYtId(url);
  const target = id ? `https://www.youtube.com/watch?v=${id}` : url;

  const H = {
    'content-type': 'application/x-www-form-urlencoded',
    origin: 'https://notube.net',
    referer: 'https://notube.net/',
    'user-agent': UA
  };

  let server = null;

  for (let s = 40; s <= 47; s++) {
    try {
      const r = await fetch(`https://s${s}.notube.net/weight.php`, {
        headers: {
          origin: 'https://notube.net',
          referer: 'https://notube.net/',
          'user-agent': UA
        },
        signal: AbortSignal.timeout(4000)
      });

      if (r.ok) {
        server = s;
        break;
      }
    } catch {}
  }

  if (!server) throw new Error('notube: no server up');

  const base = `https://s${server}.notube.net`;

  const w = await fetch(`${base}/recover_weight.php`, {
    method: 'POST',
    headers: H,
    body: new URLSearchParams({
      url: target,
      format: 'mp3',
      lang: 'id',
      subscribed: 'false'
    }).toString(),
    signal: AbortSignal.timeout(20000)
  });

  const wd = await w.json().catch(() => null);

  if (wd?.VevoUSA === '1' || wd?.VevoUSA === 1) {
    throw new Error('notube: Vevo/region-locked');
  }

  if (wd?.VideoDuration === '1' || wd?.VideoDuration === 1) {
    throw new Error('notube: video too long');
  }

  if (!wd?.token) throw new Error('notube: no token');

  const f = await fetch(`${base}/recover_file.php`, {
    method: 'POST',
    headers: H,
    body: new URLSearchParams({
      url: target,
      format: 'mp3',
      name_mp4: wd.name_mp4 || '',
      lang: 'id',
      token: wd.token,
      subscribed: 'false',
      playlist: 'false',
      adblock: 'false'
    }).toString(),
    signal: AbortSignal.timeout(30000)
  });

  const fd = await f.json().catch(() => null);

  if (fd?.retour !== 'OK' || !fd?.token) {
    throw new Error('notube: convert failed');
  }

  const page = await fetch(
    `https://notube.net/id/download?token=${fd.token}`,
    {
      headers: {
        referer: 'https://notube.net/',
        'user-agent': UA
      },
      signal: AbortSignal.timeout(20000)
    }
  );

  const html = await page.text();
  const tag = html.match(/<a[^>]*downloadButton[^>]*>/i)?.[0] || '';
  const link = tag.match(/href="([^"]+)"/i)?.[1] || '';

  if (!link) throw new Error('notube: no download link');

  await verifyLink(link);

  const title = decodeURIComponent(
    (wd.titre_mp4 || '').replace(/\+/g, ' ')
  ).trim() || 'YouTube Audio';

  return { link, title, provider: 'notube' };
}

export async function resolveYoutubeAudio(input) {
  const text = String(input || '').trim();

  if (isYoutubeUrl(text)) {
    const id = extractYtId(text);
    const url = id ? `https://youtube.com/watch?v=${id}` : text;

    return tryChain('YouTube audio', [
      () => nexrayYtmp3(url),
      () => faaYtmp3(url),
      () => ellytube(url, 'audio'),
      () => nexrayYtplay(url),
      () => notubeAudio(url),
      async () => ({
        ...(await ytAudioLocal(url)),
        provider: 'yt-dlp'
      })
    ]);
  }

  return tryChain('YouTube audio', [
    () => nexrayYtplay(text),
    () => faaYtplay(text),
    () => ytSearchThenAudio(text),

    async () => {
      const yts = (await import('yt-search')).default;
      const search = await yts(text);
      const video = search?.videos?.[0];

      if (!video?.url) throw new Error('no YouTube search results');

      const media = await notubeAudio(video.url);

      media.thumbnail = media.thumbnail || video.thumbnail;
      media.videoUrl = video.url;

      return media;
    },

    async () => {
      const hits = await ytSearchLocal(text, 1);

      if (!hits.length) {
        throw new Error('yt-dlp search: no results');
      }

      return {
        ...(await ytAudioLocal(hits[0].url)),
        provider: 'yt-dlp'
      };
    }
  ]);
}

export async function resolveYoutubeVideo(url, quality = '720') {
  const id = extractYtId(url);
  const full = id ? `https://youtube.com/watch?v=${id}` : url;

  return tryChain('YouTube video', [
    async () => {
      const d = await dlFetchJson(
        `${NEXRAY}/downloader/ytmp4?url=${encodeURIComponent(full)}`,
        { timeout: 90000 }
      );

      const r = d.result || {};
      const link = pickLink(r, ['url', 'download_url', 'download', 'link']);

      if (!link) throw new Error('nexray ytmp4: no link');

      await verifyLink(link);

      return {
        link,
        title: r.title || 'YouTube Video',
        duration: r.duration || '',
        thumbnail: r.thumbnail || '',
        provider: 'nexray'
      };
    },

    () => faaYtmp4(full),
    () => ellytube(full, 'video', quality),

    async () => ({
      ...(await ytVideoLocal(full)),
      provider: 'yt-dlp'
    })
  ]);
}

async function tikwm(url) {
  const d = await dlFetchJson(
    `https://www.tikwm.com/api/?url=${encodeURIComponent(url)}&hd=1`,
    { timeout: 45000 }
  );

  if (d.code !== 0 || !d.data) {
    throw new Error(d.msg || 'tikwm failed');
  }

  const v = d.data;
  const link = v.hdplay || v.play;

  if (!link) throw new Error('tikwm: no video link');

  await verifyLink(link);

  return {
    link,
    music: v.music || v.music_info?.play || '',
    musicTitle: v.music_info?.title || '',
    title: v.title || 'TikTok Video',
    cover: v.cover || v.origin_cover || '',
    duration: v.duration || '',
    author: v.author?.nickname || v.author?.unique_id || 'Unknown',
    views: v.play_count ?? 'N/A',
    likes: v.digg_count ?? 'N/A',
    provider: 'tikwm'
  };
}

async function tiktokScrape(url) {
  const res = await fetch(url, {
    headers: {
      'User-Agent': MOBILE_UA,
      Accept: 'text/html'
    },
    signal: AbortSignal.timeout(30000)
  });

  if (!res.ok) throw new Error(`tiktok page HTTP ${res.status}`);

  const html = await res.text();

  const m =
    html.match(/"playAddr":"([^"]+)"/) ||
    html.match(/"downloadAddr":"([^"]+)"/);

  if (!m) throw new Error('tiktok scrape: no playAddr');

  const link = m[1]
    .replace(/\\u0026/g, '&')
    .replace(/\\\//g, '/');

  await verifyLink(link, {
    headers: { Referer: 'https://www.tiktok.com/' }
  });

  const titleM = html.match(/"desc":"([^"]{1,200})"/);
  const authorM = html.match(/"nickname":"([^"]{1,80})"/);
  const musicM = html.match(/"playUrl":"([^"]+)"/);

  return {
    link,
    music: musicM ? musicM[1].replace(/\\u0026/g, '&').replace(/\\\//g, '/') : '',
    musicTitle: '',
    title: titleM ? titleM[1] : 'TikTok Video',
    cover: '',
    duration: '',
    author: authorM ? authorM[1] : 'Unknown',
    views: 'N/A',
    likes: 'N/A',
    provider: 'scrape',
    referer: 'https://www.tiktok.com/'
  };
}

async function nexrayTiktok(url) {
  const d = await dlFetchJson(
    `${NEXRAY}/downloader/tiktok?url=${encodeURIComponent(url)}`,
  
