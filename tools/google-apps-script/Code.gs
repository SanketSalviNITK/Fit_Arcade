/**
 * FIT-ARCADE — Google Sheets Backend (Google Apps Script Web App)
 *
 * Tabs managed automatically:
 *   1. Players           — cross-device profile, XP/level, streak, Story unlocks & stars
 *   2. Workouts          — every completed Story / Circuit / Single-game workout session
 *   3. HighScores        — per-player x per-game personal bests (Global Arcade Leaderboard)
 *   4. ResearchTelemetry — opt-in participant study summaries (rPPG HR, effort, reps, score)
 *
 * Deploy:
 *   Extensions -> Apps Script -> paste this file -> Deploy -> New deployment -> Web app
 *   Execute as: Me | Who has access: Anyone -> copy the /exec URL into FIT-ARCADE Settings.
 */

// Optional shared token. Leave '' for open arcade/lab access, or set a passphrase
// and enter the same value under "API Token" in FIT-ARCADE System Settings.
var APP_TOKEN = '';
// Optional maintainer passphrase for approving/reviewing community games in Creator Studio.
// Set this before accepting public submissions!
var ADMIN_TOKEN = 'FITARCADE-ADMIN-2026';

var SCHEMAS = {
  Players: [
    'playerId', 'nickname', 'participantId', 'age', 'restHR', 'fitnessLevel',
    'xp', 'level', 'streak', 'storyUnlocked', 'storyCompleted', 'storyStarsJson', 'updatedAt',
    'username', 'passHash', 'avatar', 'goal', 'achievementsJson', 'passSalt'
  ],
  Workouts: [
    'timestamp', 'playerId', 'nickname', 'participantId', 'mode', 'program',
    'playMode', 'durationSec', 'reps', 'score', 'calories', 'avgHR', 'peakHR'
  ],
  HighScores: [
    'playerId', 'nickname', 'gameFile', 'gameTitle', 'bestScore', 'updatedAt'
  ],
  ResearchTelemetry: [
    'timestamp', 'participantId', 'playerId', 'gameFile', 'rppgMethod',
    'meanHR', 'peakHR', 'hrConfidence', 'meanEffort', 'totalReps', 'score', 'notes'
  ],
  CommunityGames: [
    'gameId', 'authorUsername', 'authorName', 'authorUrl', 'title', 'desc', 'target',
    'banner', 'accent', 'primaryMove', 'controlsJson', 'status', 'reviewNotes',
    'plays', 'ratingSum', 'ratingCount', 'submittedAt', 'updatedAt', 'codeHtml'
  ],
  GameRatings: [
    'timestamp', 'gameId', 'playerId', 'nickname', 'stars', 'comment', 'playMode', 'inputMethod'
  ]
};

function _jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function _getSheet(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0 && SCHEMAS[name]) {
    sh.appendRow(SCHEMAS[name]);
    sh.setFrozenRows(1);
  }
  return sh;
}

function _checkToken(token) {
  if (!APP_TOKEN) return true;
  return String(token || '') === APP_TOKEN;
}

function _safeStr(v, maxLen) {
  var s = String(v == null ? '' : v).trim();
  // Prevent spreadsheet formula injection (=, +, -, @ at cell start)
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s.slice(0, maxLen || 120);
}

function _safeNum(v, minV, maxV) {
  var n = Number(v);
  if (!isFinite(n)) return 0;
  if (typeof minV === 'number') n = Math.max(minV, n);
  if (typeof maxV === 'number') n = Math.min(maxV, n);
  return Math.round(n * 100) / 100;
}

