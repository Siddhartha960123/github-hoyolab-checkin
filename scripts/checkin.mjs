import crypto from 'node:crypto';
import fs from 'node:fs/promises';

const HOYOLAB_COOKIE = (process.env.HOYOLAB_COOKIE || '').trim();
const SKPORT_ACCOUNT_TOKEN = (process.env.SKPORT_ACCOUNT_TOKEN || '').trim();
const REQUEST_ID = process.env.REQUEST_ID || '';
const TARGET = (process.env.TARGET || 'all').toLowerCase();
const STATUS_PATH = new URL('../site/status.json', import.meta.url);

const GAMES = {
  genshin: {
    name: 'Genshin Impact',
    url: 'https://sg-hk4e-api.hoyolab.com/event/sol/sign?act_id=e202102251931481',
    signGame: 'genshin'
  },
  hsr: {
    name: 'Honkai: Star Rail',
    url: 'https://sg-public-api.hoyolab.com/event/luna/os/sign?act_id=e202303301540311',
    signGame: 'hsr'
  },
  zzz: {
    name: 'Zenless Zone Zero',
    url: 'https://sg-act-nap-api.hoyolab.com/event/luna/zzz/os/sign?act_id=e202406031448091',
    signGame: 'zzz'
  },
  petit: {
    name: 'Petit Planet',
    url: 'https://sg-act-public-api.hoyolab.com/event/luna/hyg/os/sign?act_id=e202611201450041',
    signGame: 'hyg'
  }
};

function result(state, message, detail = '') {
  return { state, message, detail, updatedAt: new Date().toISOString() };
}

async function readPreviousStatus() {
  try { return JSON.parse(await fs.readFile(STATUS_PATH, 'utf8')); }
  catch { return { results: {} }; }
}

async function parseJsonResponse(response, service) {
  let body;
  try { body = await response.json(); }
  catch { throw new Error(`${service} returned a non-JSON response (HTTP ${response.status}).`); }
  if (!response.ok && body?.retcode === undefined && body?.code === undefined && body?.status === undefined) {
    throw new Error(`${service} request failed (HTTP ${response.status}).`);
  }
  return body;
}

async function hoyolabCheckin(gameId) {
  if (!HOYOLAB_COOKIE) throw new Error('HOYOLAB_COOKIE secret is missing in repository settings.');
  const game = GAMES[gameId];
  const url = new URL(game.url);
  const actId = url.searchParams.get('act_id');
  const lang = 'en-us';
  url.searchParams.set('lang', lang);
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'accept': 'application/json, text/plain, */*',
      'accept-language': 'en-US,en;q=0.8',
      'content-type': 'application/json;charset=UTF-8',
      'origin': 'https://act.hoyolab.com',
      'referer': 'https://act.hoyolab.com/',
      'cookie': HOYOLAB_COOKIE,
      'x-rpc-signgame': game.signGame,
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
    },
    body: JSON.stringify({ lang, act_id: actId }),
    signal: AbortSignal.timeout(25000)
  });
  const json = await parseJsonResponse(response, game.name);
  const code = Number(json.retcode);
  if (code === 0) {
    const reward = json?.data?.award || json?.data?.reward;
    const detail = reward?.name ? `${reward.name}${reward.count ? ` ×${reward.count}` : ''}` : (json.message || 'Reward claim accepted.');
    return result('claimed', 'Successfully claimed today', detail);
  }
  if (code === -5003 || /already.*(sign|check)|already signed/i.test(json.message || '')) {
    return result('already', 'Already claimed today', json.message || 'The daily reward was already claimed.');
  }
  if (code === -100 || code === -1001) {
    throw new Error('HoYoLAB session is invalid or expired. Update the HOYOLAB_COOKIE repository secret.');
  }
  if (code === -10002) throw new Error(`This HoYoverse account may not have ${game.name} bound.`);
  throw new Error(`${game.name} API error ${code}: ${json.message || 'Unknown response'}`);
}

const SKPORT = {
  basicInfo: 'https://as.gryphline.com/user/info/v1/basic',
  grant: 'https://as.gryphline.com/user/oauth2/v2/grant',
  generateCred: 'https://zonai.skport.com/web/v1/user/auth/generate_cred_by_code',
  binding: 'https://zonai.skport.com/api/v1/game/player/binding',
  attendance: 'https://zonai.skport.com/web/v1/game/endfield/attendance',
  appCode: '6eb76d4e13aa36e6',
  platform: '3',
  vname: '1.0.0'
};

async function fetchJson(url, options, label) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(25000) });
  let data;
  try { data = await response.json(); }
  catch { throw new Error(`${label} returned a non-JSON response (HTTP ${response.status}).`); }
  return data;
}

function signSkport(path, timestamp, salt) {
  const headerJson = JSON.stringify({ platform: SKPORT.platform, timestamp, dId: '', vName: SKPORT.vname });
  const input = `${path}${timestamp}${headerJson}`;
  const hmac = crypto.createHmac('sha256', salt).update(input).digest('hex');
  return crypto.createHash('md5').update(hmac).digest('hex');
}

function skportHeaders(cred, salt, path, role = null) {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const headers = {
    accept: 'application/json, text/plain, */*',
    'content-type': 'application/json',
    origin: 'https://game.skport.com',
    referer: 'https://game.skport.com/',
    cred,
    platform: SKPORT.platform,
    'sk-language': 'en',
    timestamp,
    vname: SKPORT.vname,
    sign: signSkport(path, timestamp, salt),
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36'
  };
  if (role) headers['sk-game-role'] = role;
  return headers;
}

