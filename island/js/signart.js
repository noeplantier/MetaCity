// The painted side of the shops, for the Island Story: what is on their fronts, their hanging signs, their menus and price
// lists, and what stands on their shelves, all drawn here on one canvas when the game opens. Every name is made up: no real
// shop, brand or bank is shown (data/clearances.json says what may be). What is written is what a shop in Bali tells the
// people who walk past it: its name, what it sells, a price. signboards.js puts them up.
import { art } from './goods-art.js';

export const WIDE = 2048;
const FACE = [1024, 112], ROUND = [128, 128], SHEET = [170, 256], SHELF = [512, 128], CARD = [256, 128];
const SANS = '"Avenir Next", "Futura", "Century Gothic", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif', HEAVY = '"Arial Black", "Avenir Next Heavy", "Futura", Impact, "Roboto Black", sans-serif', NARROW = '"Avenir Next Condensed", "Arial Narrow", "Roboto Condensed", sans-serif',
      SERIF = 'Didot, "Bodoni 72", "Playfair Display", Georgia, serif', SCRIPT = '"Snell Roundhand", "Savoye LET", "Brush Script MT", "Segoe Script", "Dancing Script", cursive', SLAB = 'Rockwell, "American Typewriter", "Roboto Slab", Georgia, serif', CHALK = '"Chalkboard SE", "Chalkduster", "Comic Neue", "Segoe Print", cursive';

