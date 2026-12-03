import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDir = path.join(__dirname, "data");
const dataFile = path.join(dataDir, "db.json");
const publicDir = path.join(__dirname, "public");

const seed = {
  listings: [
    {
      id: "laptop-001",
      title: "Cherry Red MacBook Air M1",
      description: "Great for Canvas, coding, and pretending to take notes in class. Includes case and charger.",
      category: "Tech",
      emoji: "💻",
      seller: "Maya R.",
      sellerId: "maya",
      location: "Storm Hall",
      startingBid: 275,
      currentBid: 340,
      buyNow: 475,
      bids: 7,
      status: "active",
      createdAt: "2026-12-02T16:00:00.000Z"
    },
    {
      id: "bike-002",
      title: "Very Fast Campus Cruiser",
      description: "Blue bike with basket, bell, and one extremely confident horn. Lock included.",
      category: "Transportation",
      emoji: "🚲",
      seller: "Jordan K.",
      sellerId: "jordan",
      location: "P12 Parking Lot",
      startingBid: 35,
      currentBid: 55,
      buyNow: 90,
      bids: 4,
      status: "active",
      createdAt: "2026-12-01T18:30:00.000Z"
    },
    {
      id: "tutor-003",
      title: "STAT 250 Survival Sessions",
      description: "One-hour tutoring sessions with practice problems and zero judgment. Group rates available.",
      category: "Services",
      emoji: "📚",
      seller: "Priya S.",
      sellerId: "priya",
      location: "Love Library",
      startingBid: 15,
      currentBid: 22,
      buyNow: 30,
      bids: 5,
      status: "active",
      createdAt: "2026-11-30T12:00:00.000Z"
    },
    {
      id: "fridge-004",
      title: "Mini Fridge of Destiny",
      description: "Tiny refrigerator. Huge personality. Moving out sale. Must be picked up before finals.",
      category: "Dorm & Home",
      emoji: "🧊",
      seller: "Leo T.",
      sellerId: "leo",
      location: "Chapultepec",
      startingBid: 20,
      currentBid: 20,
      buyNow: 60,
      bids: 0,
      status: "active",
      createdAt: "2026-11-29T09:15:00.000Z"
    },
    {
      id: "tickets-005",
      title: "Two Concert Tickets!!!",
      description: "Two legit tickets for Friday night. Digital transfer. I need these gone yesterday.",
      category: "Fun Stuff",
      emoji: "🎟️",
      seller: "Nico P.",
      sellerId: "nico",
      location: "Online transfer",
      startingBid: 45,
      currentBid: 68,
      buyNow: 110,
      bids: 9,
      status: "active",
      createdAt: "2026-11-28T21:45:00.000Z"
    },
    {
      id: "hoodie-006",
      title: "Vintage Aztec Hoodie",
      description: "Comfy, oversized, and ready for a late-night library shift. Size L.",
      category: "Clothing",
      emoji: "🧥",
      seller: "Sam W.",
      sellerId: "sam",
      location: "Student Union",
      startingBid: 12,
      currentBid: 18,
      buyNow: 35,
      bids: 3,
      status: "active",
      createdAt: "2026-11-27T13:20:00.000Z"
    }
  ],
  messages: [
    { id: "m-1", listingId: "laptop-001", from: "maya", fromName: "Maya R.", to: "owen", text: "Would you be able to meet near Storm Hall?", createdAt: "2026-12-02T18:00:00.000Z" },
    { id: "m-2", listingId: "laptop-001", from: "owen", fromName: "Owen M.", to: "maya", text: "Yes! I can do Thursday after 2pm. Is the price flexible?", createdAt: "2026-12-02T18:05:00.000Z" },
    { id: "m-3", listingId: "bike-002", from: "jordan", fromName: "Jordan K.", to: "owen", text: "I can throw in the helmet for $10 more.", createdAt: "2026-12-01T19:15:00.000Z" }
  ]
};

function ensureData() {
  fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(dataFile)) fs.writeFileSync(dataFile, JSON.stringify(seed, null, 2));
}

function readDb() {
  ensureData();
  return JSON.parse(fs.readFileSync(dataFile, "utf8"));
}

function writeDb(db) {
  fs.writeFileSync(dataFile, JSON.stringify(db, null, 2));
}

function money(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) / 100 : NaN;
}

const app = express();
app.use(express.json());
app.use(express.static(publicDir));

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "aztec-swap-bazaar" }));