async function getSkportCredentials() {
  if (!SKPORT_ACCOUNT_TOKEN) throw new Error('SKPORT_ACCOUNT_TOKEN secret is missing in repository settings.');
  let accountToken = SKPORT_ACCOUNT_TOKEN;
  try { accountToken = decodeURIComponent(accountToken); } catch { /* use original token */ }

  const info = await fetchJson(`${SKPORT.basicInfo}?token=${encodeURIComponent(accountToken)}`, {
    method: 'GET', headers: { accept: 'application/json' }
  }, 'SKPORT account validation');
  if (info.status !== 0) throw new Error(`SKPORT account token is invalid or expired: ${info.msg || 'validation failed'}`);

  const grant = await fetchJson(SKPORT.grant, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ token: accountToken, appCode: SKPORT.appCode, type: 0 })
  }, 'SKPORT OAuth grant');
  if (grant.status !== 0 || !grant.data?.code) throw new Error(`SKPORT OAuth grant failed: ${grant.msg || 'No authorization code returned'}`);

  const generated = await fetchJson(SKPORT.generateCred, {
    method: 'POST',
    headers: {
      'content-type': 'application/json', accept: 'application/json', platform: SKPORT.platform,
      origin: 'https://www.skport.com', referer: 'https://www.skport.com/'
    },
    body: JSON.stringify({ code: grant.data.code, kind: 1 })
  }, 'SKPORT credential exchange');
  if (generated.code !== 0 || !generated.data?.cred || !generated.data?.token) {
    throw new Error(`SKPORT credential exchange failed: ${generated.message || 'Missing credential data'}`);
  }
  return { cred: generated.data.cred, salt: generated.data.token };
}

async function endfieldCheckin() {
  const { cred, salt } = await getSkportCredentials();
  const bindingPath = '/api/v1/game/player/binding';
  const binding = await fetchJson(SKPORT.binding, {
    method: 'GET', headers: skportHeaders(cred, salt, bindingPath)
  }, 'SKPORT player binding');
  if (binding.code !== 0) throw new Error(`Could not load Endfield account: ${binding.message || binding.code}`);
  const endfieldApp = binding.data?.list?.find(app => app.appCode === 'endfield');
  const roles = (endfieldApp?.bindingList || []).flatMap(b => (b.roles || []).map(r => ({
    id: `3_${r.roleId}_${r.serverId}`,
    label: [r.nickname, r.serverName].filter(Boolean).join(' · ')
  })));
  if (!roles.length) throw new Error('No Arknights: Endfield game role was found on this SKPORT account.');

  const attendancePath = '/web/v1/game/endfield/attendance';
  const outcomes = [];
  for (const role of roles) {
    const headers = skportHeaders(cred, salt, attendancePath, role.id);
    const status = await fetchJson(SKPORT.attendance, { method: 'GET', headers }, 'Endfield attendance status');
    if (status.code !== 0) throw new Error(`Endfield status error for ${role.label || role.id}: ${status.message || status.code}`);
    if (status.data?.hasToday) {
      outcomes.push(`${role.label || 'Account'}: already claimed`);
      continue;
    }
    const claim = await fetchJson(SKPORT.attendance, { method: 'POST', headers }, 'Endfield attendance claim');
    if (claim.code !== 0) throw new Error(`Endfield claim failed for ${role.label || role.id}: ${claim.message || claim.code}`);
    const awards = claim.data?.awardIds || [];
    const map = claim.data?.resourceInfoMap || {};
    const rewards = awards.map(a => map[a.id]).filter(Boolean).map(x => `${x.name} ×${x.count}`);
    outcomes.push(`${role.label || 'Account'}: ${rewards.length ? rewards.join(', ') : 'claimed successfully'}`);
  }
  const allAlready = outcomes.every(s => /already claimed$/.test(s));
  return result(allAlready ? 'already' : 'claimed', allAlready ? 'Already claimed today' : 'Successfully claimed today', outcomes.join(' | '));
}

async function main() {
  const selected = TARGET === 'all' ? [...Object.keys(GAMES), 'endfield'] : [TARGET];
  if (selected.some(id => ![...Object.keys(GAMES), 'endfield'].includes(id))) {
    throw new Error(`Invalid TARGET input: ${TARGET}`);
  }
  const previous = await readPreviousStatus();
  const results = { ...(previous.results || {}) };
  for (const id of selected) results[id] = result('running', 'Check-in request is running on GitHub…');

  for (const id of selected) {
    try {
      results[id] = id === 'endfield' ? await endfieldCheckin() : await hoyolabCheckin(id);
    } catch (error) {
      results[id] = result('error', 'Check-in failed', error?.message || 'Unknown error');
    }
  }

  const status = {
    requestId: REQUEST_ID,
    target: TARGET,
    finishedAt: new Date().toISOString(),
    results
  };
  await fs.writeFile(STATUS_PATH, `${JSON.stringify(status, null, 2)}\n`, { mode: 0o644 });
  for (const id of selected) {
    const r = results[id];
    console.log(`${GAMES[id]?.name || 'Arknights: Endfield'}: ${r.message}${r.detail ? ` — ${r.detail}` : ''}`);
  }
}

main().catch(async error => {
  console.error(`Check-in runner error: ${error.message || error}`);
  const previous = await readPreviousStatus();
  const status = {
    requestId: REQUEST_ID,
    target: TARGET,
    finishedAt: new Date().toISOString(),
    results: previous.results || {}
  };
  const selected = TARGET === 'all' ? [...Object.keys(GAMES), 'endfield'] : [TARGET];
  for (const id of selected) status.results[id] = result('error', 'Check-in runner failed', error.message || 'Unknown error');
  await fs.writeFile(STATUS_PATH, `${JSON.stringify(status, null, 2)}\n`, { mode: 0o644 });
  process.exitCode = 0;
});
