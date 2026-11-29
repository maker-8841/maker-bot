# MAKER BOT — API Key TEST baada ya Deploy

## Kilichorekebishwa
- Ukurasa unaotumika na Render/Docker sasa una kitufe cha **Admin**.
- Admin anaweza kutumia `MASTER_API_KEY` kufungua sehemu ya Admin.
- Admin anaweza kutengeneza akaunti ya mteja; server inatengeneza `mb_...` API key na kuhifadhi hash yake kwenye PostgreSQL.
- Ukurasa unaotumika sasa una fomu ya kutengeneza akaunti ya mteja na kuonyesha API key mara moja.
- Logo inatumia `/assets/logo.svg`, faili iliyopo kwenye `public/assets`.
- `index.js` sasa inatumia `startServer()` iliyopo kwenye `src/server.js`; njia zote mbili za kuanzisha server zinafanya kazi.

## Hatua baada ya kupakia GitHub na Deploy Render
1. Pakia yaliyomo ndani ya `maker-bot-main` kwenye GitHub repository yako.
2. Deploy upya Render (au tumia Blueprint kama ilivyoelekezwa kwenye `MWONGOZO-WA-KUDEPLOY-RENDER.md`).
3. Hakikisha Render ina `DATABASE_URL`, `MASTER_API_KEY`, na `SESSION_ENCRYPTION_KEY`.
4. Fungua `https://DOMAIN-YAKO.onrender.com/dashboard`.
5. Bonyeza **Admin** juu ya ukurasa.
6. Fungua Render Dashboard → huduma `maker-bot` → **Environment**.
7. Tafuta `MASTER_API_KEY`, bonyeza kuonyesha/copy thamani yake, kisha irudie kwenye sehemu ya Master API Key ya Admin.
8. Bonyeza **Fungua admin settings**.
9. Kwenye sehemu **Tengeneza akaunti ya mtumiaji**, andika jina (mfano `MAKER TEST`) kisha bonyeza **Tengeneza akaunti**.
10. Nakili API key inayoanza na `mb_`. HII ndiyo key ya kuingiza kwenye ukurasa wa kawaida wa MAKER BOT.
11. Rudi kwenye ukurasa wa login, bandika `mb_...` kisha bonyeza **Ingia**.

## Muhimu
- `MASTER_API_KEY` ni ya Admin tu; usiiweke kwenye ukurasa wa kawaida wa login.
- `mb_...` ya mteja ndiyo inayotumika kwenye login ya kawaida.
- API key ya mteja huonyeshwa mara moja tu. Ihifadhi salama kabla hujafunga ukurasa.
- ZIP hii haitengenezi key inayoweza kuingia kabla haijawekwa kwenye database ya Render. API key halisi ya login hutengenezwa kupitia Admin baada ya deploy, ili server ihifadhi hash yake kwenye PostgreSQL.
- Usitume `MASTER_API_KEY`, `SESSION_ENCRYPTION_KEY`, au API key za wateja hadharani.
