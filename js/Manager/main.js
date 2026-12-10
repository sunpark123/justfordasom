import express from "express";
import Service from "../Service/Service.js";

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ extended: true, limit: "15mb" }));

// CORS 허용 (로컬 HTML / 다른 포트 프론트엔드 연동용)
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  next();
});

// =========================================================
// 계정 API
// =========================================================
app.get("/account/register", async (req, res) => {
  const { adminId, userId, password, userName } = req.query;
  const result = await Service.Register(adminId, userId, password, userName);
  res.send(result);
});

app.post("/account/register", async (req, res) => {
  const { adminId, userId, password, userName } = { ...req.query, ...req.body };
  const result = await Service.Register(adminId, userId, password, userName);
  res.send(result);
});

app.get("/account/login", async (req, res) => {
  const { userId, password } = req.query;
  const result = await Service.Login(userId, password);
  res.send(result);
});

app.post("/account/login", async (req, res) => {
  const { userId, password } = { ...req.query, ...req.body };
  const result = await Service.Login(userId, password);
  res.send(result);
});

// =========================================================
// 화장품 & 뽑기 & 안녕 기록함 API
// =========================================================
app.post("/addItem", async (req, res) => {
  const { itemImage, itemName, itemCategori, favorite, selected } = req.body || {};
  const result = await Service.addItem(itemImage, itemName, itemCategori, favorite, selected);
  res.send(result);
});

app.get("/getItems", async (req, res) => {
  const category = req.query.category || "";
  const list = await Service.getItems(category);
  res.send(list);
});

app.patch("/toggleFavorite", async (req, res) => {
  const { itemId, favorite } = req.body || {};
  const result = await Service.toggleFavorite(itemId, favorite);
  res.send(result);
});

app.patch("/toggleSelected", async (req, res) => {
  const { itemId, selected } = req.body || {};
  const result = await Service.toggleSelected(itemId, selected);
  res.send(result);
});

app.get("/drawCosmetic", async (req, res) => {
  const category = req.query.category || "ALL";
  const result = await Service.drawCosmetic(category);
  res.send(result);
});

app.post("/moveToFarewell", async (req, res) => {
  const { itemId, byeDate } = req.body || {};
  const result = await Service.moveToFarewell(itemId, byeDate);
  res.send(result);
});

app.get("/getFarewell", async (req, res) => {
  const list = await Service.getFarewell();
  res.send(list);
});

app.post("/restoreFarewell", async (req, res) => {
  const { itemId } = req.body || {};
  const result = await Service.restoreFarewell(itemId);
  res.send(result);
});

// =========================================================
// 일기 / 운세 / 코멘트 / 비밀 모드 API
// =========================================================
app.post("/saveDiary", async (req, res) => {
  const { date, oneLine, content, favoriteItem, photo } = req.body || {};
  const result = await Service.saveDiary(date, oneLine, content, favoriteItem, photo);
  res.send(result);
});

app.get("/getDiaryByDate", async (req, res) => {
  const date = req.query.date || "";
  const entry = await Service.getDiaryByDate(date);
  res.send(entry);
});

app.get("/getDiaries", async (req, res) => {
  const { year, month } = req.query;
  const diaries = await Service.getDiaries(year, month);
  res.send(diaries);
});

app.get("/getFortune", async (req, res) => {
  const date = req.query.date || "";
  const refresh = req.query.refresh === "true" || req.query.refresh === true;
  const result = await Service.getFortune(date, refresh);
  res.send(result);
});

app.get("/getFortunes", async (req, res) => {
  const list = await Service.getFortunes();
  res.send(list);
});

app.post("/addFortune", async (req, res) => {
  const { message, order } = { ...req.query, ...(req.body || {}) };
  const result = await Service.addFortune(message, order);
  res.send(result);
});

app.get("/getMiyuComments", async (req, res) => {
  const list = await Service.getMiyuComments();
  res.send(list);
});

app.post("/addMiyuComment", async (req, res) => {
  const { comment, order } = { ...req.query, ...(req.body || {}) };
  const result = await Service.addMiyuComment(comment, order);
  res.send(result);
});

app.get("/getPrivacy", async (req, res) => {
  const result = await Service.getPrivacy();
  res.send(result);
});

app.patch("/togglePrivacy", async (req, res) => {
  const { privacyMode } = req.body || {};
  const result = await Service.togglePrivacy(privacyMode);
  res.send(result);
});

app.listen(PORT, () => {
  console.log(`서버 실행 중: ${PORT}`);
});