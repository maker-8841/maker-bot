import axios from 'axios';

const GITHUB_MESSAGES_URL = 'https://raw.githubusercontent.com/maker-8841/maker-channel-messages/refs/heads/main/messages.json';

export async function getGitHubMessages() {
    try {
        const response = await axios.get(GITHUB_MESSAGES_URL, {
            timeout: 15000
        });

        if (!Array.isArray(response.data)) {
            throw new Error('Invalid messages.json format');
        }

        return response.data;
    } catch (error) {
        console.error('[MAKER GITHUB MESSAGES]', error.message);
        return [];
    }
}

export async function getRandomGitHubMessage() {
    const messages = await getGitHubMessages();

    if (!messages.length) {
        return null;
    }

    const message = messages[
        Math.floor(Math.random() * messages.length)
    ];

    return message;
}
