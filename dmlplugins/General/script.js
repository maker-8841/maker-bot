const { getFakeQuoted } = require('../../lib/fakeQuoted');

const REPO_FULL_NAME = 'maker-8841/maker-bot';
const REPO_URL = 'https://github.com/maker-8841/maker-bot';
const REPO_API = 'https://api.github.com/repos/maker-8841/maker-bot';

module.exports = async (context) => {
  const { client, m, botname } = context;
  const fq = getFakeQuoted(m);
  const name = botname || 'Maker-Bot';

  const fmt = (lines) =>
    `╔═✦「 ${name} 」✦═╗\n` +
    lines.map(l => `║  • ${l}`).join('\n') +
    `\n╚═✦══════════════✦═╝\n> ©Powered by ${name}`;

  try {
    let repoData = null;
    try {
      const res = await fetch(REPO_API, {
        headers: {
          'User-Agent': 'Maker-Bot',
          Accept: 'application/vnd.github.v3+json'
        }
      });
      if (res.ok) {
        repoData = await res.json();
      }
    } catch (_) {}

    if (!repoData || !repoData.html_url) {
      await client.sendMessage(
        m.chat,
        {
          text: fmt([
            'Repository',
            `Link: ${REPO_URL}`,
            'Could not load live stats from GitHub.',
            'Open the link above for the source.'
          ])
        },
        { quoted: fq }
      );
      return;
    }

    const stars = repoData.stargazers_count ?? 0;
    const forks = repoData.forks_count ?? 0;
    const owner = repoData.owner?.login || 'maker-8841';
    const htmlUrl = repoData.html_url || REPO_URL;
    const created = repoData.created_at
      ? new Date(repoData.created_at).toLocaleDateString('en-GB')
      : '—';
    const updated = repoData.updated_at
      ? new Date(repoData.updated_at).toLocaleDateString('en-GB')
      : '—';
    const desc = (repoData.description || '').trim();

    const lines = [
      'Repository',
      `Link: ${htmlUrl}`,
      `Stars: ${stars}`,
      `Forks: ${forks}`,
      `Owner: ${owner}`,
      `Created: ${created}`,
      `Last Update: ${updated}`
    ];
    if (desc) {
      lines.splice(2, 0, desc.length > 90 ? desc.slice(0, 87) + '...' : desc);
    }

    await client.sendMessage(
      m.chat,
      {
        text: fmt(lines),
        contextInfo: {
          externalAdReply: {
            showAdAttribution: false,
            title: name,
            body: 'GitHub Repository',
            sourceUrl: htmlUrl,
            mediaType: 1,
            renderLargerThumbnail: false
          }
        }
      },
      { quoted: fq }
    );
  } catch (error) {
    console.error('Error in repo command:', error);
    await client.sendMessage(
      m.chat,
      {
        text: fmt([
          'Error',
          'Could not fetch repo data.',
          String(error?.message || error).slice(0, 120),
          `Link: ${REPO_URL}`
        ])
      },
      { quoted: fq }
    );
  }
};
