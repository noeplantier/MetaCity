-- Partners managed by MetaCity Studio. Rejouable sans effet de bord.
CREATE TABLE IF NOT EXISTS partners (
  district TEXT PRIMARY KEY,
  active INTEGER NOT NULL DEFAULT 0,
  name TEXT NOT NULL,
  category TEXT,
  url TEXT,
  cta TEXT,
  disclosure TEXT DEFAULT 'Partenaire',
  utm TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO partners (district, active, name, category, url, cta, disclosure, utm)
VALUES
  ('Canggu',   0, 'À remplacer', 'Villa',  '', 'Réserver cette villa', 'Partenaire', '?utm_source=metacity&utm_medium=preview&utm_campaign=canggu'),
  ('LeMarais', 0, 'À remplacer', 'Musée',  '', 'Réserver ce musée',    'Partenaire', '?utm_source=metacity&utm_medium=preview&utm_campaign=lemarais'),
  ('Shibuya',  0, 'À remplacer', 'Hôtel',  '', 'Réserver cet hôtel',   'Partenaire', '?utm_source=metacity&utm_medium=preview&utm_campaign=shibuya');
