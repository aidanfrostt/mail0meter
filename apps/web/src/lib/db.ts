/**
 * SQLite for mail0meter: singleton `getDb()`, WAL + foreign keys, and forward-only
 * migrations (contacts, campaigns, send_queue, tracking_events, gmail_tokens, signature).
 * Default path: `{repoRoot}/mailometer.db`; override with `MAILOMETER_DB_PATH`.
 */
import "@/lib/load-root-env";

import fs from "fs";
import path from "path";
import Database from "better-sqlite3";

let dbInstance: Database.Database | null = null;

function resolveRepoRoot(): string {
  let dir = path.resolve(process.cwd());
  for (let i = 0; i < 10; i++) {
    if (fs.existsSync(path.join(dir, "apps", "web", "package.json"))) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return path.resolve(process.cwd(), "..", "..");
}

export function getDbPath(): string {
  const fromEnv = process.env.MAILOMETER_DB_PATH;
  if (fromEnv) return path.resolve(fromEnv);
  return path.join(resolveRepoRoot(), "mailometer.db");
}

function migrate(db: Database.Database): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS contacts (
      id TEXT PRIMARY KEY NOT NULL,
      business_name TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL,
      website TEXT,
      primary_type TEXT NOT NULL DEFAULT '',
      types TEXT NOT NULL DEFAULT '',
      outreach_segment TEXT NOT NULL DEFAULT '',
      website_scheme TEXT NOT NULL DEFAULT '',
      reachable TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_contacts_email ON contacts(email);

    CREATE TABLE IF NOT EXISTS campaigns (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      subject TEXT NOT NULL,
      body_text TEXT NOT NULL,
      body_html TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS send_queue (
      id TEXT PRIMARY KEY NOT NULL,
      contact_id TEXT NOT NULL,
      campaign_id TEXT NOT NULL,
      scheduled_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      attempt_count INTEGER NOT NULL DEFAULT 0,
      last_error TEXT,
      sent_at TEXT,
      gmail_message_id TEXT,
      delivery_id TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE,
      FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_send_queue_dispatch ON send_queue(status, scheduled_at);
    DELETE FROM send_queue
    WHERE EXISTS (
      SELECT 1 FROM send_queue sq2
      WHERE sq2.contact_id = send_queue.contact_id
        AND sq2.campaign_id = send_queue.campaign_id
        AND sq2.rowid < send_queue.rowid
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_send_queue_contact_campaign ON send_queue(contact_id, campaign_id);

    CREATE TABLE IF NOT EXISTS tracking_events (
      id TEXT PRIMARY KEY NOT NULL,
      delivery_id TEXT NOT NULL,
      campaign_id TEXT,
      type TEXT NOT NULL,
      occurred_at TEXT NOT NULL DEFAULT (datetime('now')),
      user_agent TEXT,
      target_url TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_tracking_delivery ON tracking_events(delivery_id);

    CREATE TABLE IF NOT EXISTS gmail_tokens (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      email TEXT NOT NULL,
      refresh_token_enc TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS email_signature (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      body TEXT NOT NULL DEFAULT '',
      body_html TEXT NOT NULL DEFAULT ''
    );
  `);
  const sigCols = db.prepare(`PRAGMA table_info(email_signature)`).all() as { name: string }[];
  if (sigCols.length > 0 && !sigCols.some((c) => c.name === "body_html")) {
    db.exec(`ALTER TABLE email_signature ADD COLUMN body_html TEXT NOT NULL DEFAULT ''`);
  }
  const sigRow = db.prepare(`SELECT 1 FROM email_signature WHERE id = 1`).get();
  if (!sigRow) {
    db.prepare(`INSERT INTO email_signature (id, body, body_html) VALUES (1, '', '')`).run();
  }

  const teCols = db.prepare(`PRAGMA table_info(tracking_events)`).all() as { name: string }[];
  if (teCols.length > 0 && !teCols.some((c) => c.name === "campaign_id")) {
    db.exec(`ALTER TABLE tracking_events ADD COLUMN campaign_id TEXT`);
    db.prepare(
      `UPDATE tracking_events
       SET campaign_id = (
         SELECT sq.campaign_id FROM send_queue sq WHERE sq.delivery_id = tracking_events.delivery_id
       )
       WHERE campaign_id IS NULL`,
    ).run();
  }
  const teColsFinal = db.prepare(`PRAGMA table_info(tracking_events)`).all() as { name: string }[];
  if (teColsFinal.some((c) => c.name === "campaign_id")) {
    db.exec(`CREATE INDEX IF NOT EXISTS idx_tracking_campaign ON tracking_events(campaign_id)`);
  }

  const contactExtraCols = [
    "primary_type",
    "types",
    "outreach_segment",
    "website_scheme",
    "reachable",
  ] as const;
  for (const col of contactExtraCols) {
    const cCols = db.prepare(`PRAGMA table_info(contacts)`).all() as { name: string }[];
    if (cCols.length > 0 && !cCols.some((c) => c.name === col)) {
      db.exec(`ALTER TABLE contacts ADD COLUMN ${col} TEXT NOT NULL DEFAULT ''`);
    }
  }
  db.exec(`CREATE INDEX IF NOT EXISTS idx_contacts_primary_type ON contacts(primary_type)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_contacts_outreach ON contacts(outreach_segment)`);
}

export function getDb(): Database.Database {
  if (dbInstance) return dbInstance;
  const dbPath = getDbPath();
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const db = new Database(dbPath);
  migrate(db);
  dbInstance = db;
  return db;
}