/// What each shop has on its front, by what it sells (shops.js, TRADES_OF): how it is made (`light` a lit box, `print` a printed
/// cloth, `wood` a painted board, `slim` a plain one, `tube` bent glass, `wall` letters on the plaster), its name, a line under it, its colours.
export const FACES = {
  LAUNDRY: ['light', 'Cuci Kilat', 'LAUNDRY|SAME DAY · 15K / KG', '#1d6fc4', '#ffffff', '#ffd23f', 'washer'],
  APOTEK: ['light', 'Apotek Waras', 'PHARMACY|OPEN 7 AM – 11 PM', '#0f8a5f', '#ffffff', '#e8fff4', 'cross'],
  SALON: ['light', 'Salon Jepun', 'HAIR · NAILS · CREAMBATH|FROM 60K', '#b3336b', '#ffffff', '#ffe0ec', 'scissors'],
  HELM: ['print', 'Rumah Helm', 'HELMETS · VISORS · GLOVES', '#f2c21a', '#15181c', '#c4242b', 'helmet'],
  PULSA: ['print', 'Pulsa Nyambung', 'SIM CARDS · eSIM · TOP-UP', '#c4242b', '#ffffff', '#ffd23f', 'phone'],
  BENGKEL: ['print', 'Bengkel Pak Roda', 'SCOOTER REPAIR · TYRES · OIL', '#16181c', '#ffd21f', '#d8342b', 'wrench'],
  'SEWA MOTOR': ['print', 'Gas Terus Rent', 'SCOOTERS · 80K A DAY · HELMETS FREE', '#0c7f8c', '#ffffff', '#ffd23f', 'scooter'],
  PENJAHIT: ['wood', 'Jahit Rapi', 'TAILOR · ALTERATIONS IN A DAY', '#e9dcc0', '#5a2f22', '#a34a33', 'needle'],
  FOTOKOPI: ['light', 'Kopi Kertas', 'COPIES · PRINTING · VISA PHOTOS', '#f5f6f8', '#1c4fa0', '#e4572e', 'copier'],
  BUKU: ['wood', 'Halaman Lipat', 'SECOND-HAND BOOKS · 9 LANGUAGES', '#23443b', '#f4e9cf', '#d9b45f', 'book'],
  BUNGA: ['wood', 'Bunga Pagi', 'FLOWERS · OFFERINGS · WREATHS', '#f3e3df', '#7c2f49', '#5c8a5a', 'flower'],
  'TOKO KAIN': ['print', 'Kain Lestari', 'FABRICS · ENDEK · LACE BY THE METRE', '#6d2347', '#ffe9c2', '#e9b949', 'cloth'],
  SEPATU: ['light', 'Langkah Baru', 'SHOES · SANDALS · REPAIR', '#23262b', '#ffffff', '#ff7a3d', 'shoe'],
  KUNCI: ['print', 'Kunci Ganda', 'KEYS CUT IN 5 MINUTES · PADLOCKS', '#ffd21f', '#1a1c20', '#c4242b', 'key'],
  'CAT DAN PAKU': ['print', 'Toko Cat & Paku', 'PAINT · NAILS · TOOLS · PIPES', '#e4572e', '#ffffff', '#1c4fa0', 'brush'],
  SPA: ['wood', 'Tirta Santai', 'BALINESE MASSAGE · FOOT REFLEXOLOGY · 150K / HOUR', '#3c4a3a', '#f3ead2', '#c9a862', 'lotus'],
  KOPI: ['slim', 'kopi teduh', 'SPECIALTY COFFEE · ROASTED HERE', '#f3efe6', '#23201c', '#b5522f', 'cup'],
  ROTI: ['slim', 'roti & ragi', 'SOURDOUGH · PASTRIES · FROM 6 AM', '#e7c9a0', '#4a2a18', '#8c3f22', 'bread'],
  SARAPAN: ['slim', 'telur mata sapi', 'ALL-DAY BREAKFAST · BRUNCH', '#f6d76b', '#2b2a26', '#d8512f', 'egg'],
  'JUS BUAH': ['print', 'Segar Betul', 'FRESH JUICE · SMOOTHIE BOWLS · 25K', '#2f9e55', '#ffffff', '#ffd23f', 'juice', 'jeruk', 'kelapa'],
  'ES KRIM': ['slim', 'es krim siang', 'GELATO · COCONUT ICE CREAM', '#f7c6cf', '#6b2440', '#2f9e8f', 'cone'],
  'KOPI SUSU': ['slim', 'susu aren', 'ICED COFFEE · PALM SUGAR · 22K', '#2f4a43', '#f5ecd8', '#e2a24a', 'cup'],
  KUE: ['slim', 'kue nenek', 'CAKES · BALINESE SWEETS', '#e8efe6', '#2f5a48', '#d8769a', 'cake'],
  DAPUR: ['wood', 'Dapur Sawah', 'PLANT-BASED KITCHEN · BOWLS · KOMBUCHA', '#4d6b48', '#f6efda', '#e2b04a', 'pot'],
  BATIK: ['wall', 'BATIK SENJA', 'HAND-DRAWN CLOTH', 0, 0, 0, 'flower'], LINEN: ['wall', 'LINEN & GARAM', 'CLOTHES FOR WARM DAYS', 0, 0, 0, 'leaf'], SURF: ['wall', 'OMBAK KIRI', 'BOARDS · WAX · LESSONS', 0, 0, 0, 'wave'], KERAMIK: ['wall', 'TANAH LIAT', 'CERAMICS MADE HERE', 0, 0, 0, 'vase'],
  PERAK: ['wall', 'PERAK & BULAN', 'SILVER · RINGS IN AN HOUR', 0, 0, 0, 'ring'], ROTAN: ['wall', 'RUMAH ROTAN', 'BASKETS · LAMPS · CHAIRS', 0, 0, 0, 'basket'], SANDAL: ['wall', 'JALAN KAKI', 'LEATHER SANDALS TO MEASURE', 0, 0, 0, 'sandal'], YOGA: ['wall', 'NAPAS PAGI', 'YOGA · BREATH · FROM 7 AM', 0, 0, 0, 'lotus'],
  WARUNG: ['print', 'Warung Bu Seruni', 'NASI CAMPUR · AYAM BETUTU · ES JERUK', '#d8342b', '#ffffff', '#ffd23f', 'bowl', 'nasi', 'betutu'],
  'NASI CAMPUR': ['print', 'Nasi Campur Pojok', 'MIXED RICE · 25K · TAKE AWAY', '#1f8a4c', '#ffffff', '#ffd23f', 'bowl', 'nasi', 'jeruk'],
  BAKSO: ['print', 'Bakso Mas Gondrong', 'MEATBALL SOUP · NOODLES · 20K', '#1558a8', '#ffffff', '#ffd23f', 'bowl', 'mie', 'jeruk'],
  SATE: ['print', 'Sate Arang', 'CHARCOAL SATAY · 10 STICKS 30K', '#7a1f16', '#ffe9b0', '#ffb01f', 'sate', 'sate', 'sate'],
  'NASI GORENG': ['print', 'Nasi Goreng Gila', 'FRIED RICE · HOT, VERY HOT · 25K', '#f08a1d', '#ffffff', '#b3201f', 'pot', 'nasi', 'mie'],
  'MIE AYAM': ['print', 'Mie Ayam Lumayan', 'CHICKEN NOODLES · DUMPLINGS · 18K', '#f2c21a', '#8f1f18', '#1f8a4c', 'bowl', 'mie', 'kelapa'],
  'ES KELAPA': ['print', 'Es Kelapa Muda', 'YOUNG COCONUT · 20K · ICE COLD', '#2aa7a0', '#ffffff', '#ffe066', 'coconut', 'kelapa', 'kelapa'],
  MINIMARKET: ['light', 'Mini Kita', '24 HOURS|DRINKS · SNACKS · SUNSCREEN', '#d62f2f', '#ffffff', '#ffd23f', 'cart'],
  TOKO: ['light', 'Toko Dua Jam', 'OPEN 24 HOURS|EVERYTHING, NEARLY', '#1b6b4a', '#ffffff', '#ffd23f', 'cart'],
  RESTO: ['wood', 'Meja Panjang', 'GRILLED FISH · WOOD FIRE · COCKTAILS', '#2b2724', '#f0dcb4', '#d98a3a', 'fish'],
  SEAFOOD: ['print', 'Ikan Bakar Segara', 'SEAFOOD BY THE KILO · CHOOSE YOUR FISH', '#0d4f8a', '#ffffff', '#ffd23f', 'fish', 'sate', 'kelapa'],
  RUMAH_MAKAN: ['print', 'Rumah Makan Dua Sendok', 'HOME COOKING · RICE, 20 DISHES', '#8f1f18', '#ffe9b0', '#f2c21a', 'pot', 'betutu', 'nasi'],
  KARAOKE: ['tube', 'Suara Emas', 'FAMILY KARAOKE · ROOMS FROM 90K / HOUR', '#160f22', '#ff5fa8', '#5fd8ff', 'mic'],
  BILIAR: ['tube', 'Bola Delapan', 'BILLIARDS · 40K / HOUR · COLD DRINKS', '#0d1f18', '#7dffb0', '#ffcf4a', 'ball'],
  CLUB: ['tube', 'MALAM', 'CLUB · DJs FROM 10 PM · 21+', '#0a0a10', '#ffffff', '#b06bff', 'disc'],
  // the great places (data/clubs.json)
  layar: ['wood', 'Layar Beach House', 'KITCHEN · POOL · SUNSET FROM 5 PM', '#5d4632', '#f4e6c8', '#e0b25a', 'wave'],
  ombak: ['light', 'OMBAK', 'BEACH CLUB|TWO POOLS · ONE BEACH', '#f7f4ec', '#12788f', '#12788f', 'wave'],
  tebing: ['light', 'CASA TEBING', 'CLIFF CLUB|POOL · TABLES · SUNSET BELOW', '#f6f1e6', '#1f5c78', '#c8643c', 'wave'],
  sarang: ['tube', 'Sarang Social', 'COCKTAILS · BILLIARDS · DANCING AFTER DARK', '#12352c', '#ffcf5a', '#7dffc8', 'disc'],
  tepi: ['wood', 'Tepi', 'ROOMS · BREAKFAST · THE EDGE', '#3f6276', '#f4ecd8', '#e8c27a', 'wave'],
  lot_kelapa: ['wood', 'Parkir Kelapa', 'SCOOTERS · CARS · DAY & NIGHT', '#2f5b3a', '#f6f1e2', '#ffd65a', 'coconut'], lot_tebing: ['print', 'Parkir Tebing', 'BUSES · CARS · SCOOTERS · THE TEMPLE ON FOOT', '#1c4fa0', '#ffffff', '#ffd21f', 'wave'],
  lot_fajar: ['wood', 'Parkir Fajar', 'FIVE MINUTES FROM THE SUNRISE', '#b4562f', '#fff3d8', '#ffd98a', 'scooter'], lot_aman: ['light', 'Aman Parkir', 'IN · OUT|SAFE', '#ffd21f', '#17181b', '#17181b', 'key'],
  lot_senja: ['slim', 'Valet Senja', 'VALET · leave the key, keep the number', '#141416', '#f3e3b4', '#d9b45a', 'key'],
  // the street of the night at Sanur, and who is in it
  kunang: ['tube', 'Gang Kunang-Kunang', 'FIREFLY LANE · SONGS · GAMES · FOOD TILL TWO', '#0c0a1c', '#ffe37a', '#7ddcff', 'firefly'],
  nada: ['tube', 'Nada Kunang', 'KARAOKE · THREE ROOMS · 15K A SONG', '#170d2a', '#b98bff', '#5fd8ff', 'mic'], bola_biru: ['tube', 'Bola Biru', 'BILLIARDS · 20K A GAME · SOFT DRINKS', '#08201a', '#7dffb0', '#5fb8ff', 'ball'],
  kedip: ['tube', 'KEDIP', 'ARCADE · CLAW MACHINES · NO BETTING, ONLY PLUSH', '#0a1230', '#ffffff', '#4aa8ff', 'star'], begadang: ['tube', 'Begadang', 'BAR · DANCE FLOOR · WATER IS FREE', '#220a14', '#ff6f8f', '#c08bff', 'disc'],
  lapar: ['print', 'Lapar Malam', 'FRIED RICE · SATAY · NOODLES · TILL 2 AM', '#c4242b', '#ffffff', '#ffd23f', 'pot', 'nasi', 'sate'],
  luna: ['tube', 'Cantina Luna', 'TACOS · MEZCAL & ARAK · DANCING', '#7a1748', '#ffd23f', '#ff7ab8', 'disc'],
};
/// The banks whose cash machines stand by the minimarkets, all made up, until data/clearances.json clears a real one: its name, its sign's two colours.
export const BANKS = { biru: ['Bank Nusa Biru', '#0e3f86', '#f6b21b'], jingga: ['Bank Niaga Desa', '#0b6e78', '#f07b22'], kuning: ['Bank Mandala', '#12325e', '#ffc928'] };
export const ROUNDS = ['cup', 'scissors', 'cross', 'washer', 'mic', 'ball', 'lotus', 'bowl', 'coconut', 'wave', 'key', 'bread', 'fish', 'card', 'cone', 'scooter'];
export const SHEETS = ['menu_kopi', 'menu_warung', 'menu_resto', 'pijat', 'sewa', 'surf', 'yoga', 'happy', 'musik', 'jus', 'laundry', 'karaoke', 'tarif', 'tarif_valet', 'aturan', 'lagu'];
export const SHELVES = ['snack', 'minuman', 'kaleng', 'sabun', 'obat', 'buku', 'sepatu', 'kain', 'cat', 'botol', 'toples', 'roti'];
export const CARDS = ['buka', 'wifi', 'qr', 'parkir', 'atm', 'atm_menu', 'lirik', 'panggung', 'skor', 'kapur', 'toilet', 'dorong', 'harga', 'rokok', 'peta', 'kasir', 'game_ombak', 'game_kunang', 'game_ular', 'game_layang', 'mural', 'koin', 'air_gratis'];

