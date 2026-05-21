# Disaster Relief OPS — Backend

Node.js + Express + SQLite backend for the ReliefOPS DBMS dashboard.

## Stack
| Layer    | Technology                          |
|----------|-------------------------------------|
| Runtime  | Node.js                             |
| Framework| Express 4                           |
| Database | SQLite 3 via **better-sqlite3**     |
| CORS     | cors middleware                     |

---

## Project Structure

```
disaster-relief-backend/
├── server.js          ← Express app entry point
├── db.js              ← DB init: DDL, seed data, triggers, views, indexes
├── package.json
├── routes/
│   ├── volunteers.js  ← GET / POST / PATCH / DELETE
│   ├── distribution.js← GET / POST / PATCH
│   ├── inventory.js   ← GET / GET critical / PATCH
│   ├── misc.js        ← zones, restock, schema routes
│   └── sql.js         ← POST /api/sql (live SQL console)
├── app.js             ← Updated frontend JS (drop-in replacement)
└── public/            ← Put disaster-relief.html + style.css here
```

---

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Start the server
npm start          # production
npm run dev        # auto-reload with nodemon

# Server runs at http://localhost:3000
```

---

## Frontend wiring

1. Copy `disaster-relief.html` and `style.css` into the `public/` folder.
2. Replace your existing `app.js` with the `app.js` from this package.
3. Remove the `<script src="https://cdnjs.cloudflare.com/ajax/libs/sql.js/...">` tag from the HTML — it's no longer needed.
4. Open `http://localhost:3000` in your browser.

---

## API Reference

### Health
| Method | Path          | Description          |
|--------|---------------|----------------------|
| GET    | /api/health   | Server status check  |

### Volunteers
| Method | Path                  | Body / Query                                     |
|--------|-----------------------|--------------------------------------------------|
| GET    | /api/volunteers       | `?skill=Medical&status=Active&q=name`            |
| POST   | /api/volunteers       | `{ name, skill, zone_id, phone? }`               |
| PATCH  | /api/volunteers/:id   | `{ status?, last_seen? }`                        |
| DELETE | /api/volunteers/:id   | —                                                |

### Distribution Log
| Method | Path                    | Body / Query                                             |
|--------|-------------------------|----------------------------------------------------------|
| GET    | /api/distribution       | `?zone=Zone+A&status=Delivered`                          |
| POST   | /api/distribution       | `{ zone_name, item_name, quantity, vol_name, vehicle?, coords? }` |
| PATCH  | /api/distribution/:id   | `{ delivery_status }`                                    |

### Inventory
| Method | Path                    | Description                        |
|--------|-------------------------|------------------------------------|
| GET    | /api/inventory          | All items, sorted by stock % asc   |
| GET    | /api/inventory/critical | Items below 20% (v_critical_inventory) |
| PATCH  | /api/inventory/:id      | `{ stock_level }` — triggers fire  |

### Zones
| Method | Path        | Description    |
|--------|-------------|----------------|
| GET    | /api/zones  | All 4 zones    |

### Restock Requests
| Method | Path               | Body / Query                                          |
|--------|--------------------|-------------------------------------------------------|
| GET    | /api/restock       | `?priority=CRITICAL&status=Pending`                   |
| POST   | /api/restock       | `{ item_name, qty_requested, depot?, priority? }`     |
| PATCH  | /api/restock/:id   | `{ status }`                                          |

### Schema
| Method | Path              | Description                  |
|--------|-------------------|------------------------------|
| GET    | /api/schema       | All DB objects (JSON)        |
| GET    | /api/schema/ddl   | Full DDL as plain text       |

### SQL Console
| Method | Path      | Body              | Description                     |
|--------|-----------|-------------------|---------------------------------|
| POST   | /api/sql  | `{ sql: "..." }` | Execute any query on the real DB|

---

## Database Objects

**Tables:** zones · volunteers · inventory · distribution_log · restock_requests

**Triggers:**
- `trg_update_inventory` — decrements stock after every distribution insert
- `trg_low_stock_alert`  — auto-creates a CRITICAL restock request when stock < 20%
- `trg_flag_delayed`     — marks Zone C deliveries as Delayed automatically

**Views:**
- `v_active_volunteers`  — non-Offline volunteers with zone info
- `v_offline_volunteers` — Offline volunteers
- `v_critical_inventory` — items < 20% stock
- `v_delivery_summary`   — delivery counts grouped by zone

**Indexes:** idx_vol_zone · idx_vol_status · idx_log_zone · idx_log_status · idx_inv_depot · idx_rst_priority
