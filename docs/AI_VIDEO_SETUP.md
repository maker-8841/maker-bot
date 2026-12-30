# MAKER-BOT AI Video

## First provider
The first integration uses fal.ai's Wan 2.6 text-to-video endpoint:
- Endpoint: `wan/v2.6/text-to-video`
- API key: set `FAL_KEY` in the Heroku Config Vars for the main bot app.
- Never commit the API key or paste it into WhatsApp.
- The command is owner-only during the private pilot to prevent unexpected provider charges.

## WhatsApp command
```
.aivideo A cinematic view of Mount Kilimanjaro at sunrise
.aivideo A coastal road in Zanzibar at golden hour --duration=5 --resolution=720p --ratio=16:9
```

Supported settings:
- Duration: 5, 10, or 15 seconds.
- Resolution: 720p or 1080p.
- Aspect ratio: 16:9, 9:16, 1:1, 4:3, or 3:4.

Defaults are 5 seconds, 720p, and 16:9. The first test at 5 seconds/720p costs about USD $0.50 at the provider's published rate ($0.10/second). 1080p is about $0.15/second. The bot displays an estimate before submitting.

## Current scope and next steps
- This first release is text-to-video. Image-to-video, job history, persistent quotas, and wallet/token charging are follow-up work.
- The provider queue is polled for completion, and the resulting MP4 is sent to the WhatsApp chat.
- Generation is restricted to the bot owner until payment, quotas, and user-level cost controls are implemented.
- Do not open the command to all users until wallet charging and daily limits are live.