/// Icons as strokes in a square of 24.
const ICON = {
  firefly: 'M12 9a3 5 0 1 0 0 10 3 5 0 0 0 0-10zM10.500 6.500h3v2.500h-3zM10 9C6 4 2 6 3 9s4 3 6.500 2M14 9c4-5 8-3 7 0s-4 3-6.500 2M9.500 16h5', star: 'M12 2l3 7 7 .6-5.400 4.700 1.700 7.200L12 17.600 5.700 21.500l1.700-7.200L2 9.600 9 9z',
  washer: 'M5 3h14v18H5zM5 7h14M8 5h2M12 18.500a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM9 15c1.500-1.500 3 .8 6-.6', cross: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z', scissors: 'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.500 8L20 18M8.500 16L20 6',
  helmet: 'M3 15c0-7 4-11 9-11s9 4 9 10v3h-8l-2-5H4zM13 12h8', phone: 'M7 2h10v20H7zM7 18h10M11 20h2', wrench: 'M14 7a5 5 0 0 1 6-4l-3 3 1 3 3 1 1-1a5 5 0 0 1-7 5L7 22l-4-4 8-8a5 5 0 0 1 3-3z', scooter: 'M5 20a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM19 20a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM7.500 17.500h6l3-4-2-8h-3M3 13h6l1 4',
  needle: 'M4 20L20 4M17 4l3 3M6 13c-4 4 3 7 6 3s6-2 5 2', copier: 'M6 9V3h12v6M4 9h16v8H4zM7 14h10v7H7z', book: 'M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14', flower: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 9c-3-6 3-6 0 0zM15 12c6-3 6 3 0 0zM12 15c3 6-3 6 0 0zM9 12c-6 3-6-3 0 0z', cloth: 'M4 5h12v14H4zM16 5c4 0 4 6 0 6M4 9h12M4 13h12',
  shoe: 'M3 17V8l5 1 4 4 7 1c2 1 2 3 2 5H3zM9 11l2-1M11 13l2-1', key: 'M8 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h9v3M17 12v3', brush: 'M4 4h14v6H4zM18 6h3v6h-9v3M10 15h4v6h-4z', lotus: 'M12 20C5 20 2 15 2 11c4 0 6 2 7 4-1-4 0-8 3-11 3 3 4 7 3 11 1-2 3-4 7-4 0 4-3 9-10 9z', cup: 'M4 8h13v6a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6zM17 9h2a2.500 2.500 0 0 1 0 6h-2M8 5c-1-2 1-2 0-4M12 5c-1-2 1-2 0-4',
  bread: 'M4 12c-3-5 2-7 8-7s11 2 8 7v8H4zM9 9l-1 4M13 9l-1 4M17 9l-1 4', egg: 'M12 3c5 0 9 4 9 9s-3 9-8 9-10-3-10-9 4-9 9-9zM12 9a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z', juice: 'M6 8h12l-2 13H8zM12 8l3-6h3M7 12h10', cone: 'M7 10a5 5 0 1 1 10 0zM7 10l5 12 5-12zM9.500 15l4-5M14.500 15l-4-5', cake: 'M4 12h16v8H4zM4 15c2 2 3-1 5 0s3 1 5 0 4 1 6 0M12 12V7M12 5V3', pot: 'M4 10h16v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3zM2 12h2M20 12h2M7 7h10M12 7V4',
  leaf: 'M4 20C4 9 11 4 21 3c0 11-6 16-14 14M4 20c3-6 7-9 12-12', wave: 'M2 17c4 0 5-3 6-6 2-5 8-6 11-2-4-1-6 1-5 4 1 3 5 4 8 4M2 21h20', vase: 'M9 3h6M10 3c0 5-5 6-5 11 0 4 3 7 7 7s7-3 7-7c0-5-5-6-5-11M6 12h12', ring: 'M12 22a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM9 3h6l2 3-5 4-5-4z', basket: 'M3 10h18l-2 10H5zM7 10l3-6M17 10l-3-6M8 13v5M12 13v5M16 13v5', sandal: 'M9 2c4 0 5 4 4 9s1 11-3 11-5-5-5-10S6 2 9 2zM5 11c3-4 6-4 8 0', bowl: 'M3 12h18c0 5-4 8-9 8s-9-3-9-8zM8 20h8M9 9c-1-2 1-2 0-5M14 9c-1-2 1-2 0-5',
  sate: 'M3 21L21 3M7 14l3 3M10 11l3 3M13 8l3 3M5.500 15.500a2 2 0 0 0 3 3M8.500 12.500a2 2 0 0 0 3 3M11.500 9.500a2 2 0 0 0 3 3', coconut: 'M12 21a8 8 0 0 0 8-8c0-3-3-5-8-5s-8 2-8 5a8 8 0 0 0 8 8zM12 12c3 0 5-1 5-2M14 9l3-7h3', fish: 'M2 12c4-6 11-6 15 0-4 6-11 6-15 0zM17 12l5-4v8zM6 11h.1', mic: 'M9 3h6v9a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v4M8 22h8', ball: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 15.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM11 11h2v2h-2z',
  disc: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM12 6a6 6 0 0 1 6 6', card: 'M2 5h20v14H2zM2 9h20M5 15h5', cart: 'M2 4h3l3 11h10l3-8H6M9 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM17 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
};

/// Where each picture is on the canvas: [x, y, width, height] by name (`f:` a front, `r:` a hanging sign, `s:` a sheet, `p:` a shelf, `c:` a card).
export const CELLS = (() => {
  const out = {}; let y = 0;
  const lay = (key, names, [w, h], cols) => { names.forEach((n, i) => { out[key + n] = [(i % cols) * w, y + Math.floor(i / cols) * h, w, h]; }); y += Math.ceil(names.length / cols) * h; };
  lay('f:', Object.keys(FACES), FACE, 2); lay('r:', ROUNDS, ROUND, 16); lay('s:', SHEETS, SHEET, 12); lay('h:', Object.keys(BANKS), SHELF, 4); lay('p:', SHELVES, SHELF, 4); lay('c:', CARDS, CARD, 8); out.tall = y;
  return Object.freeze(out);
})();

const roll = seed => { let s = Math.floor(seed * 1e6) + 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
const hue = (hex, k) => { const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); return `rgb(${v.map(c => Math.round(Math.max(0, Math.min(255, k > 0 ? c + (255 - c) * k : c * (1 + k))))).join()})`; };

/// Text no wider than `most`, its middle line at y. Answers how wide it came out.
function write(g, text, x, y, high, font, fill, { most = 1e9, align = 'left', weight = '', space = 0, stroke = null, line = 0, shadow = null } = {}) {
  g.save(); g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const set = h => { g.font = `${weight} ${h.toFixed(1)}px ${font}`.trim(); if ('letterSpacing' in g) g.letterSpacing = (space * h).toFixed(1) + 'px'; }; set(high);
  let wide = g.measureText(text).width; if (wide > most) { high *= most / wide; set(high); wide = g.measureText(text).width; }
  if (shadow) { g.shadowColor = shadow[0]; g.shadowBlur = shadow[1]; g.shadowOffsetX = shadow[2] || 0; g.shadowOffsetY = shadow[3] ?? 0; }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = line; g.strokeText(text, x, y); g.shadowColor = 'transparent'; }
  g.fillStyle = fill; g.fillText(text, x, y); g.restore(); return wide;
}
function icon(g, name, x, y, size, colour, thick = 1.7) {
  if (!ICON[name]) return; g.save(); g.translate(x - size / 2, y - size / 2); g.scale(size / 24, size / 24); g.lineWidth = thick; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = colour; g.stroke(new Path2D(ICON[name])); g.restore();
}
const box = (g, x, y, w, h, fill) => { g.fillStyle = fill; g.fillRect(x, y, w, h); };
const disc = (g, x, y, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
const pill = (g, x, y, w, h, r, fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); g.fill(); };
/// Weather: rain runs down from the top edge, dust along the foot.
function worn(g, w, h, seed, much = 0.10) {
  const rnd = roll(seed); g.save();
  for (let i = 0; i < 46; i++) { const x = rnd() * w, l = h * (0.15 + rnd() * 0.8), a = g.createLinearGradient(0, 0, 0, l); a.addColorStop(0, `rgba(40,34,26,${(much * rnd()).toFixed(3)})`); a.addColorStop(1, 'rgba(40,34,26,0)'); g.fillStyle = a; g.fillRect(x, 0, 1 + rnd() * 4, l); }
  const a = g.createLinearGradient(0, h * 0.7, 0, h); a.addColorStop(0, 'rgba(70,54,36,0)'); a.addColorStop(1, `rgba(70,54,36,${much * 1.3})`); g.fillStyle = a; g.fillRect(0, h * 0.7, w, h * 0.3); g.restore();
}