function doGet(e) {
  try {
    var p = (e && e.parameter) || {};
    if (!_checkToken(p.token)) return _jsonOut({ ok: false, error: 'Unauthorized token' });

    var action = String(p.action || 'ping');
    if (action === 'ping') {
      return _jsonOut({
        ok: true,
        service: 'FIT-ARCADE Sheets Backend',
        version: '1.0',
        tabs: Object.keys(SCHEMAS)
      });
    }

    if (action === 'leaderboard') {
      var game = String(p.game || 'all');
      var limit = Math.max(1, Math.min(50, Number(p.limit) || 15));
      return _jsonOut({ ok: true, game: game, entries: _readLeaderboard(game, limit) });
    }

    if (action === 'profile') {
      var pid = _safeStr(p.playerId, 64);
      if (!pid) return _jsonOut({ ok: false, error: 'Missing playerId' });
      return _jsonOut({ ok: true, data: _readProfile(pid) });
    }

    if (action === 'community_games') {
      return _jsonOut({ ok: true, games: _readCommunityGames('approved', '') });
    }

    if (action === 'my_submissions') {
      var uname = _cleanUsername(p.username);
      if (!uname) return _jsonOut({ ok: false, error: 'Missing username' });
      return _jsonOut({ ok: true, games: _readCommunityGames('all', uname) });
    }

    if (action === 'admin_queue') {
      if (ADMIN_TOKEN && String(p.adminToken || '') !== ADMIN_TOKEN) {
        return _jsonOut({ ok: false, error: 'Invalid admin token' });
      }
      return _jsonOut({ ok: true, games: _readCommunityGames('all', '') });
    }

    if (action === 'admin_overview') {
      if (ADMIN_TOKEN && String(p.adminToken || '') !== ADMIN_TOKEN) {
        return _jsonOut({ ok: false, error: 'Invalid admin token' });
      }
      return _jsonOut({ ok: true, overview: _readAdminOverview() });
    }

    if (action === 'game_stats') {
      return _jsonOut({ ok: true, stats: _readGameStats() });
    }

    return _jsonOut({ ok: false, error: 'Unknown action: ' + action });
  } catch (err) {
    return _jsonOut({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var body = JSON.parse(raw);
    if (!_checkToken(body.token)) return _jsonOut({ ok: false, error: 'Unauthorized token' });

    if (body.action === 'batch' && Array.isArray(body.items)) {
      var count = 0;
      for (var i = 0; i < Math.min(body.items.length, 40); i++) {
        _handleMutation(body.items[i]);
        count++;
      }
      return _jsonOut({ ok: true, processed: count });
    }

    var res = _handleMutation(body);
    return _jsonOut({ ok: true, result: res });
  } catch (err) {
    return _jsonOut({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

function _handleMutation(item) {
  if (!item || typeof item !== 'object') return null;
  var action = String(item.action || '');
  if (action === 'signup') return _signupPlayer(item);
  if (action === 'login_salt') return _getLoginSalt(item);
  if (action === 'login') return _loginPlayer(item);
  if (action === 'sync_profile') return _upsertPlayer(item);
  if (action === 'upsert_score') return _upsertScore(item);
  if (action === 'log_telemetry') return _appendTelemetry(item);
  if (action === 'submit_game') return _submitCommunityGame(item);
  if (action === 'review_game') return _reviewCommunityGame(item);
  if (action === 'record_play') return _recordGamePlay(item);
  if (action === 'rate_game') return _rateGame(item);
  if (action === 'log_workout') {
    var w = _appendWorkout(item);
    if (item.profile) _upsertPlayer(item.profile);
    if (Array.isArray(item.scores)) {
      for (var i = 0; i < item.scores.length; i++) _upsertScore(item.scores[i]);
    }
    return w;
  }
  return { ignored: action };
}

function _cleanUsername(u) {
  return String(u || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20);
}

function _signupPlayer(d) {
  var uname = _cleanUsername(d.username);
  var ph = String(d.passHash || '').trim().toLowerCase();
  var ps = String(d.passSalt || '').trim().toLowerCase();
  if (uname.length < 3) throw new Error('Username must be at least 3 characters (letters, numbers, _).');
  if (!/^[a-f0-9]{64}$/.test(ph)) throw new Error('Invalid password hash.');
  if (!/^[a-f0-9]{32}$/.test(ps)) throw new Error('Invalid password salt.');

  var sh = _getSheet('Players');
  var rows = sh.getDataRange().getValues();
  for (var r = 1; r < rows.length; r++) {
    if (_cleanUsername(rows[r][13]) === uname) {
      throw new Error('Username "' + uname + '" is already taken.');
    }
  }

  var pid = _safeStr(d.playerId || ('FA-' + Utilities.getUuid().slice(0, 6).toUpperCase()), 64);
  var now = new Date().toISOString();
  var newRow = [
    pid,
    _safeStr(d.nickname || uname, 32),
    _safeStr(d.participantId || '', 48),
    _safeNum(d.age != null ? d.age : 30, 10, 99),
    _safeNum(d.restHR != null ? d.restHR : 65, 35, 110),
    _safeStr(d.fitnessLevel || 'intermediate', 24),
    _safeNum(d.xp, 0, 1e9),
    _safeNum(d.level != null ? d.level : 1, 1, 999),
    _safeNum(d.streak, 0, 9999),
    _safeNum(d.storyUnlocked, 0, 9),
    Boolean(d.storyCompleted),
    _safeStr(d.storyStarsJson || '{}', 240),
    now,
    uname,
    ph,
    _safeStr(d.avatar || 'nova_arcane', 32),
    _safeStr(d.goal || 'Full-Body Fitness', 48),
    _safeStr(d.achievementsJson || '{}', 800),
    ps
  ];
  sh.appendRow(newRow);
  return _readProfile(pid);
}

function _getLoginSalt(d) {
  var uname = _cleanUsername(d.username);
  if (!uname) throw new Error('Enter username.');
  var sh = _getSheet('Players');
  var rows = sh.getDataRange().getValues();
  for (var r = 1; r < rows.length; r++) {
    if (_cleanUsername(rows[r][13]) === uname) {
      return { found: true, passSalt: String(rows[r][18] || '').trim().toLowerCase() };
    }
  }
  throw new Error('No account found for @' + uname + '.');
}

function _loginPlayer(d) {
  var uname = _cleanUsername(d.username);
  var ph = String(d.passHash || '').trim().toLowerCase();
  if (!uname || !ph) throw new Error('Enter username and password.');

  var sh = _getSheet('Players');
  var rows = sh.getDataRange().getValues();
  for (var r = 1; r < rows.length; r++) {
    if (_cleanUsername(rows[r][13]) === uname) {
      if (String(rows[r][14] || '').trim().toLowerCase() !== ph) {
        throw new Error('Incorrect password for @' + uname + '.');
      }
      // Seamless migration of legacy pre-PBKDF2 rows on verified login
      var newPh = String(d.newPassHash || '').trim().toLowerCase();
      var newPs = String(d.newPassSalt || '').trim().toLowerCase();
      if (!rows[r][18] && /^[a-f0-9]{64}$/.test(newPh) && /^[a-f0-9]{32}$/.test(newPs)) {
        sh.getRange(r + 1, 15).setValue(newPh);
        sh.getRange(r + 1, 19).setValue(newPs);
      }
      return _readProfile(String(rows[r][0]));
    }
  }
  throw new Error('No account found for @' + uname + '.');
}

function _upsertPlayer(d) {
  var pid = _safeStr(d.playerId, 64);
  if (!pid) return null;
  var sh = _getSheet('Players');
  var rows = sh.getDataRange().getValues();
  var now = new Date().toISOString();

  var rowIdx = -1;
  for (var r = 1; r < rows.length; r++) {
    if (String(rows[r][0]) === pid) { rowIdx = r + 1; break; }
  }

  var existing = rowIdx > 0 ? rows[rowIdx - 1] : null;
  var newRow = [
    pid,
    _safeStr(d.nickname || (existing && existing[1]) || 'NOVA_PLAYER', 32),
    _safeStr(d.participantId != null ? d.participantId : (existing && existing[2]) || '', 48),
    _safeNum(d.age != null ? d.age : (existing && existing[3]) || 30, 10, 99),
    _safeNum(d.restHR != null ? d.restHR : (existing && existing[4]) || 65, 35, 110),
    _safeStr(d.fitnessLevel || (existing && existing[5]) || 'intermediate', 24),
    Math.max(_safeNum(d.xp, 0, 1e9), existing ? _safeNum(existing[6], 0, 1e9) : 0),
    Math.max(_safeNum(d.level, 1, 999), existing ? _safeNum(existing[7], 1, 999) : 1),
    Math.max(_safeNum(d.streak, 0, 9999), existing ? _safeNum(existing[8], 0, 9999) : 0),
    Math.max(_safeNum(d.storyUnlocked, 0, 9), existing ? _safeNum(existing[9], 0, 9) : 0),
    Boolean(d.storyCompleted || (existing && existing[10] === true)),
    _safeStr(d.storyStarsJson || (existing && existing[11]) || '{}', 240),
    now,
    _cleanUsername(d.username || (existing && existing[13]) || ''),
    String(d.passHash || (existing && existing[14]) || '').trim().toLowerCase().slice(0, 64),
    _safeStr(d.avatar || (existing && existing[15]) || 'nova_arcane', 32),
    _safeStr(d.goal || (existing && existing[16]) || 'Full-Body Fitness', 48),
    _safeStr(d.achievementsJson || (existing && existing[17]) || '{}', 800),
    String(d.passSalt || (existing && existing[18]) || '').trim().toLowerCase().slice(0, 32)
  ];

  if (rowIdx > 0) sh.getRange(rowIdx, 1, 1, newRow.length).setValues([newRow]);
  else sh.appendRow(newRow);
  return { playerId: pid, updatedAt: now };
}

function _appendWorkout(d) {
  var sh = _getSheet('Workouts');
  var now = d.timestamp ? _safeStr(d.timestamp, 40) : new Date().toISOString();
  var row = [
    now,
    _safeStr(d.playerId, 64),
    _safeStr(d.nickname || 'NOVA_PLAYER', 32),
    _safeStr(d.participantId || '', 48),
    _safeStr(d.mode || 'single', 24),
    _safeStr(d.program || 'FIT-ARCADE', 64),
    _safeStr(d.playMode || 'exergame', 16),
    _safeNum(d.durationSec, 0, 86400),
    _safeNum(d.reps, 0, 100000),
    _safeNum(d.score, 0, 1e9),
    _safeNum(d.calories, 0, 50000),
    _safeNum(d.avgHR, 0, 240),
    _safeNum(d.peakHR, 0, 240)
  ];
  sh.appendRow(row);
  return { logged: true, timestamp: now };
}

function _upsertScore(d) {
  var pid = _safeStr(d.playerId, 64);
  var gameFile = _safeStr(d.gameFile, 64);
  var score = _safeNum(d.bestScore, 0, 1e9);
  if (!pid || !gameFile || score <= 0) return null;

  var sh = _getSheet('HighScores');
  var rows = sh.getDataRange().getValues();
  var now = new Date().toISOString();
  for (var r = 1; r < rows.length; r++) {
    if (String(rows[r][0]) === pid && String(rows[r][2]) === gameFile) {
      var prev = Number(rows[r][4]) || 0;
      if (score > prev) {
        sh.getRange(r + 1, 1, 1, 6).setValues([[
          pid, _safeStr(d.nickname || rows[r][1] || 'NOVA_PLAYER', 32),
          gameFile, _safeStr(d.gameTitle || rows[r][3] || gameFile, 48), score, now
        ]]);
      }
      return { gameFile: gameFile, bestScore: Math.max(prev, score) };
    }
  }
  sh.appendRow([
    pid, _safeStr(d.nickname || 'NOVA_PLAYER', 32),
    gameFile, _safeStr(d.gameTitle || gameFile, 48), score, now
  ]);
  return { gameFile: gameFile, bestScore: score };
}

function _appendTelemetry(d) {
  var sh = _getSheet('ResearchTelemetry');
  var now = d.timestamp ? _safeStr(d.timestamp, 40) : new Date().toISOString();
  sh.appendRow([
    now,
    _safeStr(d.participantId || 'ANON', 48),
    _safeStr(d.playerId || '', 64),
    _safeStr(d.gameFile || '', 64),
    _safeStr(d.rppgMethod || 'pos', 16),
    _safeNum(d.meanHR, 0, 240),
    _safeNum(d.peakHR, 0, 240),
    _safeNum(d.hrConfidence, 0, 1),
    _safeNum(d.meanEffort, 0, 1),
    _safeNum(d.totalReps, 0, 100000),
    _safeNum(d.score, 0, 1e9),
    _safeStr(d.notes || '', 240)
  ]);
  return { telemetryLogged: true, timestamp: now };
}

function _readLeaderboard(game, limit) {
  var sh = _getSheet('HighScores');
  var rows = sh.getDataRange().getValues();
  if (rows.length <= 1) return [];

  if (game === 'all') {
    var byPlayer = {};
    for (var r = 1; r < rows.length; r++) {
      var pid = String(rows[r][0]);
      if (!pid) continue;
      if (!byPlayer[pid]) {
        byPlayer[pid] = { playerId: pid, nickname: String(rows[r][1] || 'NOVA'), totalScore: 0, games: 0 };
      }
      byPlayer[pid].totalScore += Number(rows[r][4]) || 0;
      byPlayer[pid].games += 1;
    }
    return Object.keys(byPlayer)
      .map(function (k) { return { nickname: byPlayer[k].nickname, score: byPlayer[k].totalScore, detail: byPlayer[k].games + ' games' }; })
      .sort(function (a, b) { return b.score - a.score; })
      .slice(0, limit);
  }

  var list = [];
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][2]) === game) {
      list.push({
        nickname: String(rows[i][1] || 'NOVA'),
        score: Number(rows[i][4]) || 0,
        detail: String(rows[i][3] || game),
        updatedAt: String(rows[i][5] || '')
      });
    }
  }
  return list.sort(function (a, b) { return b.score - a.score; }).slice(0, limit);
}

function _readProfile(pid) {
  var pSh = _getSheet('Players');
  var pRows = pSh.getDataRange().getValues();
  var profile = null;
  for (var r = 1; r < pRows.length; r++) {
    if (String(pRows[r][0]) === pid) {
      profile = {
        playerId: pRows[r][0], nickname: pRows[r][1], participantId: pRows[r][2],
        age: Number(pRows[r][3]) || 30, restHR: Number(pRows[r][4]) || 65, fitnessLevel: pRows[r][5] || 'intermediate',
        xp: Number(pRows[r][6]) || 0, level: Number(pRows[r][7]) || 1, streak: Number(pRows[r][8]) || 0,
        storyUnlocked: Number(pRows[r][9]) || 0, storyCompleted: Boolean(pRows[r][10]),
        storyStarsJson: String(pRows[r][11] || '{}'), updatedAt: pRows[r][12],
        username: String(pRows[r][13] || ''),
        avatar: String(pRows[r][15] || 'nova_arcane'),
        goal: String(pRows[r][16] || 'Full-Body Fitness'),
        achievementsJson: String(pRows[r][17] || '{}')
      };
      break;
    }
  }

  var hsSh = _getSheet('HighScores');
  var hsRows = hsSh.getDataRange().getValues();
  var bestScores = {};
  for (var i = 1; i < hsRows.length; i++) {
    if (String(hsRows[i][0]) === pid) {
      bestScores[String(hsRows[i][2])] = Number(hsRows[i][4]) || 0;
    }
  }

  return { profile: profile, bestScores: bestScores };
}

// =========================================================================
//  CREATOR STUDIO: COMMUNITY GAME SUBMISSIONS, ADMIN REVIEW, PLAYS & RATINGS
// =========================================================================
function _rowToCommunityGame(row) {
  var rCount = Number(row[15]) || 0;
  var rSum = Number(row[14]) || 0;
  var controls = [];
  try { controls = JSON.parse(String(row[10] || '[]')) || []; } catch (_) {}
  return {
    gameId: String(row[0] || ''),
    authorUsername: String(row[1] || ''),
    authorName: String(row[2] || ''),
    authorUrl: String(row[3] || ''),
    title: String(row[4] || ''),
    desc: String(row[5] || ''),
    target: String(row[6] || 'Full Body'),
    banner: String(row[7] || 'assets/sprites/rooftop/city_mid.png'),
    accent: String(row[8] || '#00e5ff'),
    primaryMove: String(row[9] || 'jump'),
    controls: controls,
    status: String(row[11] || 'pending'),
    reviewNotes: String(row[12] || ''),
    plays: Number(row[13]) || 0,
    ratingSum: rSum,
    ratingCount: rCount,
    avgRating: rCount > 0 ? Math.round((rSum / rCount) * 10) / 10 : 0,
    submittedAt: String(row[16] || ''),
    updatedAt: String(row[17] || ''),
    codeHtml: String(row[18] || '')
  };
}

function _readCommunityGames(statusFilter, authorFilter) {
  var sh = _getSheet('CommunityGames');
  var rows = sh.getDataRange().getValues();
  var out = [];
  for (var r = 1; r < rows.length; r++) {
    var g = _rowToCommunityGame(rows[r]);
    if (!g.gameId) continue;
    if (statusFilter && statusFilter !== 'all' && g.status !== statusFilter) continue;
    if (authorFilter && _cleanUsername(g.authorUsername) !== authorFilter) continue;
    out.push(g);
  }
  return out;
}

function _readAdminOverview() {
  var pRows = _getSheet('Players').getDataRange().getValues();
  var wRows = _getSheet('Workouts').getDataRange().getValues();
  var hRows = _getSheet('HighScores').getDataRange().getValues();
  var cGames = _readCommunityGames('all', '');
  var rRows = _getSheet('GameRatings').getDataRange().getValues();

  // Map developer submissions by username
  var devSubs = {};
  for (var ci = 0; ci < cGames.length; ci++) {
    var u = _cleanUsername(cGames[ci].authorUsername);
    if (!devSubs[u]) devSubs[u] = { submitted: 0, approved: 0, plays: 0 };
    devSubs[u].submitted += 1;
    if (cGames[ci].status === 'approved') devSubs[u].approved += 1;
    devSubs[u].plays += cGames[ci].plays || 0;
  }

  // Aggregate workouts by playerId
  var wByPlayer = {};
  var totalSessions = 0;
  var totalRepsAll = 0;
  for (var wi = 1; wi < wRows.length; wi++) {
    var pid = String(wRows[wi][1] || '');
    if (!pid) continue;
    totalSessions++;
    var reps = Number(wRows[wi][8]) || 0;
    var kcal = Number(wRows[wi][10]) || 0;
    var avgHR = Number(wRows[wi][11]) || 0;
    var peakHR = Number(wRows[wi][12]) || 0;
    totalRepsAll += reps;
    if (!wByPlayer[pid]) wByPlayer[pid] = { sessions: 0, reps: 0, kcal: 0, hrSum: 0, hrCnt: 0, peakHR: 0, lastAt: '' };
    wByPlayer[pid].sessions += 1;
    wByPlayer[pid].reps += reps;
    wByPlayer[pid].kcal += kcal;
    if (avgHR > 0) { wByPlayer[pid].hrSum += avgHR; wByPlayer[pid].hrCnt += 1; }
    if (peakHR > wByPlayer[pid].peakHR) wByPlayer[pid].peakHR = peakHR;
    wByPlayer[pid].lastAt = String(wRows[wi][0] || wByPlayer[pid].lastAt);
  }

  // Build unified People (Developers + Study A Participants + Players) list
  var people = [];
  for (var pi = 1; pi < pRows.length; pi++) {
    var pId = String(pRows[pi][0] || '');
    if (!pId) continue;
    var uname = _cleanUsername(pRows[pi][13]);
    var partId = String(pRows[pi][2] || '').trim();
    var ws = wByPlayer[pId] || { sessions: 0, reps: 0, kcal: 0, hrSum: 0, hrCnt: 0, peakHR: 0, lastAt: '' };
    var ds = devSubs[uname] || { submitted: 0, approved: 0, plays: 0 };
    var roles = [];
    if (ds.submitted > 0) roles.push('developer');
    if (partId) roles.push('study_a');
    if (!roles.length) roles.push('player');
    people.push({
      playerId: pId,
      username: uname,
      nickname: String(pRows[pi][1] || uname || pId),
      participantId: partId,
      roles: roles,
      xp: Number(pRows[pi][6]) || 0,
      level: Number(pRows[pi][7]) || 1,
      streak: Number(pRows[pi][8]) || 0,
      sessions: ws.sessions,
      reps: ws.reps,
      kcal: Math.round(ws.kcal),
      avgHR: ws.hrCnt > 0 ? Math.round(ws.hrSum / ws.hrCnt) : 0,
      peakHR: Math.round(ws.peakHR),
      gamesSubmitted: ds.submitted,
      gamesApproved: ds.approved,
      developerPlays: ds.plays,
      updatedAt: String(pRows[pi][12] || ws.lastAt || '')
    });
  }

  // Aggregate per-game performance (plays, ratings, hands-free rate, top score)
  var gameMap = {};
  function ensureGame(id, title, author, isComm) {
    if (!gameMap[id]) {
      gameMap[id] = { gameId: id, title: title || id, author: author || 'FIT-ARCADE Official', community: !!isComm, plays: 0, ratingSum: 0, ratingCount: 0, avgRating: 0, handsFreeRatings: 0, topScore: 0 };
    }
    return gameMap[id];
  }
  for (var gi = 0; gi < cGames.length; gi++) {
    var cg = ensureGame(cGames[gi].gameId, cGames[gi].title, '@' + cGames[gi].authorUsername, true);
    cg.plays = cGames[gi].plays || 0;
    cg.status = cGames[gi].status;
  }
  for (var hi = 1; hi < hRows.length; hi++) {
    var gf = String(hRows[hi][2] || '');
    if (!gf) continue;
    var gg = ensureGame(gf, String(hRows[hi][3] || gf), 'FIT-ARCADE Official', gf.indexOf('community:') === 0);
    var sc = Number(hRows[hi][4]) || 0;
    if (sc > gg.topScore) gg.topScore = sc;
  }
  var totalRatings = 0;
  var totalStars = 0;
  var totalHandsFree = 0;
  for (var ri = 1; ri < rRows.length; ri++) {
    var rk = String(rRows[ri][1] || '');
    var st = Number(rRows[ri][4]) || 0;
    var im = String(rRows[ri][7] || 'click');
    if (!rk || st < 1) continue;
    totalRatings++;
    totalStars += st;
    if (im === 'clap' || im === 'gesture') totalHandsFree++;
    var rg = ensureGame(rk, rk, 'FIT-ARCADE Official', rk.indexOf('CG-') === 0 || rk.indexOf('community:') === 0);
    rg.ratingSum += st;
    rg.ratingCount += 1;
    rg.avgRating = Math.round((rg.ratingSum / rg.ratingCount) * 10) / 10;
    if (im === 'clap' || im === 'gesture') rg.handsFreeRatings += 1;
  }

  var games = Object.keys(gameMap).map(function (k) { return gameMap[k]; });
  return {
    summary: {
      totalUsers: people.length,
      developers: people.filter(function (x) { return x.roles.indexOf('developer') >= 0; }).length,
      studyAParticipants: people.filter(function (x) { return x.roles.indexOf('study_a') >= 0; }).length,
      totalSessions: totalSessions,
      totalReps: totalRepsAll,
      totalRatings: totalRatings,
      overallAvgRating: totalRatings > 0 ? Math.round((totalStars / totalRatings) * 10) / 10 : 0,
      handsFreeRatingPct: totalRatings > 0 ? Math.round((totalHandsFree / totalRatings) * 100) : 0
    },
    people: people,
    games: games,
    communityGames: cGames
  };
}

function _submitCommunityGame(d) {
  var uname = _cleanUsername(d.authorUsername);
  var title = _safeStr(d.title, 48);
  var codeHtml = String(d.codeHtml || '');
  if (uname.length < 3) throw new Error('Sign in with a valid developer account first.');
  if (title.length < 2) throw new Error('Game title must be at least 2 characters.');
  if (codeHtml.length < 80 || codeHtml.length > 48000) {
    throw new Error('Game HTML must be between 80 and 48,000 characters for zero-server hosting.');
  }

  var sh = _getSheet('CommunityGames');
  var rows = sh.getDataRange().getValues();
  var now = new Date().toISOString();
  var gameId = _safeStr(d.gameId || ('CG-' + Utilities.getUuid().slice(0, 8).toUpperCase()), 32);

  var rowIdx = -1;
  for (var r = 1; r < rows.length; r++) {
    if (String(rows[r][0]) === gameId && _cleanUsername(rows[r][1]) === uname) {
      rowIdx = r + 1;
      break;
    }
  }

  var existing = rowIdx > 0 ? rows[rowIdx - 1] : null;
  var newRow = [
    gameId,
    uname,
    _safeStr(d.authorName || uname, 40),
    _safeStr(d.authorUrl || '', 160),
    title,
    _safeStr(d.desc || '', 220),
    _safeStr(d.target || 'Community Exergame', 40),
    _safeStr(d.banner || 'assets/sprites/rooftop/city_mid.png', 120),
    _safeStr(d.accent || '#a855f7', 16),
    _safeStr(d.primaryMove || 'jump', 24),
    String(d.controlsJson || '[]').slice(0, 1200),
    'pending',
    '',
    existing ? (Number(existing[13]) || 0) : 0,
    existing ? (Number(existing[14]) || 0) : 0,
    existing ? (Number(existing[15]) || 0) : 0,
    existing ? String(existing[16] || now) : now,
    now,
    codeHtml
  ];

  if (rowIdx > 0) sh.getRange(rowIdx, 1, 1, newRow.length).setValues([newRow]);
  else sh.appendRow(newRow);
  return { gameId: gameId, status: 'pending', updatedAt: now };
}

function _reviewCommunityGame(d) {
  if (ADMIN_TOKEN && String(d.adminToken || '') !== ADMIN_TOKEN) {
    throw new Error('Invalid maintainer admin token.');
  }
  var gameId = _safeStr(d.gameId, 32);
  var status = String(d.status || '').trim();
  if (['approved', 'changes_requested', 'rejected', 'pending'].indexOf(status) === -1) {
    throw new Error('Invalid review status.');
  }
  var sh = _getSheet('CommunityGames');
  var rows = sh.getDataRange().getValues();
  var now = new Date().toISOString();
  for (var r = 1; r < rows.length; r++) {
    if (String(rows[r][0]) === gameId) {
      sh.getRange(r + 1, 12).setValue(status);
      sh.getRange(r + 1, 13).setValue(_safeStr(d.reviewNotes || '', 300));
      sh.getRange(r + 1, 18).setValue(now);
      return { gameId: gameId, status: status, updatedAt: now };
    }
  }
  throw new Error('Submission not found: ' + gameId);
}

function _recordGamePlay(d) {
  var gameId = _safeStr(d.gameId, 64);
  if (!gameId) return { ignored: true };
  var sh = _getSheet('CommunityGames');
  var rows = sh.getDataRange().getValues();
  for (var r = 1; r < rows.length; r++) {
    if (String(rows[r][0]) === gameId) {
      var next = (Number(rows[r][13]) || 0) + 1;
      sh.getRange(r + 1, 14).setValue(next);
      return { gameId: gameId, plays: next };
    }
  }
  return { gameId: gameId, plays: 1 };
}

function _rateGame(d) {
  var gameId = _safeStr(d.gameId, 64);
  var stars = Math.round(_safeNum(d.stars, 1, 5));
  if (!gameId || stars < 1 || stars > 5) throw new Error('Rating requires gameId and 1-5 stars.');
  var now = new Date().toISOString();
  var rSh = _getSheet('GameRatings');
  rSh.appendRow([
    now,
    gameId,
    _safeStr(d.playerId || '', 64),
    _safeStr(d.nickname || 'PLAYER', 32),
    stars,
    _safeStr(d.comment || '', 240),
    _safeStr(d.playMode || 'exergame', 16),
    _safeStr(d.inputMethod || 'click', 16)
  ]);

  var cSh = _getSheet('CommunityGames');
  var rows = cSh.getDataRange().getValues();
  for (var r = 1; r < rows.length; r++) {
    if (String(rows[r][0]) === gameId) {
      var nextSum = (Number(rows[r][14]) || 0) + stars;
      var nextCnt = (Number(rows[r][15]) || 0) + 1;
      cSh.getRange(r + 1, 15).setValue(nextSum);
      cSh.getRange(r + 1, 16).setValue(nextCnt);
      return { gameId: gameId, avgRating: Math.round((nextSum / nextCnt) * 10) / 10, ratingCount: nextCnt };
    }
  }
  return { gameId: gameId, stars: stars, logged: true };
}

function _readGameStats() {
  var out = {};
  var cSh = _getSheet('CommunityGames');
  var cRows = cSh.getDataRange().getValues();
  for (var r = 1; r < cRows.length; r++) {
    var gid = String(cRows[r][0] || '');
    if (!gid) continue;
    var cnt = Number(cRows[r][15]) || 0;
    var sum = Number(cRows[r][14]) || 0;
    out[gid] = {
      plays: Number(cRows[r][13]) || 0,
      ratingCount: cnt,
      avgRating: cnt > 0 ? Math.round((sum / cnt) * 10) / 10 : 0
    };
  }
  var rSh = _getSheet('GameRatings');
  var rRows = rSh.getDataRange().getValues();
  for (var i = 1; i < rRows.length; i++) {
    var k = String(rRows[i][1] || '');
    if (!k || out[k]) continue;
    if (!out[k]) out[k] = { plays: 0, ratingSum: 0, ratingCount: 0, avgRating: 0 };
    out[k].ratingSum += Number(rRows[i][4]) || 0;
    out[k].ratingCount += 1;
    out[k].avgRating = Math.round((out[k].ratingSum / out[k].ratingCount) * 10) / 10;
  }
  return out;
}

function _readAdminOverview() {
  var pRows = _getSheet('Players').getDataRange().getValues();
  var wRows = _getSheet('Workouts').getDataRange().getValues();
  var hRows = _getSheet('HighScores').getDataRange().getValues();
  var cGames = _readCommunityGames('all', '');
  var rRows = _getSheet('GameRatings').getDataRange().getValues();

  // Map developer submissions by username
  var devSubs = {};
  for (var ci = 0; ci < cGames.length; ci++) {
    var u = _cleanUsername(cGames[ci].authorUsername);
    if (!devSubs[u]) devSubs[u] = { submitted: 0, approved: 0, plays: 0 };
    devSubs[u].submitted += 1;
    if (cGames[ci].status === 'approved') devSubs[u].approved += 1;
    devSubs[u].plays += cGames[ci].plays || 0;
  }

  // Aggregate workouts by playerId
  var wByPlayer = {};
  var totalSessions = 0;
  var totalRepsAll = 0;
  for (var wi = 1; wi < wRows.length; wi++) {
    var pid = String(wRows[wi][1] || '');
    if (!pid) continue;
    totalSessions++;
    var reps = Number(wRows[wi][8]) || 0;
    var kcal = Number(wRows[wi][10]) || 0;
    var avgHR = Number(wRows[wi][11]) || 0;
    var peakHR = Number(wRows[wi][12]) || 0;
    totalRepsAll += reps;
    if (!wByPlayer[pid]) wByPlayer[pid] = { sessions: 0, reps: 0, kcal: 0, hrSum: 0, hrCnt: 0, peakHR: 0, lastAt: '' };
    wByPlayer[pid].sessions += 1;
    wByPlayer[pid].reps += reps;
    wByPlayer[pid].kcal += kcal;
    if (avgHR > 0) { wByPlayer[pid].hrSum += avgHR; wByPlayer[pid].hrCnt += 1; }
    if (peakHR > wByPlayer[pid].peakHR) wByPlayer[pid].peakHR = peakHR;
    wByPlayer[pid].lastAt = String(wRows[wi][0] || wByPlayer[pid].lastAt);
  }

  // Build unified People (Developers + Study A Participants + Players) list
  var people = [];
  for (var pi = 1; pi < pRows.length; pi++) {
    var pId = String(pRows[pi][0] || '');
    if (!pId) continue;
    var uname = _cleanUsername(pRows[pi][13]);
    var partId = String(pRows[pi][2] || '').trim();
    var ws = wByPlayer[pId] || { sessions: 0, reps: 0, kcal: 0, hrSum: 0, hrCnt: 0, peakHR: 0, lastAt: '' };
    var ds = devSubs[uname] || { submitted: 0, approved: 0, plays: 0 };
    var roles = [];
    if (ds.submitted > 0) roles.push('developer');
    if (partId) roles.push('study_a');
    if (!roles.length) roles.push('player');
    people.push({
      playerId: pId,
      username: uname,
      nickname: String(pRows[pi][1] || uname || pId),
      participantId: partId,
      roles: roles,
      xp: Number(pRows[pi][6]) || 0,
      level: Number(pRows[pi][7]) || 1,
      streak: Number(pRows[pi][8]) || 0,
      sessions: ws.sessions,
      reps: ws.reps,
      kcal: Math.round(ws.kcal),
      avgHR: ws.hrCnt > 0 ? Math.round(ws.hrSum / ws.hrCnt) : 0,
      peakHR: Math.round(ws.peakHR),
      gamesSubmitted: ds.submitted,
      gamesApproved: ds.approved,
      developerPlays: ds.plays,
      updatedAt: String(pRows[pi][12] || ws.lastAt || '')
    });
  }

  // Aggregate per-game performance (plays, ratings, hands-free rate, top score)
  var gameMap = {};
  function ensureGame(id, title, author, isComm) {
    if (!gameMap[id]) {
      gameMap[id] = { gameId: id, title: title || id, author: author || 'FIT-ARCADE Official', community: !!isComm, plays: 0, ratingSum: 0, ratingCount: 0, avgRating: 0, handsFreeRatings: 0, topScore: 0 };
    }
    return gameMap[id];
  }
  for (var gi = 0; gi < cGames.length; gi++) {
    var cg = ensureGame(cGames[gi].gameId, cGames[gi].title, '@' + cGames[gi].authorUsername, true);
    cg.plays = cGames[gi].plays || 0;
    cg.status = cGames[gi].status;
  }
  for (var hi = 1; hi < hRows.length; hi++) {
    var gf = String(hRows[hi][2] || '');
    if (!gf) continue;
    var gg = ensureGame(gf, String(hRows[hi][3] || gf), 'FIT-ARCADE Official', gf.indexOf('community:') === 0);
    var sc = Number(hRows[hi][4]) || 0;
    if (sc > gg.topScore) gg.topScore = sc;
  }
  var totalRatings = 0;
  var totalStars = 0;
  var totalHandsFree = 0;
  for (var ri = 1; ri < rRows.length; ri++) {
    var rk = String(rRows[ri][1] || '');
    var st = Number(rRows[ri][4]) || 0;
    var im = String(rRows[ri][7] || 'click');
    if (!rk || st < 1) continue;
    totalRatings++;
    totalStars += st;
    if (im === 'clap' || im === 'gesture') totalHandsFree++;
    var rg = ensureGame(rk, rk, 'FIT-ARCADE Official', rk.indexOf('CG-') === 0 || rk.indexOf('community:') === 0);
    rg.ratingSum += st;
    rg.ratingCount += 1;
    rg.avgRating = Math.round((rg.ratingSum / rg.ratingCount) * 10) / 10;
    if (im === 'clap' || im === 'gesture') rg.handsFreeRatings += 1;
  }

  var games = Object.keys(gameMap).map(function (k) { return gameMap[k]; });
  return {
    summary: {
      totalUsers: people.length,
      developers: people.filter(function (x) { return x.roles.indexOf('developer') >= 0; }).length,
      studyAParticipants: people.filter(function (x) { return x.roles.indexOf('study_a') >= 0; }).length,
      totalSessions: totalSessions,
      totalReps: totalRepsAll,
      totalRatings: totalRatings,
      overallAvgRating: totalRatings > 0 ? Math.round((totalStars / totalRatings) * 10) / 10 : 0,
      handsFreeRatingPct: totalRatings > 0 ? Math.round((totalHandsFree / totalRatings) * 100) : 0
    },
    people: people,
    games: games,
    communityGames: cGames
  };
}
