export async function validateAmapSession({ config, browserSessions }) {
  const session = resolveAmapSession(config, browserSessions);
  if (!session.cookieHeader || !session.token) {
    return { ok: false, reason: 'missing_cookie_or_token' };
  }

  const response = await fetch(
    `https://www.amap.com/service/poiInfo?query_type=TQUERY&keywords=${encodeURIComponent('天安门 北京')}`,
    {
      headers: {
        Cookie: session.cookieHeader,
        Referer: 'https://www.amap.com/',
        'x-csrf-token': session.token,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36',
      },
    }
  );

  const text = await response.text();
  const payload = safeJsonParse(text);
  if (!payload?.data?.poi_list?.length) {
    return {
      ok: false,
      reason: 'session_invalid',
      status: response.status,
      bodyPreview: text.slice(0, 300),
    };
  }

  return { ok: true, session };
}

export default async function addDataToAmap(items, { config, browserSessions }) {
  const { cookieHeader, token } = resolveAmapSession(config, browserSessions);
  const success = [];
  const failed = [];

  for (const item of items) {
    const form = new URLSearchParams();
    const id = `${item.gcj02Lng}_${item.gcj02Lat}`;
    form.set('data[0][id]', id);
    form.set('data[0][type]', '101');
    form.set('data[0][data][item_id]', `${Date.now()}${Math.floor(Math.random() * 10000)}`);
    form.set('data[0][data][name]', item.name);
    form.set('data[0][data][address]', item.address || item.city || item.name);
    form.set('data[0][data][point_x]', String(item.gcj02Lng));
    form.set('data[0][data][point_y]', String(item.gcj02Lat));
    form.set('data[0][data][location]', `${item.gcj02Lng},${item.gcj02Lat}`);

    const response = await fetch('https://www.amap.com/service/fav/addFav?', {
      method: 'POST',
      headers: {
        Cookie: cookieHeader,
        Referer: 'https://www.amap.com/',
        'x-csrf-token': token,
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36',
      },
      body: form.toString(),
    });

    const text = await response.text();
    const payload = safeJsonParse(text);
    if (payload?.status === 1) {
      success.push(item);
    } else {
      failed.push({ item, status: response.status, bodyPreview: text.slice(0, 300) });
    }
  }

  return { success, failed };
}

function resolveAmapSession(config, browserSessions) {
  // 优先使用 config.js 中的 Cookie
  const configCookie = config.amap || '';
  const configToken = config.amapToken || '';
  const browserCookie = browserSessions.amap?.cookieHeader || '';
  const browserToken = browserSessions.amap?.csrfToken || '';
  return {
    cookieHeader: configCookie || browserCookie,
    token: configToken || browserToken,
  };
}

function safeJsonParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