const MAKE = {
  light(g, w, h, [, name, line, bg, ink, more, sign]) {
    const a = g.createLinearGradient(0, 0, 0, h); a.addColorStop(0, hue(bg, 0.16)); a.addColorStop(0.5, bg); a.addColorStop(1, hue(bg, -0.22)); g.fillStyle = a; g.fillRect(0, 0, w, h);
    const [big, small] = line.split('|'), cut = small ? w * 0.63 : w; box(g, 0, h * 0.90, w, h * 0.1, more);
    if (small) { g.fillStyle = more; g.beginPath(); g.moveTo(cut + 22, 0); g.lineTo(w * 0.985, 0); g.lineTo(w * 0.985 - 22, h); g.lineTo(cut, h); g.fill(); }
    disc(g, 62, h * 0.45, h * 0.36, '#ffffff'); icon(g, sign, 62, h * 0.45, h * 0.46, hue(bg, -0.1), 2);
    write(g, name, 118, h * 0.47, h * 0.60, HEAVY, ink, { most: cut - 140, weight: '900', shadow: ['rgba(0,0,0,.35)', 5, 0, 3] });
    if (small) { const dark = parseInt(more.slice(1, 3), 16) > 150 ? hue(bg, -0.45) : '#fff'; write(g, big, (cut + w) / 2 + 2, h * 0.34, h * 0.32, SANS, dark, { most: (w - cut) * 0.82, align: 'center', weight: '800' }); write(g, small, (cut + w) / 2 - 6, h * 0.69, h * 0.21, SANS, dark, { most: (w - cut) * 0.82, align: 'center', weight: '600' }); }
    const t = g.createLinearGradient(0, 0, 0, h); t.addColorStop(0.28, 'rgba(255,255,255,0)'); t.addColorStop(0.36, 'rgba(255,255,255,.13)'); t.addColorStop(0.44, 'rgba(255,255,255,0)'); t.addColorStop(0.62, 'rgba(255,255,255,0)'); t.addColorStop(0.7, 'rgba(255,255,255,.1)'); t.addColorStop(0.78, 'rgba(255,255,255,0)'); g.fillStyle = t; g.fillRect(0, 0, w, h);        // the tubes behind
  },
  print(g, w, h, [, name, line, bg, ink, more, sign, left, right], pics) {
    box(g, 0, 0, w, h, bg); g.save(); g.globalAlpha = 0.16; g.fillStyle = hue(bg, 0.6); for (let i = 0; i < 24; i += 2) { const a = i / 24 * Math.PI * 2, b = a + 0.262; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + Math.cos(a) * w, h / 2 + Math.sin(a) * w); g.lineTo(w / 2 + Math.cos(b) * w, h / 2 + Math.sin(b) * w); g.fill(); } g.restore();
    const side = (id, x) => { const p = id && pics.get(id); disc(g, x, h * 0.5, h * 0.55, hue(bg, -0.25)); if (p) g.drawImage(p, x - h * 0.52, h * 0.5 - h * 0.52, h * 1.04, h * 1.04); else { disc(g, x, h * 0.5, h * 0.42, more); icon(g, sign, x, h * 0.5, h * 0.56, hue(bg, -0.5), 2); } };
    side(left, 78); side(right, w - 78);
    const dark = parseInt(ink.slice(1, 3), 16) < 90; write(g, name, w / 2, h * 0.36, h * 0.58, HEAVY, ink, { most: w - 320, align: 'center', weight: '900', stroke: dark ? '#ffffff' : hue(bg, -0.6), line: 9, shadow: ['rgba(0,0,0,.4)', 0, 3, 4] });
    const wide = w - 330; pill(g, (w - wide) / 2, h * 0.67, wide, h * 0.25, h * 0.06, more); write(g, line, w / 2, h * 0.80, h * 0.19, SANS, parseInt(more.slice(3, 5), 16) > 120 ? '#1a1410' : '#ffffff', { most: wide - 24, align: 'center', weight: '800', space: 0.03 });
    worn(g, w, h, name.length * 0.13, 0.13);
  },
  wood(g, w, h, [, name, line, bg, ink, more, sign]) {
    const rnd = roll(name.length * 0.37), n = 4; for (let i = 0; i < n; i++) { box(g, 0, i * h / n, w, h / n, hue(bg, (rnd() - 0.5) * 0.12)); box(g, 0, i * h / n, w, 1.6, 'rgba(0,0,0,.32)'); }
    g.save(); g.lineWidth = 1; for (let i = 0; i < 90; i++) { const y = rnd() * h, x = rnd() * w, l = 60 + rnd() * 260; g.strokeStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${(0.03 + rnd() * 0.07).toFixed(3)})`; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + l * 0.3, y + rnd() * 5 - 2.5, x + l * 0.7, y + rnd() * 5 - 2.5, x + l, y); g.stroke(); } g.restore();
    const wide = write(g, name, w / 2, h * 0.38, h * 0.74, SCRIPT, ink, { most: w * 0.52, align: 'center', weight: '700', shadow: ['rgba(0,0,0,.4)', 3, 1, 2] });
    for (const e of [-1, 1]) { const x = w / 2 + e * (wide / 2 + 58); icon(g, sign, x, h * 0.4, h * 0.44, more, 1.6); g.strokeStyle = more; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x + e * 38, h * 0.4); g.lineTo(x + e * 130, h * 0.4); g.stroke(); disc(g, x + e * 138, h * 0.4, 4, more); }
    write(g, line, w / 2, h * 0.82, h * 0.17, SANS, ink, { most: w * 0.8, align: 'center', weight: '600', space: 0.16 }); worn(g, w, h, 0.31, 0.12);
  },
  slim(g, w, h, [, name, line, bg, ink, more, sign]) {
    box(g, 0, 0, w, h, bg); icon(g, sign, w * 0.5 - 250, h * 0.5, h * 0.56, more, 1.5);
    const wide = write(g, name, w * 0.5 - 200, h * 0.44, h * 0.62, SANS, ink, { most: 330, weight: '500', space: -0.02 }); g.fillStyle = more; g.fillRect(w * 0.5 - 200 + wide + 26, h * 0.24, 2.5, h * 0.52);
    const rows = line.split(' · '), at = w * 0.5 - 200 + wide + 46; write(g, rows[0], at, h * 0.37, h * 0.19, SANS, ink, { weight: '700', space: 0.12, most: 300 }); write(g, rows.slice(1).join(' · '), at, h * 0.65, h * 0.17, SANS, ink, { weight: '500', space: 0.1, most: 300 }); worn(g, w, h, name.length * 0.21, 0.06);
  },
  tube(g, w, h, [, name, line, bg, ink, more, sign]) {
    const rnd = roll(0.77); box(g, 0, 0, w, h, bg); g.fillStyle = 'rgba(255,255,255,.028)'; for (let i = 0; i < 8; i++) for (let j = 0; j < 17; j++) if (rnd() < 0.7) g.fillRect(j * 64 + (i % 2) * 32 - 32, i * 14, 61, 12);
    const script = name !== name.toUpperCase(), glow = (draw, c) => { g.save(); g.shadowColor = c; for (const b of script ? [14] : [34, 16, 7]) { g.shadowBlur = b; draw(c); } g.restore(); draw('#ffffff', true); };
    glow((c, core) => { g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${h * (script ? 0.57 : 0.62)}px ${script ? SCRIPT : SANS}`; if ('letterSpacing' in g) g.letterSpacing = name === name.toUpperCase() ? '22px' : '2px'; g.lineWidth = core ? 1.6 : 4.6; g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = c; if (!script) g.strokeText(name, w / 2, h * 0.40, w * 0.55); else { g.globalAlpha = core ? 0.35 : 1; g.fillText(name, w / 2, h * 0.37, w * 0.56); } g.restore(); }, ink === '#ffffff' ? more : ink);
    for (const e of [-1, 1]) glow((c, core) => icon(g, sign, w / 2 + e * 350, h * 0.44, h * 0.66, c, core ? 0.5 : 1.5), more);
    write(g, line, w / 2, h * 0.86, h * 0.165, SANS, '#ffffff', { most: w * 0.62, align: 'center', weight: '700', space: 0.12, shadow: [more, 12] });
  },
  wall(g, w, h, [, name, line, , , , sign]) {                 // white where there is a letter: the colour is the paint's (signboards.js)
    box(g, 0, 0, w, h, '#000'); const wide = write(g, name, w / 2 + 34, h * 0.36, h * 0.52, SERIF, '#fff', { align: 'center', most: w * 0.62, weight: '700', space: 0.14 }); icon(g, sign, w / 2 + 34 - wide / 2 - 62, h * 0.42, h * 0.58, '#fff', 1.5);
    write(g, line, w / 2 + 34, h * 0.81, h * 0.17, SANS, '#fff', { align: 'center', most: w * 0.6, weight: '700', space: 0.2 });
  },
};

