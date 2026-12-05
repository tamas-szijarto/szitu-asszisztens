# szitu-asszisztens

AI-alapú döntés- és helyzetkezelő asszisztens, amely megadott személyiségjegyek és konkrét szituációk alapján személyre szabott megoldási javaslatokat, kommunikációs stratégiákat és lehetséges kimeneteleket kínál.

## Működési elv

1. **Szituáció megadása:** A felhasználó leírja a helyzetet (pl. munkahelyi visszajelzés, konfliktus, tárgyalás, határidős döntés vagy magánéleti beszélgetés), valamint a kontextust és a kívánt célt.
2. **Személyiségjegyek beállítása:** Megadható a felhasználó (és igény szerint a másik fél) jellemző profilja, stílusa vagy érzékenysége (pl. introvertált, analitikus, asszertív, konfliktuskerülő, direkt).
3. **AI-javaslatok generálása:** A rendszer több nézőpontból elemzi a helyzetet, és konkrét lépéseket, minta-megfogalmazásokat, valamint a várható reakciók rövid értékelését adja vissza.

## Tervezett funkciók

* Strukturált szituáció- és szereplőprofil-beviteli felület
* Testreszabható személyiségjegyek és tónusbeállítások (pl. empátiás, tömör, diplomatikus, határozott)
* Több alternatív megoldási javaslat és konkrét párbeszéd-minták összehasonlítása
* Előzmények mentése és visszakereshetősége
* Későbbi bővíthetőség külön prompt-/modell- és API-réteggel

## Projektstruktúra (tervezett)

```text
szitu-asszisztens/
├── docs/          # Termékterv, prompt-stratégia, architekturális jegyzetek
├── src/           # Alkalmazás forráskódja (frontend / backend / AI logika)
├── tests/         # Tesztek és példa-szituációk
└── README.md


## Állapot

Működik: űrlap (jegyek és helyzetek több választással, "+" gombbal), pontosító kérdések, 10–15 pontos terv, HU/EN, demó mód, saját-kulcsos mód, Gemini-proxy korlátokkal és krízis-szabállyal.

**Felépítés:**
- **Oldal:** GitHub Pages (`src/`), statikus. Nincs benne kulcs, és a látogatótól sem kér.
- **AI-proxy:** Cloudflare Worker (`worker/`, a `server/handler.ts`-t használja). A Gemini-kulcs Worker-secretként él, a workflow a `GEMINI_API_KEY` repository secretből állítja be. A Worker csak a GitHub Pages origin-ről fogad kérést (`wrangler.toml`: `ALLOWED_ORIGINS`), IP-nkénti és napi korláttal.
- **Demó:** `?demo=1`, illetve a hibaoldalon a demó gomb, előre elkészített válaszokkal.

**Egyszeri beállítás** (Settings → Secrets and variables → Actions → Repository secrets):
- `GEMINI_API_KEY`: megvan.
- `CLOUDFLARE_API_TOKEN`: Cloudflare dashboard → My Profile → API Tokens → *Edit Cloudflare Workers* sablon.
- `CLOUDFLARE_ACCOUNT_ID`: a Cloudflare dashboard Workers & Pages oldalán látható.
- Az első Worker előtt a Cloudflare-en egyszer ki kell választani egy `workers.dev` aldomaint (Workers & Pages oldal).

Ezek után minden push a `main` ágra: teszt → Worker telepítése → `src/config.js` a Worker címével → Pages publikálás. Amíg a Cloudflare-secretek hiányoznak, a Worker-lépés kimarad, az oldal kimegy, és "még nem érhető el" üzenetet mutat demó lehetőséggel. Saját domainhez az `SZITU_API_BASE` repository variable felülírja a Worker címét.

```bash
deno test tests/                                                   # 20 teszt
deno check server/*.ts src/js/*.js
# helyi proxy + oldal:
GEMINI_API_KEY=... deno run --allow-net --allow-env --allow-read server/main.ts
```


Proxy környezeti változók: `GEMINI_API_KEY`, `GEMINI_MODEL` (alap: `gemini-2.5-flash`), `ALLOWED_ORIGINS`, `RATE_PER_HOUR` (10), `DAILY_CAP` (500), `PORT`. A részletes terv: `docs/terv.md`.