app.get("/api/listings", (req, res) => {
  const db = readDb();
  const search = String(req.query.search || "").trim().toLowerCase();
  const category = String(req.query.category || "all");
  const sort = String(req.query.sort || "newest");
  let listings = db.listings.filter((listing) => listing.status === "active");
  if (search) listings = listings.filter((listing) => `${listing.title} ${listing.description} ${listing.category}`.toLowerCase().includes(search));
  if (category !== "all") listings = listings.filter((listing) => listing.category === category);
  if (sort === "low") listings.sort((a, b) => a.currentBid - b.currentBid);
  if (sort === "high") listings.sort((a, b) => b.currentBid - a.currentBid);
  if (sort === "popular") listings.sort((a, b) => b.bids - a.bids);
  if (sort === "newest") listings.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json({ listings, total: listings.length });
});

app.post("/api/listings", (req, res) => {
  const { title, description, category, emoji, location, startingBid, buyNow } = req.body || {};
  const start = money(startingBid);
  const buy = money(buyNow);
  if (!title || !description || !category || !location || !Number.isFinite(start) || !Number.isFinite(buy) || start < 0 || buy <= start) {
    return res.status(400).json({ error: "Add all fields. Buy now must be greater than the starting bid." });
  }
  const db = readDb();
  const listing = {
    id: `listing-${crypto.randomUUID()}`,
    title: String(title).trim().slice(0, 80),
    description: String(description).trim().slice(0, 300),
    category: String(category),
    emoji: String(emoji || "📦").slice(0, 4),
    seller: "Owen M.",
    sellerId: "owen",
    location: String(location).trim().slice(0, 80),
    startingBid: start,
    currentBid: start,
    buyNow: buy,
    bids: 0,
    status: "active",
    createdAt: new Date().toISOString()
  };
  db.listings.unshift(listing);
  writeDb(db);
  res.status(201).json({ listing });
});

app.post("/api/listings/:id/bids", (req, res) => {
  const bid = money(req.body?.amount);
  const db = readDb();
  const listing = db.listings.find((item) => item.id === req.params.id);
  if (!listing) return res.status(404).json({ error: "Listing not found." });
  if (!Number.isFinite(bid) || bid <= listing.currentBid || bid >= listing.buyNow) {
    return res.status(400).json({ error: `Your bid must be more than $${listing.currentBid.toFixed(2)} and less than the buy now price.` });
  }
  listing.currentBid = bid;
  listing.bids += 1;
  writeDb(db);
  res.json({ listing, message: `Bid locked in at $${bid.toFixed(2)}!` });
});

app.post("/api/listings/:id/buy", (req, res) => {
  const db = readDb();
  const listing = db.listings.find((item) => item.id === req.params.id);
  if (!listing) return res.status(404).json({ error: "Listing not found." });
  if (listing.status !== "active") return res.status(409).json({ error: "This listing is no longer available." });
  listing.status = "sold";
  listing.buyer = "owen";
  listing.soldAt = new Date().toISOString();
  writeDb(db);
  res.json({ listing, message: `You bought ${listing.title}! Message the seller to arrange the handoff.` });
});

app.get("/api/messages", (req, res) => {
  const db = readDb();
  const withUser = String(req.query.with || "");
  const listingId = String(req.query.listingId || "");
  const messages = db.messages.filter((message) => {
    const samePeople = (message.from === "owen" && message.to === withUser) || (message.from === withUser && message.to === "owen");
    return samePeople && (!listingId || message.listingId === listingId);
  });
  res.json({ messages });
});

app.post("/api/messages", (req, res) => {
  const { to, toName, listingId, text } = req.body || {};
  if (!to || !listingId || !String(text || "").trim()) return res.status(400).json({ error: "Message text is required." });
  const db = readDb();
  const message = { id: `message-${crypto.randomUUID()}`, listingId, from: "owen", fromName: "Owen M.", to, toName: toName || "Student", text: String(text).trim().slice(0, 500), createdAt: new Date().toISOString() };
  db.messages.push(message);
  writeDb(db);
  res.status(201).json({ message });
});

app.get("*", (_req, res) => res.sendFile(path.join(publicDir, "index.html")));

const port = Number(process.env.PORT || 3000);
ensureData();
app.listen(port, () => console.log(`Aztec Swap Bazaar running at http://localhost:${port}`));