// ------------------------------------------------------------------------------------------------ what hangs and what lists
const ROUND_OF = { cup: ['#f3efe6', '#23201c'], scissors: ['#b3336b', '#fff'], cross: ['#0f8a5f', '#fff'], washer: ['#1d6fc4', '#fff'], mic: ['#1b1228', '#ff5fa8'], ball: ['#0d3324', '#7dffb0'], lotus: ['#3c4a3a', '#f3ead2'], bowl: ['#d8342b', '#ffe066'], coconut: ['#2aa7a0', '#fff'], wave: ['#f3efe6', '#1b5f86'], key: ['#ffd21f', '#1a1c20'], bread: ['#e7c9a0', '#4a2a18'], fish: ['#0d4f8a', '#fff'], card: ['#0e3f86', '#f6b21b'], cone: ['#f7c6cf', '#6b2440'], scooter: ['#0c7f8c', '#fff'] };
function round(g, w, h, name) { const [bg, ink] = ROUND_OF[name]; box(g, 0, 0, w, h, bg); g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.arc(w / 2, h / 2, w * 0.43, 0, Math.PI * 2); g.stroke(); icon(g, name, w / 2, h / 2, w * 0.56, ink, 1.7); worn(g, w, h, 0.5, 0.08); }

const LISTS = {
  aturan: ['#0f1430', '#ffe37a', 'House rules', ['“No” means no', 'Once is a question', 'Twice is a bother', 'Water is free', 'Need a hand? Ask us', 'Walk home, or ride along'], null], lagu: ['#1b1030', '#d9c2ff', 'Tonight', ['1. WAYAN', '2. MIA', '3. WAYAN', '4. the whole table', '5. WAYAN', '6. …Wayan, please'], null],
  tarif: ['#1c4fa0', '#ffffff', 'Parking', ['Scooter 2.000', 'Car 5.000', 'Minibus 10.000', 'First minute free', 'Lock your bars', 'Helmets: ask us'], null], tarif_valet: ['#141416', '#f3e3b4', 'Valet', ['Scooter 5.000', 'Car 20.000', 'Minibus 30.000', 'Keys at the desk', 'Until 2 AM'], null],
  menu_kopi: ['#f6f1e6', '#2a241d', 'kopi', ['Espresso 25', 'Long black 28', 'Flat white 35', 'Iced palm sugar 32', 'Banana bread 30', 'Avocado toast 65'], 'kopisusu'], menu_warung: ['#ffe9b0', '#7a1f16', 'Menu', ['Nasi campur 25', 'Nasi goreng 25', 'Mie goreng 25', 'Ayam betutu 45', 'Es jeruk 10', 'Es kelapa 20'], 'nasi'],
  menu_resto: ['#24211e', '#f0dcb4', 'Tonight', ['Snapper, wood fire 145', 'Prawns, garlic 130', 'Pork ribs 160', 'Jackfruit rendang 85', 'Arak sour 95', 'Coconut tart 55'], 'sate'], pijat: ['#e9e2cf', '#3c4a3a', 'Massage', ['Balinese, 60 min 150', 'Deep tissue 200', 'Foot reflexology 100', 'Back and neck 90', 'Hot stones 250', 'Four hands 320'], null],
  sewa: ['#0c7f8c', '#ffffff', 'For rent', ['1 day 80', '1 week 450', '1 month 1.300', 'Surf rack 15', '2 helmets free', 'Fuel: yours'], null], surf: ['#1b5f86', '#ffffff', 'Surf', ['Lesson, 2 h 350', 'Board, 2 h 60', 'Board, 1 day 120', 'Wax 40', 'Low tide: reef!', 'High tide: go'], null],
  yoga: ['#efe3dc', '#7c4a3a', 'Classes', ['07:00 Vinyasa', '09:00 Hatha', '12:00 Breath', '16:30 Yin', '18:00 Sunset flow', 'Drop-in 130'], null], happy: ['#d8512f', '#fff3d0', 'Happy hour', ['5 to 7 PM', '2 for 1', 'Beer 35', 'Arak & lime 50', 'Mocktails 40', 'Snacks 30'], 'bir'],
  musik: ['#1b1228', '#ff9ac8', 'Live music', ['Every night', '8 PM', 'Reggae Friday', 'Jazz Sunday', 'Open mic Tuesday', 'No cover'], null], jus: ['#f7d458', '#2f6b34', 'Fresh juice', ['Watermelon 20', 'Mango 25', 'Dragon fruit 25', 'Papaya & lime 22', 'Avocado 28', 'No sugar? Ask!'], 'jeruk'],
  laundry: ['#ffffff', '#1d6fc4', 'Price list', ['Wash & fold 15 / kg', 'Express 25 / kg', 'Bed sheets 20', 'Shoes 35', 'Surf bag 40', 'Ready by 6 PM'], null], karaoke: ['#160f22', '#5fd8ff', 'Rooms', ['Small, 4 pers. 90', 'Medium, 8 pers. 140', 'Large, 15 pers. 220', 'Songs: 40.000', 'Snack platter 75', 'Till 2 AM'], null],
};
function sheet(g, w, h, name, pics) {
  const [bg, ink, title, rows, pic] = LISTS[name], script = ['menu_warung', 'happy', 'jus', 'sewa', 'surf'].includes(name) ? HEAVY : SLAB; box(g, 0, 0, w, h, bg); g.strokeStyle = ink; g.lineWidth = 2; g.strokeRect(8, 8, w - 16, h - 16);
  write(g, title, w / 2, 36, 32, script, ink, { align: 'center', most: w - 34, weight: '800' }); g.fillStyle = ink; g.fillRect(24, 57, w - 48, 1.6);
  const p = pic && pics.get(pic), top = p ? 116 : 76; if (p) g.drawImage(p, w / 2 - 28, 60, 56, 56);
  rows.forEach((r, i) => { const y = top + 12 + i * (h - top - 26) / rows.length, m = r.match(/^(.*?) ([\d.]+(?: \/ kg)?)$/); if (m) { write(g, m[1], 18, y, 13.5, SANS, ink, { most: w - 74, weight: '600' }); write(g, m[2] + (/\d$/.test(m[2]) && !/^\d+:/.test(r) ? 'K' : ''), w - 18, y, 13.5, SANS, ink, { align: 'right', weight: '800' }); } else write(g, r, w / 2, y, 14.5, SANS, ink, { align: 'center', most: w - 34, weight: '700' }); });
  worn(g, w, h, title.length * 0.17, 0.07);
}

