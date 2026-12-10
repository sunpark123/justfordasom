(function () {
  // =========================================================
  // 1. API 서버 호스트 / 포트 / 프로토콜 변수 관리
  // =========================================================
  let apiProtocol = 'https'; // 'http' 또는 'https'
  let apiHost = 'justfordasom.vercel.app'; // 배포 시 서버 도메인이나 IP로 변경
  let apiPort = null; // Node 서버 포트 (없으면 '' 또는 null)

  function getApiBaseUrl() {
    const portPart = apiPort ? `:${apiPort}` : '';
    return `${apiProtocol}://${apiHost}${portPart}`;
  }

  function setApiServer({ protocol, host, port } = {}) {
    if (protocol) apiProtocol = String(protocol);
    if (host) apiHost = String(host);
    if (port !== undefined) apiPort = port;
  }

  function buildApiUrl(path, query = {}) {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const url = new URL(`${getApiBaseUrl()}${normalizedPath}`);
    Object.entries(query).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        url.searchParams.set(key, String(val));
      }
    });
    return url.toString();
  }

  function normalizedPathSafe(path) {
    return path.startsWith('/') ? path : `/${path}`;
  }

  async function apiRequest(path, options = {}) {
    const { method = 'GET', body = null, query = null } = options;
    const url = buildApiUrl(path, query || {});
    const fetchOptions = {
      method,
      headers: {}
    };

    if (body !== null && method !== 'GET') {
      fetchOptions.headers['Content-Type'] = 'application/json';
      fetchOptions.body = JSON.stringify(body);
    }

    const res = await fetch(url, fetchOptions);
    if (!res.ok) {
      const errMsg = await res.text().catch(() => '');
      throw new Error(`API 오류 [${method} ${normalizedPathSafe(path)}] (${res.status}): ${errMsg}`);
    }

    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      return res.json();
    }
    return null;
  }

  // =========================================================
  // 2. 클라이언트 메모리 캐시 & 헬퍼
  // =========================================================
  const stateCache = {
    items: [],
    diaries: {},
    farewell: [],
    fortune: '',
    privacyMode: false
  };

  function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function fileToDataUrl(file) {
    return new Promise((resolve) => {
      if (!file) return resolve('');
      if (typeof file === 'string') return resolve(file);
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result || '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
  }

  // =========================================================
  // 3. 화장품 관리 & 뽑기 함수 (Node API 연동)
  // =========================================================
  function loadItems() {
    return stateCache.items;
  }

  async function fetchAllItems(category = '') {
    const query = category && category !== 'ALL' ? { category } : {};
    const data = await apiRequest('/getItems', { method: 'GET', query });
    const list = Array.isArray(data) ? data : (data?.items || []);
    if (!category || category === 'ALL') {
      stateCache.items = list;
    }
    return list;
  }

  async function addItem(item) {
    const itemImage = await fileToDataUrl(item.itemImage || item.image || '');
    const itemName = (item.itemName || item.name || '').trim();
    const itemCategori = (item.itemCategori || item.category || '기타').trim();
    if (!itemName) return null;

    const created = await apiRequest('/addItem', {
      method: 'POST',
      body: {
        itemImage,
        itemName,
        itemCategori,
        favorite: Boolean(item.favorite),
        selected: item.selected !== undefined ? Boolean(item.selected) : true
      }
    });

    await fetchAllItems();
    return created;
  }

  async function toggleFavorite(id) {
    const target = stateCache.items.find((it) => String(it.id) === String(id));
    const nextFavorite = target ? !target.favorite : true;

    await apiRequest('/toggleFavorite', {
      method: 'PATCH',
      body: { itemId: id, favorite: nextFavorite }
    });

    return fetchAllItems();
  }

  async function toggleSelected(id) {
    const target = stateCache.items.find((it) => String(it.id) === String(id));
    const nextSelected = target ? !(target.selected !== false) : false;

    await apiRequest('/toggleSelected', {
      method: 'PATCH',
      body: { itemId: id, selected: nextSelected }
    });

    return fetchAllItems();
  }

  async function drawCosmetic(category = 'ALL') {
    const data = await apiRequest('/drawCosmetic', {
      method: 'GET',
      query: { category: category || 'ALL' }
    });

    if (!data || !data.item) return null;
    return {
      item: data.item,
      comment: data.comment || ''
    };
  }

  async function moveToFarewell(id) {
    await apiRequest('/moveToFarewell', {
      method: 'POST',
      body: { itemId: id, byeDate: getTodayKey() }
    });
    await Promise.all([fetchAllItems(), fetchFarewellItems()]);
  }

  function loadFarewell() {
    return stateCache.farewell;
  }

  async function fetchFarewellItems() {
    const data = await apiRequest('/getFarewell', { method: 'GET' });
    const list = Array.isArray(data) ? data : (data?.items || []);
    stateCache.farewell = list;
    return list;
  }

  async function restoreFarewell(id) {
    await apiRequest('/restoreFarewell', {
      method: 'POST',
      body: { itemId: id }
    });
    await Promise.all([fetchAllItems(), fetchFarewellItems()]);
  }

  // =========================================================
  // 4. 일기 & 운세 & 프라이버시 함수 (Node API 연동)
  // =========================================================
  function loadDiaries() {
    return stateCache.diaries;
  }

  async function fetchDiariesByMonth(year, month) {
    const data = await apiRequest('/getDiaries', {
      method: 'GET',
      query: { year, month }
    });

    const map = {};
    if (Array.isArray(data)) {
      data.forEach((entry) => {
        if (entry && entry.date) map[entry.date] = entry;
      });
    } else if (data && typeof data === 'object') {
      Object.assign(map, data.diaries || data);
    }

    stateCache.diaries = { ...stateCache.diaries, ...map };
    return map;
  }

  async function getDiaryByDate(dateStr) {
    const data = await apiRequest('/getDiaryByDate', {
      method: 'GET',
      query: { date: dateStr }
    });
    const entry = data && data.entry !== undefined ? data.entry : data;
    if (entry && dateStr) {
      stateCache.diaries[dateStr] = entry;
    }
    return entry || null;
  }

  async function saveTodayDiary(entry) {
    const date = getTodayKey();
    const photo = entry.photoFile
      ? await fileToDataUrl(entry.photoFile)
      : (entry.photo !== undefined ? entry.photo : (stateCache.diaries[date]?.photo || ''));

    const saved = await apiRequest('/saveDiary', {
      method: 'POST',
      body: {
        date,
        oneLine: (entry.oneLine || '').trim(),
        content: (entry.content || '').trim(),
        favoriteItem: entry.favoriteItem || '',
        photo
      }
    });

    const normalized = saved && saved.entry ? saved.entry : {
      date,
      oneLine: (entry.oneLine || '').trim(),
      content: (entry.content || '').trim(),
      favoriteItem: entry.favoriteItem || '',
      photo
    };
    stateCache.diaries[date] = normalized;
    return normalized;
  }

  function getFortune() {
    return stateCache.fortune;
  }

  async function fetchFortune(refresh = false) {
    const data = await apiRequest('/getFortune', {
      method: 'GET',
      query: { date: getTodayKey(), refresh: refresh ? 'true' : 'false' }
    });
    stateCache.fortune = data && data.message ? data.message : '';
    return stateCache.fortune;
  }

  async function refreshFortune() {
    return fetchFortune(true);
  }

  function isPrivacyMode() {
    return stateCache.privacyMode;
  }

  async function fetchPrivacyMode() {
    const data = await apiRequest('/getPrivacy', { method: 'GET' });
    if (data && typeof data.privacyMode === 'boolean') {
      stateCache.privacyMode = data.privacyMode;
    }
    return stateCache.privacyMode;
  }

  async function togglePrivacyMode() {
    const nextMode = !stateCache.privacyMode;
    const data = await apiRequest('/togglePrivacy', {
      method: 'PATCH',
      body: { privacyMode: nextMode }
    });
    stateCache.privacyMode = data && typeof data.privacyMode === 'boolean' ? data.privacyMode : nextMode;
    return stateCache.privacyMode;
  }
  // async function Login(userId, password) {
  //   const data = await apiRequest('/account/login', {
  //     method: 'GET',
  //     query: {userId : userId, password: password }
  //   });
  //   const ok = data && data.ok !== undefined ? data.ok : data;
  //   if (ok) {
  //     return true;
  //   }
  //   return entry || null; 
  // }
  window.MiyuApp = {
    get API_PROTOCOL() { return apiProtocol; },
    get API_HOST() { return apiHost; },
    get API_PORT() { return apiPort; },
    getApiBaseUrl,
    setApiServer,
    getTodayKey,
    loadItems,
    fetchAllItems,
    addItem,
    toggleFavorite,
    toggleSelected,
    drawCosmetic,
    moveToFarewell,
    loadFarewell,
    fetchFarewellItems,
    restoreFarewell,
    loadDiaries,
    fetchDiariesByMonth,
    getDiaryByDate,
    saveTodayDiary,
    getFortune,
    fetchFortune,
    refreshFortune,
    isPrivacyMode,
    fetchPrivacyMode,
    togglePrivacyMode,
  };
})();