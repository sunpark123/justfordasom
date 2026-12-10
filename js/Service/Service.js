import firebaseManager from "../Manager/firebaseManager.js";

const db = firebaseManager();

const Base64 = Object.freeze({
  encode(data) {
    return Buffer.from(String(data ?? ""), "utf-8").toString("base64");
  },
  decode(data) {
    return Buffer.from(String(data ?? ""), "base64").toString("utf-8");
  }
});

const FORTUNE_COLLECTION = "fortunes";
const COMMENT_COLLECTION = "miyu_comments";

function getTodayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// =========================================================
// 계정 (Register / Login)
// =========================================================
async function Register(adminId, userId, password, userName) {
  if (adminId !== "tjrgus_sunsunipark") {
    return { ok: false, message: "unauthorized" };
  }

  try {
    const existing = await db.collection("users").where("userId", "==", userId).get();
    if (!existing.empty) {
      return { ok: false, message: "duplicate_user" };
    }

    const docRef = await db.collection("users").add({
      userId,
      password,
      userName,
      createdAt: new Date().toISOString()
    });

    return { ok: true, id: docRef.id, userId, userName };
  } catch (error) {
    console.error(error);
    return { ok: false, message: error.message };
  }
}

async function Login(userId, password) {
  try {
    const userInfo = await db
      .collection("users")
      .where("userId", "==", userId)
      .where("password", "==", password)
      .get();

    const isLogin = !userInfo.empty;
    let userName = "";
    if (isLogin) {
      userName = userInfo.docs[0].data().userName || "";
    }

    return { ok: isLogin, isLogin, userId, userName };
  } catch (error) {
    console.error(error);
    return { ok: false, isLogin: false, message: error.message };
  }
}

// =========================================================
// 미유 운세 & 미유 코멘트 DB 관리
// =========================================================
async function getFortunes() {
  try {
    const snap = await db.collection(FORTUNE_COLLECTION).get();
    const list = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    list.sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
    return list;
  } catch (error) {
    console.error(error);
    return [];
  }
}

async function addFortune(message, order) {
  try {
    const trimmed = String(message || "").trim();
    if (!trimmed) {
      return { ok: false, message: "empty_message" };
    }

    const docRef = await db.collection(FORTUNE_COLLECTION).add({
      message: trimmed,
      order: order !== undefined ? Number(order) : Date.now(),
      createdAt: new Date().toISOString()
    });

    return { ok: true, id: docRef.id, message: trimmed };
  } catch (error) {
    console.error(error);
    return { ok: false, message: error.message };
  }
}

async function getFortune(date, refresh = false) {
  try {
    const targetDate = date || getTodayStr();
    const metaRef = db.collection("meta").doc("fortune");
    const metaSnap = await metaRef.get();

    if (!refresh && metaSnap.exists && metaSnap.data().date === targetDate && metaSnap.data().message) {
      return {
        date: targetDate,
        message: metaSnap.data().message,
        fortuneId: metaSnap.data().fortuneId || null
      };
    }

    const fortuneDocs = await getFortunes();
    const poolMessages = fortuneDocs.map((d) => d.message).filter(Boolean);
    if (!poolMessages.length) {
      return { date: targetDate, fortuneId: null, message: "" };
    }

    const prevMsg = metaSnap.exists ? metaSnap.data().message : "";
    const candidates = poolMessages.filter((m) => m !== prevMsg);
    const finalPool = candidates.length ? candidates : poolMessages;

    const picked = finalPool[Math.floor(Math.random() * finalPool.length)];
    const matchedDoc = fortuneDocs.find((d) => d.message === picked);

    await metaRef.set(
      {
        date: targetDate,
        fortuneId: matchedDoc ? matchedDoc.id : null,
        message: picked,
        updatedAt: new Date().toISOString()
      },
      { merge: true }
    );

    return {
      date: targetDate,
      fortuneId: matchedDoc ? matchedDoc.id : null,
      message: picked
    };
  } catch (error) {
    console.error(error);
    return { date: date || getTodayStr(), message: "" };
  }
}

async function getMiyuComments() {
  try {
    const snap = await db.collection(COMMENT_COLLECTION).get();
    const list = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    list.sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
    return list;
  } catch (error) {
    console.error(error);
    return [];
  }
}

async function addMiyuComment(comment, order) {
  try {
    const trimmed = String(comment || "").trim();
    if (!trimmed) {
      return { ok: false, message: "empty_comment" };
    }

    const docRef = await db.collection(COMMENT_COLLECTION).add({
      comment: trimmed,
      order: order !== undefined ? Number(order) : Date.now(),
      createdAt: new Date().toISOString()
    });

    return { ok: true, id: docRef.id, comment: trimmed };
  } catch (error) {
    console.error(error);
    return { ok: false, message: error.message };
  }
}

// =========================================================
// 화장품 관리 & 뽑기 & 안녕 기록함
// =========================================================
async function addItem(itemImage, itemName, itemCategori, favorite = false, selected = true) {
  try {
    const docRef = await db.collection("items").add({
      itemImage: itemImage || "",
      itemName: itemName || "",
      itemCategori: itemCategori || "기타",
      favorite: Boolean(favorite),
      selected: selected !== undefined ? Boolean(selected) : true,
      createdAt: new Date().toISOString()
    });

    return {
      ok: true,
      id: docRef.id,
      itemImage: itemImage || "",
      itemName,
      itemCategori,
      favorite: Boolean(favorite),
      selected: selected !== undefined ? Boolean(selected) : true
    };
  } catch (error) {
    console.error(error);
    return { ok: false, message: error.message };
  }
}