const PACKS = ['#d8342b', '#f2c21a', '#1d6fc4', '#1f8a4c', '#f08a1d', '#7a2a7a', '#ffffff', '#0c7f8c', '#c98a4b', '#e85f8a', '#2b2f38', '#9fd36a'];
/// A metre of shelf, full, as one sees it from the front: what stands at the back is darker, and under the shelf there are prices.
function shelf(g, w, h, kind) {
  const rnd = roll(0.113 + SHELVES.indexOf(kind) * 0.077), foot = h - 14, pick = l => l[Math.floor(rnd() * l.length)]; const a = g.createLinearGradient(0, 0, 0, h); a.addColorStop(0, '#15120f'); a.addColorStop(1, '#3a322a'); g.fillStyle = a; g.fillRect(0, 0, w, h);
  const lit = (x, y, ww, hh) => { const s = g.createLinearGradient(x, 0, x + ww, 0); s.addColorStop(0, 'rgba(0,0,0,.28)'); s.addColorStop(0.22, 'rgba(255,255,255,.22)'); s.addColorStop(0.5, 'rgba(255,255,255,0)'); s.addColorStop(1, 'rgba(0,0,0,.34)'); g.fillStyle = s; g.fillRect(x, y, ww, hh); };
  const packet = (x, ww, hh, c, soft) => { const y = foot - hh; box(g, x, y, ww, hh, c); box(g, x + ww * 0.1, y + hh * 0.34, ww * 0.8, hh * 0.24, pick(['#fff', '#fff3c9', hue(c, -0.4)])); disc(g, x + ww * 0.5, y + hh * 0.74, Math.min(ww, hh) * 0.16, pick(PACKS)); g.fillStyle = 'rgba(20,20,20,.55)'; g.fillRect(x + ww * 0.2, y + hh * 0.42, ww * 0.6, Math.max(1.5, hh * 0.05)); if (soft) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x, y, ww, 3); g.fillRect(x, foot - 4, ww, 3); } lit(x, y, ww, hh); };
  const bottle = (x, r, hh, c, cap) => { const y = foot - hh; g.fillStyle = c; g.beginPath(); g.moveTo(x - r, foot); g.lineTo(x - r, y + hh * 0.42); g.quadraticCurveTo(x - r, y + hh * 0.28, x - r * 0.38, y + hh * 0.2); g.lineTo(x - r * 0.38, y + 4); g.lineTo(x + r * 0.38, y + 4); g.lineTo(x + r * 0.38, y + hh * 0.2); g.quadraticCurveTo(x + r, y + hh * 0.28, x + r, y + hh * 0.42); g.lineTo(x + r, foot); g.fill(); box(g, x - r, y + hh * 0.52, r * 2, hh * 0.26, pick(['#fff', '#f7e7b0', '#d8342b', '#1d6fc4'])); g.fillStyle = 'rgba(20,20,20,.5)'; g.fillRect(x - r * 0.6, y + hh * 0.62, r * 1.2, 2.5); box(g, x - r * 0.44, y, r * 0.88, 6, cap); lit(x - r, y + hh * 0.3, r * 2, hh * 0.7); };
  const run = (least, most, one) => { for (let x = 4; x < w - 10;) { const ww = least + rnd() * (most - least), n = 1 + Math.floor(rnd() * 3.4), it = { c: pick(PACKS), k: rnd(), cap: pick(['#fff', '#d8342b', '#1d6fc4', '#222']) }; for (let i = 0; i < n && x + ww < w - 2; i++) { one(x, ww, it); x += ww + 2; } x += 2; } };
  ({
    snack: () => run(34, 52, (x, ww, it) => packet(x, ww, 74 + it.k * 30, it.c, true)), minuman: () => run(20, 27, (x, ww, it) => bottle(x + ww / 2, ww / 2, 82 + it.k * 24, ['#9ed3e8', '#e8912f', '#3a2115', '#5fae4a', '#d8455a', '#e9e4c8'][Math.floor(it.k * 6)], it.cap)),
    kaleng: () => run(26, 34, (x, ww, it) => { const hh = 40; for (const k of [0, 1]) { const y = foot - hh * (k + 1); box(g, x, y, ww, hh - 1, it.c); box(g, x, y, ww, 3, '#c8ccd0'); box(g, x, y + hh - 5, ww, 3, '#9aa0a6'); box(g, x + 3, y + hh * 0.36, ww - 6, hh * 0.26, '#fff'); lit(x, y, ww, hh); } }),
    sabun: () => run(18, 34, (x, ww, it) => (it.k < 0.5 ? bottle(x + ww / 2, ww / 2, 74 + it.k * 60, it.c, '#fff') : packet(x, ww, 40 + it.k * 50, it.c, false))), obat: () => run(16, 30, (x, ww, it) => { const hh = 26 + it.k * 20; for (let k = 0; (k + 1) * hh < 108; k++) { const y = foot - hh * (k + 1); box(g, x, y, ww, hh - 1, '#f6f8f8'); box(g, x, y, ww, hh * 0.32, it.c); g.fillStyle = 'rgba(30,40,50,.5)'; g.fillRect(x + 3, y + hh * 0.52, ww * 0.6, 2); g.fillRect(x + 3, y + hh * 0.7, ww * 0.4, 1.6); } }),
    buku: () => run(8, 20, (x, ww, it) => { const hh = 78 + rnd() * 30, c = pick(PACKS); box(g, x, foot - hh, ww, hh, hue(c, -0.15)); box(g, x + 1.5, foot - hh * 0.86, ww - 3, 3, '#f3e6bf'); box(g, x + ww * 0.3, foot - hh * 0.72, ww * 0.4, hh * 0.44, 'rgba(255,246,220,.75)'); lit(x, foot - hh, ww, hh); }),
    sepatu: () => { for (let i = 0; i < 6; i++) { const x = 6 + i * 84, c = pick(PACKS); for (const k of [0, 1]) { const ox = x + k * 34; g.fillStyle = k ? c : hue(c, -0.18); g.beginPath(); g.moveTo(ox, foot - 8); g.lineTo(ox + 2, foot - 34 - k * 3); g.quadraticCurveTo(ox + 12, foot - 28, ox + 18, foot - 24); g.quadraticCurveTo(ox + 40, foot - 20, ox + 44, foot - 8); g.fill(); box(g, ox - 1, foot - 8, 46, 7, '#f3f1ea'); g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(ox + 13, foot - 27); g.lineTo(ox + 19, foot - 18); g.moveTo(ox + 18, foot - 25); g.lineTo(ox + 24, foot - 16); g.stroke(); } box(g, x + 4, foot - 88, 72, 34, hue(pick(PACKS), 0.1)); box(g, x + 4, foot - 88, 72, 8, 'rgba(0,0,0,.25)'); } },
    kain: () => run(58, 74, (x, ww) => { for (let y = foot; y > 26;) { const hh = 9 + rnd() * 5, c = pick(PACKS), s = rnd() * 5; box(g, x + s, y - hh, ww - s, hh - 1, c); g.fillStyle = 'rgba(255,255,255,.35)'; for (let k = 0; k < 6; k++) if (c.length > 5 && k % 2) g.fillRect(x + s + k * ww / 6, y - hh + 2, 4, hh - 5); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + s, y - 2, ww - s, 1.5); y -= hh; } }),
    cat: () => run(40, 56, (x, ww, it) => { const hh = 46 + it.k * 14, y = foot - hh; box(g, x, y, ww, hh, '#cfd3d6'); box(g, x + 1, y + hh * 0.2, ww - 2, hh * 0.62, it.c); box(g, x + ww * 0.2, y + hh * 0.34, ww * 0.6, hh * 0.2, '#fff'); g.strokeStyle = '#6a7076'; g.lineWidth = 2; g.beginPath(); g.arc(x + ww / 2, y + 4, ww * 0.42, Math.PI, 0); g.stroke(); lit(x, y, ww, hh); if (it.k > 0.4) { box(g, x + 4, y - 34, ww - 8, 32, '#e2e5e7'); box(g, x + 4, y - 26, ww - 8, 18, hue(it.c, 0.25)); } }),
    botol: () => run(20, 28, (x, ww, it) => bottle(x + ww / 2, ww / 2 - 1, 92 + it.k * 18, ['#24452c', '#6e3a14', '#d9e4e0', '#b8791f', '#1f3a5a', '#7a1f2a'][Math.floor(it.k * 6)], ['#c9a43a', '#b8bcc0', '#1a1a1a'][Math.floor(it.k * 9) % 3])),
    toples: () => run(44, 58, (x, ww, it) => { const hh = 70 + it.k * 20, y = foot - hh; box(g, x, y + 10, ww, hh - 10, 'rgba(214,230,232,.9)'); box(g, x + 3, y + hh * 0.35, ww - 6, hh * 0.63, ['#4a2a18', '#c98a4b', '#e9d9b0', '#7a3a1c', '#5f7a3a', '#d86a3a'][Math.floor(it.k * 6)]); for (let k = 0; k < 26; k++) disc(g, x + 6 + rnd() * (ww - 12), y + hh * (0.4 + rnd() * 0.55), 2.4, 'rgba(255,255,255,.2)'); box(g, x + 2, y, ww - 4, 11, '#8a6a42'); lit(x, y + 10, ww, hh - 10); }),
    roti: () => { for (let i = 0; i < 9; i++) { const x = 32 + i * 56, r = 24, c = pick(['#c98a4b', '#b5712f', '#8c5222', '#d9a45e']); g.save(); g.translate(x, foot - 18); g.scale(1, 0.72); disc(g, 0, 0, r, c); disc(g, -5, -7, r * 0.6, hue(c, 0.2)); g.strokeStyle = '#6b3d18'; g.lineWidth = 2.5; for (const k of [-9, 0, 9]) { g.beginPath(); g.moveTo(k - 5, -14); g.lineTo(k + 4, 8); g.stroke(); } g.restore(); } box(g, 0, foot - 4, w, 4, '#a9793f'); for (let i = 0; i < 6; i++) { const x = 20 + i * 84; pill(g, x, foot - 92, 66, 38, 14, pick(['#d9a45e', '#c98a4b', '#7a3f1a'])); g.fillStyle = 'rgba(255,240,210,.4)'; g.fillRect(x + 8, foot - 88, 46, 5); } },
  })[kind]();
  const s = g.createLinearGradient(0, 0, 0, 46); s.addColorStop(0, 'rgba(0,0,0,.6)'); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(0, 0, w, 46);
  box(g, 0, foot, w, 14, '#e9e6de'); for (let x = 14; x < w - 40; x += 58 + rnd() * 16) { box(g, x, foot + 2, 32, 10, rnd() < 0.2 ? '#ffd21f' : '#ffffff'); g.fillStyle = '#c4242b'; g.fillRect(x + 4, foot + 5, 18, 3.5); }
}

