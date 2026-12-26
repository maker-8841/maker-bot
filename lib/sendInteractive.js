
import { getDeviceMode } from './deviceMode.js';

export async function sendInteractive(client, m, text) {
    const device = await getDeviceMode();

    if (device === 'ios') {
        return client.sendMessage(m.chat, { text });
    }

    let thumbnail;

    try {
        const sender = m.sender || m.key?.participant;

        if (sender && client.profilePictureUrl) {
            const imageUrl = await client.profilePictureUrl(
                sender,
                'image'
            );

            if (imageUrl) {
                const response = await fetch(imageUrl);

                if (response.ok) {
                    thumbnail = Buffer.from(
                        await response.arrayBuffer()
                    );
                }
            }
        }
    } catch (error) {
        console.log(
            '[MAKER BOT] Profile picture unavailable:',
            error.message
        );
    }

    return client.sendMessage(m.chat, {
        text,
        title: "Maker Bot",
        subtitle: "Q",
        footer: "In-app signup",

        contextInfo: thumbnail
            ? {
                externalAdReply: {
                    title: m.pushName || 'WhatsApp User',
                    body: 'MAKER BOT',
                    thumbnail,
                    mediaType: 1,
                    renderLargerThumbnail: true,
                    showAdAttribution: false
                }
            }
            : undefined,

        interactiveButtons: [
            {
                name: "inapp_signup",
                buttonParamsJson: JSON.stringify({}),
            },
        ],
    });
}