async function getItems(category = "") {
  try {
    const snap = await db.collection("items").get();
    let list = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

    if (category && category !== "ALL") {
      list = list.filter((it) => it.itemCategori === category);
    }

    list.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    return list;
  } catch (error) {
    console.error(error);
    return [];
  }
}

async function toggleFavorite(itemId, favorite) {
  try {
    await db.collection("items").doc(String(itemId)).update({
      favorite: Boolean(favorite)
    });
    return { ok: true, id: itemId, favorite: Boolean(favorite) };
  } catch (error) {
    console.error(error);
    return { ok: false, message: error.message };
  }
}

async function toggleSelected(itemId, selected) {
  try {
    await db.collection("items").doc(String(itemId)).update({
      selected: Boolean(selected)
    });
    return { ok: true, id: itemId, selected: Boolean(selected) };
  } catch (error) {
    console.error(error);
    return { ok: false, message: error.message };
  }
}

async function drawCosmetic(category = "ALL") {
  try {
    const allItems = await getItems("ALL");
    const pool = allItems.filter((it) => it.selected !== false);
    const candidates =
      !category || category === "ALL"
        ? pool
        : pool.filter((it) => it.itemCategori === category);

    if (!candidates.length) {
      return { item: null, comment: "" };
    }

    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    const commentDocs = await getMiyuComments();
    const commentPool = commentDocs.map((d) => d.comment).filter(Boolean);
    const comment = commentPool.length
      ? commentPool[Math.floor(Math.random() * commentPool.length)]
      : "";

    return { item: picked, comment };
  } catch (error) {
    console.error(error);
    return { item: null, comment: "" };
  }
}

async function moveToFarewell(itemId, byeDate) {
  try {
    const docRef = db.collection("items").doc(String(itemId));
    const snap = await docRef.get();
    if (!snap.exists) {
      return { ok: false, message: "not_found" };
    }

    const data = snap.data();
    await db.collection("farewell").doc(String(itemId)).set({
      ...data,
      byeDate: byeDate || getTodayStr(),
      movedAt: new Date().toISOString()
    });
    await docRef.delete();

    return { ok: true, id: itemId };
  } catch (error) {
    console.error(error);
    return { ok: false, message: error.message };
  }
}

async function getFarewell() {
  try {
    const snap = await db.collection("farewell").get();
    const list = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    list.sort((a, b) => String(b.movedAt || "").localeCompare(String(a.movedAt || "")));
    return list;
  } catch (error) {
    console.error(error);
    return [];
  }
}

async function restoreFarewell(itemId) {
  try {
    const fwRef = db.collection("farewell").doc(String(itemId));
    const snap = await fwRef.get();
    if (!snap.exists) {
      return { ok: false, message: "not_found" };
    }

    const data = snap.data();
    const { byeDate, movedAt, ...rest } = data;
    await db.collection("items").doc(String(itemId)).set({
      ...rest,
      selected: true,
      restoredAt: new Date().toISOString()
    });
    await fwRef.delete();

    return { ok: true, id: itemId };
  } catch (error) {
    console.error(error);
    return { ok: false, message: error.message };
  }
}

// =========================================================
// 일기 / 비밀 블러 모드
// =========================================================
async function saveDiary(date, oneLine, content, favoriteItem, photo) {
  try {
    const targetDate = date || getTodayStr();
    const payload = {
      date: targetDate,
      oneLine: oneLine || "",
      content: content || "",
      favoriteItem: favoriteItem || "",
      photo: photo || "",
      updatedAt: new Date().toISOString()
    };

    await db.collection("diaries").doc(targetDate).set(payload, { merge: true });
    return { ok: true, entry: payload };
  } catch (error) {
    console.error(error);
    return { ok: false, message: error.message };
  }
}

async function getDiaryByDate(date) {
  try {
    if (!date) return null;
    const snap = await db.collection("diaries").doc(String(date)).get();
    if (!snap.exists) return null;
    return { id: snap.id, ...snap.data() };
  } catch (error) {
    console.error(error);
    return null;
  }
}

async function getDiaries(year, month) {
  try {
    const snap = await db.collection("diaries").get();
    const prefix =
      year && month
        ? `${year}-${String(month).padStart(2, "0")}-`
        : "";

    const diariesMap = {};
    snap.docs.forEach((doc) => {
      const data = doc.data();
      const key = data.date || doc.id;
      if (!prefix || String(key).startsWith(prefix)) {
        diariesMap[key] = { id: doc.id, ...data };
      }
    });

    return diariesMap;
  } catch (error) {
    console.error(error);
    return {};
  }
}

async function getPrivacy() {
  try {
    const snap = await db.collection("meta").doc("settings").get();
    if (!snap.exists) return { privacyMode: false };
    return { privacyMode: Boolean(snap.data().privacyMode) };
  } catch (error) {
    console.error(error);
    return { privacyMode: false };
  }
}

async function togglePrivacy(privacyMode) {
  try {
    const nextMode = Boolean(privacyMode);
    await db.collection("meta").doc("settings").set({ privacyMode: nextMode }, { merge: true });
    return { ok: true, privacyMode: nextMode };
  } catch (error) {
    console.error(error);
    return { ok: false, message: error.message };
  }
}

export default {
  Base64,
  Login,
  Register,
  getFortunes,
  addFortune,
  getFortune,
  getMiyuComments,
  addMiyuComment,
  addItem,
  getItems,
  toggleFavorite,
  toggleSelected,
  drawCosmetic,
  moveToFarewell,
  getFarewell,
  restoreFarewell,
  saveDiary,
  getDiaryByDate,
  getDiaries,
  getPrivacy,
  togglePrivacy
};