# KovaiGo · Coimbatore bus tracker

Part 1 is a multilingual sign-in page for a bus tracking hackathon prototype. Try it as a passenger or as the conductor assigned to a driver. The name **KovaiGo** is provisional.

![Yellow and red KovaiGo town bus viewed from the front and side](public/bus/cover-0.webp)

## Try the login page

Choose **Passenger** or **Conductor**, tap **Use demo details**, then **Sign in**. Check your profile and sign out to switch roles. The language menu in the top right offers English, Tamil, Hindi, Malayalam, Kannada, Telugu, Tulu (Kannada script) and Konkani (Devanagari). Changing the language leaves the current form intact. Changing roles clears credentials and animates the new fields into place. The app respects the device’s reduced motion setting.

| Role | Email or driver badge | Conductor ID | Sample password |
| --- | --- | --- | --- |
| Passenger | `ride@example.com` | — | `KovaiRide95` |
| Conductor | `D095` | `C095` | `TripDemo95` |

Use the fictional accounts above. Never enter real staff credentials or a ticket machine password. Bus 95 from Singanallur to Gandhipuram is an illustration. There is no connection to TNSTC, ETM devices, payments or location services. Live tracking, fares, trip controls and arrival predictions are outside Part 1.

Drag the bus or focus it and press the arrow keys. **Home** restores the front angle. You can also change its colour, play or pause rotation, and expand the scene. **Esc** closes the expanded view.

## Run the browser demo

Use Node.js 22.18+ or 24 LTS and npm. In the repository folder, run

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The browser demo checks only the two examples above. It stores the language preference locally and keeps the selected demo role and expiry in the current tab. It sends no login details to a server. Run `npm run build` for the static site in `dist/`.

## Run with the database

For passenger registration and server-side sessions, use Python 3.11+ with the same npm dependencies. Start in the repository folder after `npm ci`.

```sh
python -m venv .venv
```

Activate the environment with `source .venv/bin/activate` on macOS or Linux, or `.\.venv\Scripts\Activate.ps1` in Windows PowerShell. Then run

```sh
python -m pip install -r requirements.txt
npm run build:api
python -m uvicorn server.main:app --host 127.0.0.1 --port 8000
```

Open [the local app](http://127.0.0.1:8000/). FastAPI serves the API and its own UI build at the same origin. Use a test email and a password of at least 10 characters to create a passenger account. Only the seeded conductor is available. If you switch back from a static build, rerun `npm run build:api` before starting the server.

- SQLite uses `kovai.sqlite3` by default. Set `KOVAI_DB` to select another file.
- For PostgreSQL, set `DATABASE_URL` in the server environment to a dedicated empty PostgreSQL database. Tables and sample users are created on startup.
- Passwords are salted and hashed with scrypt. Sessions use an eight-hour HTTP-only cookie. The database stores a digest of the session token. Sign-out revokes it.
- Keep this server local. The public demo accounts and development rate limits are for testing only. Remove the sample accounts and arrange authorized crew provisioning before using any real data.

## Verify

```sh
npm run typecheck
npm test
python -m unittest discover -s tests -v
```

The Python tests run against temporary SQLite files. To test PostgreSQL, set `KOVAI_TEST_POSTGRES` to a **disposable test database only**. The expiry test invalidates every session in that database.

## Project map

| Path | Purpose |
| --- | --- |
| `src/main.tsx`, `src/style.css`, `src/copy.ts` | React, TypeScript, Tailwind CSS, Motion, interface and English and Tamil strings |
| `src/i18n.ts`, `src/languages/`, `src/LanguagePicker.tsx` | Language settings, additional translations and language selection |
| `src/bus/` | Original Three.js model, lighting, camera and interaction controls |
| `public/bus/` | 36-angle fallback rendered from the model for browsers without WebGL 2 |
| `src/access.ts`, `src/client.ts` | Role validation, test identities and the choice between browser demo and API |
| `server/main.py` | FastAPI registration, login, session lookup and logout with SQLite or PostgreSQL |

The town bus uses a yellow and red paint scheme, a Tamil destination board and a fictional fleet number. Cobalt, sunset and jade are also available. The route board stays in Tamil as the interface language changes.

Headings prefer locally available Beloved Script. The bundled fallback is Dancing Script. Body text uses locally available Beloved Sans or Outfit, with Noto Sans fonts for regional scripts. Review translations with native speakers before wider release.

The 3D canvas scales with screen size and device density up to 3,840 pixels wide. The backdrop is a generated cityscape, and the bus geometry and livery were created for this project. The [3D bus showcase](https://github.com/alagappan567/bus-3d-ticket-booking-website-showcase) inspired the visual direction.