function card(g, w, h, name) {
  const say = (bg, ink, a, b = '', font = HEAVY) => { box(g, 0, 0, w, h, bg); write(g, a, w / 2, b ? h * 0.38 : h / 2, b ? 48 : 54, font, ink, { align: 'center', most: w - 28, weight: '900' }); if (b) write(g, b, w / 2, h * 0.75, 24, SANS, ink, { align: 'center', most: w - 28, weight: '700', space: 0.04 }); g.strokeStyle = ink; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12); };
  const lines = (bg, title, rows, ink = '#fff', head = '#0008') => { box(g, 0, 0, w, h, bg); box(g, 0, 0, w, 28, head); write(g, title, 12, 15, 17, SANS, ink, { weight: '800', most: w - 24 }); rows.forEach((r, i) => write(g, r, 14, 46 + i * 21, 15.5, SANS, ink, { weight: '600', most: w - 28 })); };
  ({
    buka: () => say('#1f8a4c', '#fff', 'BUKA', 'OPEN · COME IN'), wifi: () => say('#fff', '#16181c', 'FREE WIFI', 'ask us for the password'), parkir: () => say('#1c4fa0', '#fff', 'PARKIR', 'Scooters 2K'), toilet: () => say('#fff', '#1c4fa0', 'TOILET', 'staff & guests'), dorong: () => say('#16181c', '#fff', 'DORONG', 'PUSH'), harga: () => say('#ffd21f', '#c4242b', 'PROMO', 'BUY 2 · PAY 1'), rokok: () => say('#fff', '#c4242b', 'NO SMOKING', 'dilarang merokok'),
    qr: () => { box(g, 0, 0, w, h, '#fff'); const rnd = roll(0.41), s = 5, n = 21, ox = 12, oy = 12; g.fillStyle = '#111'; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const eye = (a, b) => i >= a && i < a + 7 && j >= b && j < b + 7 ? (i === a || i === a + 6 || j === b || j === b + 6 || i > a + 1 && i < a + 5 && j > b + 1 && j < b + 5 ? 1 : 0) : -1, e = Math.max(eye(0, 0), eye(14, 0), eye(0, 14)); if (e === 1 || e < 0 && rnd() < 0.48) g.fillRect(ox + i * s, oy + j * s, s, s); } write(g, 'PAY', 188, 44, 38, HEAVY, '#c4242b', { align: 'center', weight: '900' }); write(g, 'BY PHONE', 188, 80, 20, SANS, '#222', { align: 'center', weight: '800' }); },
    atm: () => { const a = g.createLinearGradient(0, 0, w, h); a.addColorStop(0, '#0e4f9a'); a.addColorStop(1, '#0a2c5c'); g.fillStyle = a; g.fillRect(0, 0, w, h); write(g, 'Selamat datang', w / 2, 34, 25, SANS, '#fff', { align: 'center', weight: '800' }); write(g, 'Welcome', w / 2, 60, 18, SANS, '#cfe4ff', { align: 'center' }); pill(g, 54, 78, 148, 32, 8, '#f6b21b'); write(g, 'INSERT YOUR CARD', w / 2, 94, 14, SANS, '#10243e', { align: 'center', weight: '800' }); },
    atm_menu: () => { box(g, 0, 0, w, h, '#0a2c5c'); [['100.000', 0, 0], ['300.000', 0, 1], ['500.000', 0, 2], ['1.000.000', 1, 0], ['1.500.000', 1, 1], ['OTHER', 1, 2]].forEach(([t, i, j]) => { pill(g, 8 + i * 124, 26 + j * 33, 116, 27, 6, '#1f6fc4'); write(g, t, 66 + i * 124, 40 + j * 33, 15, SANS, '#fff', { align: 'center', weight: '800' }); }); write(g, 'How much, in rupiah?', w / 2, 13, 14, SANS, '#fff', { align: 'center' }); },
    lirik: () => { const a = g.createLinearGradient(0, 0, w, h); a.addColorStop(0, '#5a2a86'); a.addColorStop(0.5, '#d85a8a'); a.addColorStop(1, '#f2a24a'); g.fillStyle = a; g.fillRect(0, 0, w, h); disc(g, 190, 44, 22, '#ffe9a8'); box(g, 0, 74, w, 54, 'rgba(20,10,40,.55)'); write(g, 'under the same warm rain', w / 2, 90, 18, SANS, '#ffe066', { align: 'center', weight: '800', most: w - 16 }); write(g, 'we ride home slowly', w / 2, 112, 18, SANS, '#fff', { align: 'center', weight: '800', most: w - 16 }); },
    panggung: () => { box(g, 0, 0, w, h, '#07060c'); for (let i = 0; i < 32; i++) for (let j = 0; j < 16; j++) { const v = 0.5 + 0.5 * Math.sin(i * 0.5 + Math.sin(j * 0.7) * 2); disc(g, i * 8 + 4, j * 8 + 4, 2.8, `rgb(${Math.round(60 + 190 * v)},${Math.round(40 + 60 * (1 - v))},${Math.round(200 + 50 * (1 - v))})`); } },
    skor: () => { lines('#0d3324', 'BOLA DELAPAN', ['Table 1    KETUT  5 : 3  MARCO', 'Table 2    free', 'Table 3    40K / HOUR', 'Loser buys the drinks']); }, kapur: () => { box(g, 0, 0, w, h, '#23302b'); write(g, 'Today', 16, 24, 26, CHALK, '#f4f1e6', { weight: '700' }); ['fish soup, lime & turmeric  45K', 'banana fritters  20K', 'smile  free'].forEach((r, i) => write(g, r, 16, 56 + i * 26, 19, CHALK, ['#ffe9a8', '#bfe6d2', '#f7b9c4'][i], { most: w - 30 })); },
    // four games of an arcade and what is painted at the end of the street: all made up, drawn here
    game_ombak: () => { const a = g.createLinearGradient(0, 0, 0, h); a.addColorStop(0, '#0a1c4a'); a.addColorStop(1, '#0f6fae'); g.fillStyle = a; g.fillRect(0, 0, w, h); g.strokeStyle = '#7ddcff'; g.lineWidth = 5; for (let k = 0; k < 3; k++) { g.beginPath(); for (let x = -10; x <= w + 10; x += 8) g.lineTo(x, 70 + k * 20 + 9 * Math.sin(x / 22 + k * 1.3)); g.stroke(); } pill(g, 112, 48, 44, 8, 4, '#ffd23f'); disc(g, 134, 34, 7, '#ffb27a'); box(g, 130, 38, 8, 12, '#ff5f6d'); write(g, 'OMBAK! OMBAK!', w / 2, 15, 19, HEAVY, '#ffffff', { align: 'center' }); write(g, '04250', w - 10, 118, 14, SANS, '#ffe066', { align: 'right', weight: '800' }); },
    game_kunang: () => { box(g, 0, 0, w, h, '#120a30'); const rnd = roll(0.63); for (let i = 0; i < 9; i++) { const x = 20 + rnd() * 216, y = 34 + rnd() * 66; const a = g.createRadialGradient(x, y, 1, x, y, 15); a.addColorStop(0, '#fff7b0'); a.addColorStop(0.3, 'rgba(240,220,80,.8)'); a.addColorStop(1, 'rgba(240,220,80,0)'); g.fillStyle = a; g.fillRect(x - 15, y - 15, 30, 30); } g.strokeStyle = '#c9a0ff'; g.lineWidth = 5; g.strokeRect(108, 48, 40, 34); write(g, 'KEJAR KUNANG', w / 2, 15, 19, HEAVY, '#d9c2ff', { align: 'center' }); write(g, 'CATCH THE LIGHT', w / 2, 116, 13, SANS, '#ffffff', { align: 'center', weight: '800', space: 0.1 }); },
    game_ular: () => { box(g, 0, 0, w, h, '#04180f'); g.fillStyle = 'rgba(80,255,150,.10)'; for (let i = 0; i < 16; i++) for (let j = 2; j < 8; j++) if ((i + j) % 2) g.fillRect(i * 16, j * 16, 16, 16); for (const [i, j] of [[2, 6], [3, 6], [4, 6], [4, 5], [4, 4], [5, 4], [6, 4], [7, 4], [7, 5], [7, 6], [8, 6], [9, 6], [10, 6]]) pill(g, i * 16 + 1, j * 16 + 1, 14, 14, 4, '#59ff9a'); disc(g, 13 * 16 + 8, 6 * 16 + 8, 7, '#ff5f6d'); write(g, 'ULAR SAWAH', w / 2, 15, 19, HEAVY, '#9dffc4', { align: 'center' }); },
    game_layang: () => { const a = g.createLinearGradient(0, 0, 0, h); a.addColorStop(0, '#5a0f2c'); a.addColorStop(1, '#ff7a3d'); g.fillStyle = a; g.fillRect(0, 0, w, h); for (const [x, y, s, c] of [[70, 62, 22, '#ffd23f'], [150, 48, 28, '#ffffff'], [208, 78, 18, '#7ddcff']]) { g.fillStyle = c; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * 0.8, y); g.lineTo(x, y + s * 1.2); g.lineTo(x - s * 0.8, y); g.fill(); g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y + s * 1.2); g.quadraticCurveTo(x + 14, y + s * 1.7, x - 4, h); g.stroke(); } write(g, 'RAJA LAYANG', w / 2, 15, 19, HEAVY, '#fff3d0', { align: 'center' }); },
    mural: () => { const a = g.createLinearGradient(0, 0, 0, h); a.addColorStop(0, '#0b0f2e'); a.addColorStop(0.55, '#2a1f5e'); a.addColorStop(1, '#0e3a34'); g.fillStyle = a; g.fillRect(0, 0, w, h); disc(g, 204, 28, 13, '#f3ecd0'); disc(g, 199, 25, 12, '#151336'); g.fillStyle = '#071d1c'; for (const [x, y, s] of [[26, 92, 1], [226, 90, 0.9], [58, 98, 0.7]]) { g.fillRect(x - 1.5, y - 42 * s, 3, 44 * s); for (let k = 0; k < 7; k++) { const b = -Math.PI + k * Math.PI / 6; g.beginPath(); g.moveTo(x, y - 42 * s); g.quadraticCurveTo(x + Math.cos(b) * 12 * s, y - 42 * s + Math.sin(b) * 13 * s - 3, x + Math.cos(b) * 23 * s, y - 38 * s + Math.sin(b) * 7 * s + 5); g.lineTo(x + Math.cos(b) * 10 * s, y - 40 * s + Math.sin(b) * 6 * s); g.fill(); } }
      for (let k = 0; k < 5; k++) { g.fillStyle = ['#0c2e2b', '#0f3a33', '#12463b', '#165244', '#1b604d'][k]; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, 88 + k * 8 + 4 * Math.sin(x / 38 + k * 1.9)); g.lineTo(w, h); g.fill(); } const rnd = roll(0.29); for (let i = 0; i < 26; i++) { const x = rnd() * w, y = 34 + rnd() * 84, r = 4 + rnd() * 7, b = g.createRadialGradient(x, y, 0.5, x, y, r); b.addColorStop(0, '#fffbd0'); b.addColorStop(0.3, 'rgba(235,235,90,.85)'); b.addColorStop(1, 'rgba(180,230,70,0)'); g.fillStyle = b; g.fillRect(x - r, y - r, r * 2, r * 2); } },
    koin: () => say('#ffd21f', '#1c2a6b', 'KOIN 5K', 'one coin · one try'), air_gratis: () => say('#e8f6ff', '#1c4fa0', 'AIR GRATIS', 'FREE WATER · help yourself'),
    peta: () => { box(g, 0, 0, w, h, '#dfe9d4'); box(g, 0, 0, 64, h, '#9ccfe0'); g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.moveTo(70, 0); g.lineTo(98, h); g.moveTo(80, 50); g.lineTo(w, 30); g.moveTo(92, 92); g.lineTo(w, 104); g.stroke(); disc(g, 140, 42, 7, '#c4242b'); write(g, 'You are here', 154, 60, 16, SANS, '#1a1c20', { weight: '800' }); }, kasir: () => lines('#16324f', 'TOTAL', ['Water  1.5 L        8.000', 'Sunscreen         95.000', 'Noodles  x3       12.000', 'Rp 115.000']),
  })[name]();
}

