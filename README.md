# KovaiGo · Coimbatore bus simulator

KovaiGo is a hackathon prototype for Singanallur, Gandhipuram and Ukkadam. A conductor can dispatch a vehicle and a passenger can follow that same trip, see the fare between stops and check whether the bus has actually passed.

![Yellow and red KovaiGo town bus](public/bus/yellow-red.webp)

**All operating data is simulated.** 22 route numbers serve 24 stops in both directions. See [the schedule and fare sources](PILOT-DATA.md). The map is a diagram. These numbers, vehicle plates, fares and times are illustrative. There is no connection to TNSTC, ETMs or a payment system. No device location is requested or stored.

## Run the demo

Use Node.js 22.18+ or 24 LTS with npm. From the repository root run

```sh
npm ci
npm run dev
```

Open the address printed by Vite. Pick a role and click **Use demo details**, then **Sign in**. Use two separate tabs to see both roles. The local Vite demo shares one simulated fleet through SQLite in the ignored `.kg/` directory. Demo roles are a UI convenience. Use this mode on a trusted development machine.

| Role | Email or driver badge | Conductor ID | Demo password |
| --- | --- | --- | --- |
| Passenger | `ride@example.com` | — | `KovaiRide95` |
| Conductor | `D095` | `C095` | `TripDemo95` |

**Use only fictional credentials.** The demo keeps the selected role in session storage for up to eight hours. Language selection is stored locally. Available interface languages are English, Tamil, Hindi, Malayalam, Kannada, Telugu, Tulu and Konkani. Station names are available in Tamil and English.

## Demo walkthrough

1. In the conductor tab choose Singanallur, route 140 and TN 38 N 4130 (Express). Choose **Set waiting** with 2, 5 or 10 minutes. The bus automatically departs at zero, even when the conductor tab is closed. **Start trip** leaves early.
2. In passenger view select Hope College to Peelamedu, or search for 4130. The express estimate is ₹9 between those two stops and ₹15 for the full trip to Gandhipuram. See the last departure, upcoming buses and the daily timetable in IST. The **Simulate ride** button on a scheduled bus plays a 30× preview from your boarding stop. **Back to now** restores the clock without changing anyone else’s trip.
3. After departure open the conductor tab. Use **Traffic stop** to hold its position. Its ETA moves later while the bus remains at the same place. **Resume trip** restarts it. **Slow traffic** changes the travel rate. The 10× and 30× options compress elapsed time and predicted arrival intervals for presentations.
4. Choose **I’m on board** on the controlled bus in the passenger tab. Select **Lose GPS** on the conductor side. The position freezes and unknown arrival times show a dash. Enable **Passenger backup** to relay a synthetic progress signal. **Restore GPS** puts the crew signal back in charge. A backup expires after 22 seconds without a heartbeat. No coordinates come from the device.
5. Use **Advance one stop** until arrival. Choose a wait time and **Return trip** to reverse the route with the same vehicle. A new trip has its own tracking identity. Choose **End trip** to clear the dispatch. The **Passenger view** control also lets one presenter see both sides without logging out.

The simulator accepts one manually controlled trip at a time alongside automatically staggered departures. A dispatch expires after six hours without a crew update. Changes normally appear in other visible tabs on the next poll, about three seconds later. Revision checks reject conflicting writes.

## Login page and accessibility

Choose among the three colours. Drag the bus horizontally, use the rotation controls or press **Play** to spin the selected bus. Tap the angle for the original picture. With the bus focused, use arrow keys, **Space** and **Home**. Use **Esc** to exit expanded mode. A software renderer supports browsers without WebGL 2.

The buses are AI recreations based on the reference photos. The 3D views approximate the unseen angles. The generated backdrop and local Beloved font preference are retained. Bundled alternatives are Dancing Script, Outfit and Noto Sans. Review regional translations with native speakers before a public release. The [3D bus showcase](https://github.com/alagappan567/bus-3d-ticket-booking-website-showcase) inspired the login screen.

## Run the account-backed version

The optional FastAPI version includes passenger registration, password verification, server-side sessions and role checks on fleet mutations. Use Python 3.11+ with the same npm dependencies.

```sh
python -m venv .venv
```

Activate with `source .venv/bin/activate` on macOS or Linux or `.\.venv\Scripts\Activate.ps1` in Windows PowerShell. Then run

```sh
python -m pip install -r requirements.txt
npm run build:api
python -m uvicorn server.main:app --host 127.0.0.1 --port 8000
```

Open [the local app](http://127.0.0.1:8000/). To test separate roles concurrently in this mode, use separate browser profiles because the cookie is shared between tabs. Register a test passenger using a password of at least ten characters. Crew access uses the seeded example.

- SQLite uses `kovai.sqlite3` by default. Set `KOVAI_DB` for a different file or `DATABASE_URL` for a dedicated PostgreSQL database.
- Passwords are salted and hashed with scrypt. The server stores token digests and uses an eight-hour HTTP-only cookie. Signing out revokes the session.
- Use this prototype locally. Replace the example accounts, test data, simulation controls and development rate limits before connecting any real organisation or service.

## Builds and verification

```sh
npm run typecheck
npm test
npm run build
npm run preview
python -m unittest discover -s tests -v
```

The Python tests use temporary SQLite files. Use `KOVAI_TEST_POSTGRES` only for a disposable test database. The expiry test invalidates every session in it.

The hosted build serves `dist/client` assets with a Worker in `dist/server/index.js`. It expects a private host that supplies a trusted authenticated user ID or verified host email and a D1 binding named `DB`. One owner can test both demo roles across devices. When the host supplies only a verified email, a one-way digest is used as the partition key. If the initial hosted request returns 401, a labelled in-memory demo can run in that tab. Its changes disappear on reload and are never sent to the hosted fleet. Never accept identity headers directly from the public internet. Local Vite uses the same fleet handler with a local SQLite adapter. The Python build is independent of the Worker. Generated builds, device databases, credentials and host project identity stay out of the public source tree.

## Data and architecture

| Location | Purpose |
| --- | --- |
| `src/transit/network.json` | Terminal IDs, bilingual names, diagram positions, ordered stops, per-leg minutes and kilometres, daily departure slots and vehicles |
| `src/transit/network.ts` | Direction, route lookup, fare and timing adapters |
| `src/transit/eta.ts` | Inverse-distance weighted seven-neighbour model using synthetic travel samples, leg length and hour |
| `src/transit/engine.ts` | Fleet, stop progression, layovers, traffic, signal selection and ETA updates |
| `src/transit/App.tsx`, `Passenger.tsx`, `Crew.tsx`, `Map.tsx`, `Detail.tsx` | Responsive screens, diagram, trip controls and stop-by-stop itinerary |
| `src/transit/useService.ts` | Polling, clock alignment and opt-in simulated rider heartbeats |
| `src/bus/`, `public/bus/`, `public/models/` | Interactive viewer, original cutouts and texture sheets |
| `worker/`, `db/`, `drizzle/`, `scripts/devFleet.ts` | Hosted fleet API, migrations and local preview adapter |
| `server/main.py` | Optional session-backed FastAPI service and fleet records |

The estimator has no measured accuracy for real public transport. To switch to approved operator data, provide consistently ordered stop IDs, directions, fare stages, vehicle IDs and route geometry. Replace the fare adapter if fares depend on stop pairs. Replace simulated positions with authorised timestamped positions matched to the right trip, and train and evaluate predictions on held-out real journeys. Keep unknown or stale locations explicit. Layout coordinates in this demo are schematic units, never latitude or longitude.
