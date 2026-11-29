# MAKER BOT — Mwongozo wa Render Blueprint

## Kitu kilichopo kwenye project
- Dashboard ya MAKER BOT yenye logo mpya.
- Admin anaweza kutengeneza akaunti za wateja na kuwapa API key.
- Kila mteja anaweza kutengeneza bot zake na kuunganisha WhatsApp kwa QR au pairing code.
- PostgreSQL huhifadhi akaunti, bot sessions zilizosimbwa, na media.
- Admin anaweza kupakia picha ya maelekezo na MP3. Browser itahitaji mtumiaji abonyeze Play.

## Hatua za kupeleka Render
1. Pakua ZIP na ifungue (Extract).
2. Fungua folder `maker-bot-main`.
3. Hakikisha `render.yaml` iko moja kwa moja ndani ya folder hilo pamoja na `Dockerfile`, `package.json`, `index.js`, `src`, na `public`.
4. Pakia **vilivyomo ndani ya `maker-bot-main`** kwenye repository ya GitHub (si ZIP yenyewe).
5. Render Dashboard → **New** → **Blueprint**.
6. Chagua repository uliyopakia, kisha endelea na Blueprint.
7. Kagua huduma mbili zinazoonyeshwa: `maker-bot` na `maker-bot-db`. Zote zimewekwa `Free` kwenye Blueprint hii ya majaribio.
8. Bonyeza Apply/Deploy Blueprint. Render itatengeneza `MASTER_API_KEY` na `SESSION_ENCRYPTION_KEY` yenyewe; usiziweke kwenye GitHub wala kuzituma kwa mtu.
9. Subiri deploy ikamilike, kisha fungua URL ya web service na ongeza `/health`. Jibu linapaswa kuonyesha `status: "ok"` na `storage: true`.
10. Fungua `/dashboard`, bonyeza **Admin**, weka `MASTER_API_KEY` kutoka Environment ya Render, kisha fungua Admin settings.
11. Tengeneza akaunti ya mteja. Nakili API key inayoonyeshwa na umtumie mteja kwa njia salama. Mteja ataingia kwa API key hiyo.

## Muhimu kuhusu Free plan
Hii ni setup ya majaribio, si hosting ya kudumu kwa biashara. Render Free web service inaweza kulala baada ya dakika 15 bila matumizi. Render Free PostgreSQL ina kikomo cha siku 30 na inaweza kufutwa baada ya muda wa ziada wa grace period. Hivyo **usiweke WhatsApp sessions au data muhimu kwa muda mrefu kwenye Free database**. Kabla ya kutumia kwa wateja halisi, tumia PostgreSQL yenye storage ya kudumu na hosting inayofaa; gharama hutegemea provider na plan. Usiongeze kadi au kulipia bila kuamua mwenyewe.

## Usalama
- Usipakie `.env` yenye siri kwenye GitHub.
- Usibadilishe `SESSION_ENCRYPTION_KEY` baada ya sessions kuanza kuhifadhiwa; kubadilisha key kutazuia kusoma sessions zilizohifadhiwa.
- Kila mteja aunganishe namba yake mwenyewe kwa idhini yake. Usimwombe mtu akutumie QR au pairing code ya akaunti ya mtu mwingine.
- Project hii inatoa dashboard ya kusimamia bot sessions. Haijajenga bado mfumo wa kuingia moja kwa moja kwenye akaunti za Render/Railway/Heroku za wateja na kuwadeploy bila wao kuidhinisha.

## Platform nyingine
Dockerfile na Procfile vipo kusaidia hosts nyingine. Railway/Heroku zinahitaji PostgreSQL na secrets hizo hizo ziwekwe kwenye settings za host husika. `render.yaml` ni ya Render Blueprint pekee.