/// The head of a cash machine's cabin.
function head(g, w, h, id, names) {
  const [plain, bg, more] = BANKS[id], name = names?.[id] || plain, a = g.createLinearGradient(0, 0, 0, h); a.addColorStop(0, hue(bg, 0.2)); a.addColorStop(1, hue(bg, -0.15)); g.fillStyle = a; g.fillRect(0, 0, w, h);
  box(g, 0, h * 0.88, w, h * 0.12, more); pill(g, 22, 20, 74, 74, 14, more); icon(g, 'card', 59, 57, 52, bg, 2.2);
  write(g, name, 114, h * 0.33, 42, SANS, '#ffffff', { most: w - 250, weight: '800' }); write(g, 'ATM 24 JAM  ·  24-HOUR CASH', 114, h * 0.66, 20, SANS, '#ffffff', { most: w - 250, weight: '600', space: 0.04 });
  write(g, 'ATM', w - 72, h * 0.45, 58, HEAVY, more, { most: 112, align: 'center', weight: '900' });
}

/// The canvas is painted in strips, as wide as it is and as high as one row of pictures: [y, high, the pictures in it].
export const STRIPS = (() => { const rows = new Map(); for (const [key, cell] of Object.entries(CELLS)) if (Array.isArray(cell)) (rows.get(cell[1]) || rows.set(cell[1], [cell[1], cell[3], []]).get(cell[1]))[2].push(key); return [...rows.values()]; })();
/// Paints one strip on `g`, from its own top. `pics`: dishes(); `names`: the banks that may be called by their own.
export function paint(g, [top, , keys], pics = new Map(), names = {}) {
  for (const key of keys) {
    const [x, y, w, h] = CELLS[key], name = key.slice(2); g.save(); g.beginPath(); g.rect(x, y - top, w, h); g.clip(); g.translate(x, y - top);
    ({ f: () => MAKE[FACES[name][0]](g, w, h, FACES[name], pics), r: () => round(g, w, h, name), s: () => sheet(g, w, h, name, pics), h: () => head(g, w, h, name, names), p: () => shelf(g, w, h, name), c: () => card(g, w, h, name) })[key[0]]();
    g.restore();
  }
}
/// The dishes that are on them, as pictures ready to be drawn.
export async function dishes() {
  const ids = [...new Set([...Object.values(FACES).flatMap(f => f.slice(7)), ...Object.values(LISTS).map(l => l[4])].filter(Boolean))], out = new Map();
  await Promise.all(ids.map(id => new Promise(done => { const i = new Image(), s = art(id).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" '); i.onload = () => { out.set(id, i); done(); }; i.onerror = () => done(); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s); })));
  return out;
}
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
/// What the geometry worker has to know of it: how each front is made and the colour of its board, seen from too far to read it.
export const FRONTS = Object.fromEntries(Object.entries(FACES).map(([word, [made, , , bg]]) => [word, { made, bg: bg ? rgb(bg) : null }]));
FRONTS.banks = Object.fromEntries(Object.entries(BANKS).map(([id, [, bg]]) => [id, rgb(bg)]));
