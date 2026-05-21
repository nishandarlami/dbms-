const Database = require('better-sqlite3');

const db = new Database('relief_ops.db');

db.pragma('foreign_keys = ON');

/* =========================
   CREATE TABLES
========================= */

db.exec(`
CREATE TABLE IF NOT EXISTS zones (
    zone_id INTEGER PRIMARY KEY AUTOINCREMENT,
    zone_name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS volunteers (
    vol_id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    initials TEXT,
    skill TEXT,
    zone_id INTEGER,
    phone TEXT,
    status TEXT,
    color_hex TEXT,
    last_seen TEXT,
    FOREIGN KEY(zone_id) REFERENCES zones(zone_id)
);

CREATE TABLE IF NOT EXISTS inventory (
    item_id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_code TEXT,
    item_name TEXT,
    category TEXT,
    stock_level INTEGER,
    capacity INTEGER,
    depot TEXT,
    last_updated TEXT
);

CREATE TABLE IF NOT EXISTS distribution_log (
    log_id INTEGER PRIMARY KEY AUTOINCREMENT,
    log_code TEXT,
    log_time TEXT,
    item_name TEXT,
    quantity INTEGER,
    zone_name TEXT,
    vol_name TEXT,
    vehicle TEXT,
    delivery_status TEXT,
    coords TEXT,
    is_fresh INTEGER DEFAULT 1
);
CREATE TABLE IF NOT EXISTS restock_requests (
    req_id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id INTEGER,
    item_name TEXT,
    qty_requested INTEGER,
    depot TEXT,
    priority TEXT,
    status TEXT,
    requested_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

/* =========================
   SEED DATA
========================= */

// Zones
const zoneCount = db.prepare('SELECT COUNT(*) AS count FROM zones').get();

if (zoneCount.count === 0) {

    db.prepare(`
        INSERT INTO zones (zone_name)
        VALUES
        ('Zone A'),
        ('Zone B'),
        ('Zone C'),
        ('Zone D'),
        ('Zone E'),
        ('Zone F')
    `).run();

    // Volunteers
    db.prepare(`
        INSERT INTO volunteers
        (name, initials, skill, zone_id, phone, status, color_hex, last_seen)
        VALUES
        ('Arjun Kumar','AK','Medical',1,'9876543210','Active','#ef4444','2 mins ago'),
        ('Priya Sharma','PS','Logistics',2,'9876543211','Active','#3b82f6','5 mins ago'),
        ('Ravi Teja','RT','S&R',3,'9876543212','En Route','#f59e0b','1 min ago'),
        ('Neha Patel','NP','Comms',4,'9876543213','Offline','#a855f7','15 mins ago'),
        ('Kiran Rao','KR','Medical',1,'9876543214','Active','#22c55e','Just now'),
        ('Anjali Mehta','AM','Logistics',5,'9876543215','Active','#06b6d4','3 mins ago'),
        ('Vikram Singh','VS','S&R',6,'9876543216','En Route','#f97316','7 mins ago'),
        ('Rahul Nair','RN','Medical',2,'9876543217','Active','#dc2626','4 mins ago'),
        ('Sneha Reddy','SR','Comms',3,'9876543218','Offline','#8b5cf6','12 mins ago'),
        ('Aditya Joshi','AJ','Logistics',4,'9876543219','Active','#2563eb','9 mins ago'),
        ('Meera Iyer','MI','Medical',5,'9876543220','Active','#16a34a','1 min ago'),
        ('Kabir Khan','KK','S&R',6,'9876543221','En Route','#f59e0b','6 mins ago')
    `).run();

    // Inventory
    db.prepare(`
        INSERT INTO inventory
        (item_code, item_name, category, stock_level, capacity, depot, last_updated)
        VALUES
        ('FD-101','Food Pack','Food',70,100,'Central Depot','2026-05-17'),
        ('WT-202','Water Bottle','Water',25,100,'Zone B Depot','2026-05-17'),
        ('MD-303','Medical Kit','Medical',15,100,'Central Depot','2026-05-17'),
        ('BL-404','Blanket','Relief',80,100,'Zone C Depot','2026-05-17'),
        ('TN-505','Tent','Shelter',45,100,'Zone D Depot','2026-05-17'),
        ('CL-606','Clothes Pack','Relief',55,100,'Central Depot','2026-05-17'),
        ('GN-707','Generator','Equipment',12,50,'Zone E Depot','2026-05-17'),
        ('RC-808','Rice Bag','Food',90,120,'Zone F Depot','2026-05-17'),
        ('MK-909','Medicine Box','Medical',18,80,'Central Depot','2026-05-17'),
        ('FL-010','Flashlight','Equipment',40,70,'Zone B Depot','2026-05-17')
    `).run();

    // Distribution Logs
    db.prepare(`
        INSERT INTO distribution_log
        (log_code, log_time, item_name, quantity, zone_name, vol_name, vehicle, delivery_status, coords)
        VALUES
        ('#DL-4401','09:30:00','Food Pack',20,'Zone A','Arjun Kumar','TRK-21','Delivered','12.97,77.59'),
        ('#DL-4402','10:15:00','Water Bottle',50,'Zone B','Priya Sharma','VAN-11','In Transit','12.98,77.60'),
        ('#DL-4403','11:00:00','Medical Kit',10,'Zone C','Ravi Teja','TRK-07','Delayed','12.99,77.58'),
        ('#DL-4404','11:20:00','Blanket',30,'Zone D','Neha Patel','TRK-15','Delivered','12.95,77.57'),
        ('#DL-4405','11:45:00','Tent',12,'Zone E','Anjali Mehta','VAN-09','In Transit','12.94,77.61'),
        ('#DL-4406','12:10:00','Rice Bag',40,'Zone F','Kabir Khan','TRK-02','Delivered','12.96,77.63'),
        ('#DL-4407','12:30:00','Medicine Box',15,'Zone A','Rahul Nair','AMB-01','Delivered','12.93,77.64'),
        ('#DL-4408','12:50:00','Generator',5,'Zone C','Vikram Singh','TRK-88','Delayed','12.91,77.65'),
        ('#DL-4409','13:10:00','Clothes Pack',25,'Zone D','Sneha Reddy','VAN-45','In Transit','12.90,77.66'),
        ('#DL-4410','13:30:00','Flashlight',18,'Zone B','Aditya Joshi','TRK-30','Delivered','12.92,77.67')
    `).run();
        // Restock Requests
    db.prepare(`
        INSERT INTO restock_requests
        (item_name, qty_requested, depot, priority, status)
        VALUES
        ('Medical Kit',50,'Central Depot','CRITICAL','Pending'),
        ('Water Bottle',100,'Zone B Depot','HIGH','Pending'),
        ('Generator',10,'Zone E Depot','CRITICAL','Pending')
    `).run();

}
module.exports = db;