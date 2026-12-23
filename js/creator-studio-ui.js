/**
 * CreatorStudioUI — Interactive 4-tab Creator Studio modal, Visual Motion Mapper,
 * Official 16-Bit Sprite & Theme Kit gallery, Developer Submissions & Analytics,
 * Maintainer Review Queue, and Post-Game 1-5 Star Experience Rating widget.
 */
(function (root) {
    let _activeTab = 'kit';
    let _adminSub = 'queue';
    let _peopleFilter = 'all';
    let _lastAdminOverview = null;
    let _clapActive = false;
    let _selectedBackdrop = 'assets/sprites/rooftop/city_mid.png';
    let _selectedAccent = '#00e5ff';
    let _editingGameId = '';
    let _selectedRatingStars = 0;
    let _ratingTargetGame = '';
    let _approvedCache = {};   // 'community:<gameId>' -> full game object (incl. codeHtml)
    let _statsCache = {};      // gameKey -> { plays, avgRating, ratingCount }

    function _esc(s) {
        return String(s || '').replace(/[&<>"']/g, (ch) => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        })[ch]);
    }

    function _downloadFile(filename, content, mime) {
        const blob = new Blob([content], { type: mime || 'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1200);
    }

    /** Load approved community games + live play/rating stats and refresh the Hub Arcade Grid. */
    async function refreshCommunityCatalog() {
        if (typeof CreatorStudio === 'undefined') return;
        try {
            const [approved, stats] = await Promise.all([
                CreatorStudio.getApprovedGames(),
                CreatorStudio.getAllStats()
            ]);
            _statsCache = stats || {};
            _approvedCache = {};

            // Remove stale dynamic community keys before re-adding
            if (typeof GAME_META !== 'undefined') {
                for (const k of Object.keys(GAME_META)) {
                    if (k.startsWith('community:')) delete GAME_META[k];
                }
                for (const g of (approved || [])) {
                    const key = `community:${g.gameId}`;
                    _approvedCache[key] = g;
                    GAME_META[key] = {
                        title: g.title,
                        ar: 1.3333,
                        target: g.target || 'Community Exergame',
                        banner: g.banner || 'assets/sprites/rooftop/city_mid.png',
                        accent: g.accent || '#a855f7',
                        desc: g.desc || '',
                        controls: Array.isArray(g.controls) && g.controls.length
                            ? g.controls
                            : [{ action: 'Move', short: 'Move', move: g.primaryMove || 'Jump', key: 'SPACE' }],
                        community: true,
                        sandboxed: true,
                        gameId: g.gameId,
                        author: { name: g.authorName || g.authorUsername, handle: g.authorUsername, url: g.authorUrl || '' }
                    };
                    if (typeof GAME_PRIMARY_MOVE !== 'undefined') {
                        GAME_PRIMARY_MOVE[key] = g.primaryMove || 'jump';
                    }
                }
            }
            if (typeof renderGameGrid === 'function') renderGameGrid();
        } catch (err) {
            console.warn('CreatorStudio catalog refresh skipped:', err);
        }
    }

    function getApprovedCommunityGame(key) {
        return _approvedCache[key] || null;
    }

    function getCardStats(key) {
        const clean = String(key || '').replace(/^community:/, '');
        return _statsCache[key] || _statsCache[clean] || null;
    }

    function open(tab) {
        const modal = document.getElementById('creator-studio-modal');
        if (!modal) return;
        modal.classList.add('active');
        switchTab(tab || _activeTab || 'kit');
    }

    function close() {
        const modal = document.getElementById('creator-studio-modal');
        if (modal) modal.classList.remove('active');
        const prev = document.getElementById('cs-sandbox-preview');
        if (prev) prev.srcdoc = '';
    }

    function switchTab(tab) {
        _activeTab = tab;
        document.querySelectorAll('.cs-tab-btn').forEach((b) => {
            b.classList.toggle('active', b.dataset.csTab === tab);
        });
        document.querySelectorAll('.cs-pane').forEach((p) => {
            p.classList.toggle('active', p.id === `cs-pane-${tab}`);
        });
        if (tab === 'kit') renderSpriteKit();
        if (tab === 'upload') renderUploadTab();
        if (tab === 'submissions') renderMySubmissions();
        if (tab === 'admin') renderAdminDashboard();
    }

    // ---- TAB 1: Official 16-Bit Sprite & Theme Kit ----
    function renderSpriteKit() {
        const kit = CreatorStudio.SPRITE_KIT;
        const palEl = document.getElementById('cs-palette-grid');
        if (palEl) {
            palEl.innerHTML = kit.palette.map((c) => `
                <div class="cs-swatch-card">
                    <span class="cs-swatch-chip" style="background:${c.hex}"></span>
                    <div><strong>${_esc(c.name)}</strong><code>${c.hex}</code><small>${_esc(c.usage)}</small></div>
                </div>
            `).join('');
        }
        const bgEl = document.getElementById('cs-backdrops-grid');
        if (bgEl) {
            bgEl.innerHTML = kit.backdrops.map((b) => {
                const active = b.path === _selectedBackdrop ? ' selected' : '';
                return `
                    <button type="button" class="cs-backdrop-card${active}" onclick="CreatorStudioUI.selectBackdrop('${b.path}','${b.accent}')">
                        <img src="${b.path}" alt="${_esc(b.name)}" loading="lazy" />
                        <span>${_esc(b.name)}</span>
                        <code>../${b.path}</code>
                    </button>
                `;
            }).join('');
        }
    }

    function selectBackdrop(path, accent) {
        _selectedBackdrop = path;
        _selectedAccent = accent || '#00e5ff';
        const sel = document.getElementById('cs-banner-select');
        if (sel) sel.value = path;
        renderSpriteKit();
    }

    function _getSelectedMapperSpecs() {
        const checks = document.querySelectorAll('.cs-motion-check:checked');
        const list = [];
        checks.forEach((cb) => {
            const ev = cb.value;
            const spec = CreatorStudio.CANONICAL_MOTIONS.find((m) => m.event === ev);
            if (!spec) return;
            const typeSel = document.querySelector(`.cs-motion-type[data-ev="${ev}"]`);
            const keySel = document.querySelector(`.cs-motion-key[data-ev="${ev}"]`);
            const keyMap = {
                Space: { key: ' ', keyCode: 32 },
                ArrowUp: { key: 'ArrowUp', keyCode: 38 },
                ArrowDown: { key: 'ArrowDown', keyCode: 40 },
                ArrowLeft: { key: 'ArrowLeft', keyCode: 37 },
                ArrowRight: { key: 'ArrowRight', keyCode: 39 },
                KeyF: { key: 'f', keyCode: 70 },
                KeyG: { key: 'g', keyCode: 71 },
                KeyQ: { key: 'q', keyCode: 81 },
                KeyE: { key: 'e', keyCode: 69 },
                KeyA: { key: 'a', keyCode: 65 },
                KeyD: { key: 'd', keyCode: 68 }
            };
            const code = (keySel && keySel.value) || spec.defaultKey;
            const km = keyMap[code] || { key: spec.key, keyCode: spec.keyCode };
            list.push({
                event: spec.event,
                state: spec.state,
                type: (typeSel && typeSel.value) || spec.defaultType,
                code,
                key: km.key,
                keyCode: km.keyCode
            });
        });
        return list;
    }

    function downloadThematicStarter() {
        const title = (document.getElementById('cs-title-input')?.value || '').trim() || 'Neon Pulse Dash';
        const html = CreatorStudio.generateThematicStarter({
            title,
            backdrop: _selectedBackdrop,
            accent: _selectedAccent,
            mappings: _getSelectedMapperSpecs()
        });
        const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'my-exergame';
        _downloadFile(`${slug}.html`, html, 'text/html;charset=utf-8');
    }

    function loadStarterIntoEditor() {
        const titleEl = document.getElementById('cs-title-input');
        if (titleEl && !titleEl.value.trim()) titleEl.value = 'Neon Pulse Dash';
        const descEl = document.getElementById('cs-desc-input');
        if (descEl && !descEl.value.trim()) descEl.value = 'Dodge neon barriers with jumps and squats using FIT-ARCADE official 16-bit Nova sprites.';
        const html = CreatorStudio.generateThematicStarter({
            title: titleEl ? titleEl.value.trim() : 'Neon Pulse Dash',
            backdrop: _selectedBackdrop,
            accent: _selectedAccent,
            mappings: _getSelectedMapperSpecs()
        });
        const ta = document.getElementById('cs-code-input');
        if (ta) ta.value = html;
        switchTab('upload');
        runLivePreCheck();
    }

    // ---- TAB 2: Upload, Visual Motion Mapper & Live Security Pre-Check ----
    function renderUploadTab() {
        const sess = (typeof AuthProfile !== 'undefined') ? AuthProfile.getSession() : null;
        const authBar = document.getElementById('cs-auth-status');
        if (authBar) {
            if (sess && sess.signedIn) {
                authBar.innerHTML = `<span class="cs-auth-ok">Signed in as <strong>${_esc(sess.nickname)}</strong> (@${_esc(sess.username)})</span><span class="cs-mode-tag">${sess.mode === 'sheets' ? 'CLOUD SYNC' : 'LOCAL DEVICE MODE'}</span>`;
            } else {
                authBar.innerHTML = `<span class="cs-auth-warn">Sign in to submit games &amp; track your analytics.</span><button type="button" class="btn-arcade yellow compact" onclick="CreatorStudioUI.promptDeveloperLogin()">SIGN IN / SIGN UP</button>`;
            }
        }

        // Populate banner dropdown once
        const sel = document.getElementById('cs-banner-select');
        if (sel && sel.options.length === 0) {
            sel.innerHTML = CreatorStudio.SPRITE_KIT.backdrops.map((b) =>
                `<option value="${b.path}">${_esc(b.name)}</option>`
            ).join('');
            sel.value = _selectedBackdrop;
        }

        // Populate visual Motion Mapper grid once
        const mapGrid = document.getElementById('cs-motion-mapper');
        if (mapGrid && !mapGrid.dataset.ready) {
            mapGrid.dataset.ready = '1';
            const keys = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyF', 'KeyG', 'KeyQ', 'KeyE', 'KeyA', 'KeyD'];
            mapGrid.innerHTML = CreatorStudio.CANONICAL_MOTIONS.slice(0, 12).map((m) => {
                const checked = (m.event === 'jump' || m.event === 'squat') ? 'checked' : '';
                const opts = keys.map((k) => `<option value="${k}" ${k === m.defaultKey ? 'selected' : ''}>${k}</option>`).join('');
                return `
                    <div class="cs-map-row">
                        <label><input type="checkbox" class="cs-motion-check" value="${m.event}" ${checked}> <span>${_esc(m.label)}</span></label>
                        <select class="cs-motion-type" data-ev="${m.event}">
                            <option value="tap" ${m.defaultType === 'tap' ? 'selected' : ''}>Tap</option>
                            <option value="hold" ${m.defaultType === 'hold' ? 'selected' : ''}>Hold</option>
                        </select>
                        <select class="cs-motion-key" data-ev="${m.event}">${opts}</select>
                    </div>
                `;
            }).join('');
        }
        runLivePreCheck();
    }

    function promptDeveloperLogin() {
        close();
        if (typeof openProfileModal === 'function') openProfileModal('signup');
    }

    function handleFileUpload(inputEl) {
        const file = inputEl && inputEl.files && inputEl.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            const ta = document.getElementById('cs-code-input');
            if (ta) ta.value = String(reader.result || '');
            const titleEl = document.getElementById('cs-title-input');
            if (titleEl && !titleEl.value.trim()) {
                titleEl.value = file.name.replace(/\.html?$/i, '').replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
            }
            runLivePreCheck();
        };
        reader.readAsText(file);
    }

    function injectMotionMap() {
        const ta = document.getElementById('cs-code-input');
        if (!ta) return;
        const specs = _getSelectedMapperSpecs();
        if (!specs.length) return;
        const lines = specs.map((s) => (
            s.type === 'hold'
                ? `    ${s.event}: { type: 'hold', code: '${s.code}', keyCode: ${s.keyCode}, key: '${s.key}', state: '${s.state}' }`
                : `    ${s.event}: { type: 'tap', code: '${s.code}', keyCode: ${s.keyCode}, key: '${s.key}' }`
        )).join(',\n');
        const block = `window.MOTION_MAP = {\n${lines}\n  };`;
        if (!ta.value.trim()) {
            loadStarterIntoEditor();
            return;
        }
        if (/window\.MOTION_MAP\s*=\s*\{[\s\S]*?\};/.test(ta.value)) {
            ta.value = ta.value.replace(/window\.MOTION_MAP\s*=\s*\{[\s\S]*?\};/, block);
        } else if (/<head[^>]*>/i.test(ta.value)) {
            ta.value = ta.value.replace(/<head[^>]*>/i, (m) => `${m}\n<script>\n  ${block}\n</script>\n<script src="../js/motion-bridge.js"></script>\n`);
        } else {
            ta.value = `<script>\n  ${block}\n</script>\n<script src="../js/motion-bridge.js"></script>\n` + ta.value;
        }
        runLivePreCheck();
    }

    function runLivePreCheck() {
        const ta = document.getElementById('cs-code-input');
        const box = document.getElementById('cs-precheck-box');
        if (!box) return null;
        const html = (ta && ta.value) || '';
        if (!html.trim()) {
            box.className = 'cs-precheck-box';
            box.innerHTML = 'Upload an <code>.html</code> file or click <strong>LOAD THEMATIC STARTER</strong> to run the live compatibility &amp; security check.';
            return null;
        }
        const res = CreatorStudio.auditSubmissionHtml(html);
        if (res.ok) {
            box.className = 'cs-precheck-box pass';
            box.innerHTML = `<strong>✓ COMPATIBILITY &amp; SECURITY CHECK PASSED</strong> — Detected ${res.mapKeys.length} motion(s): <code>${res.mapKeys.join(', ')}</code> · ${(res.charLen / 1024).toFixed(1)} KB (max 46.8 KB).`;
        } else {
            box.className = 'cs-precheck-box fail';
            box.innerHTML = `<strong>✕ ${res.errors.length} ISSUE(S) MUST BE FIXED BEFORE SUBMIT:</strong><ul>${res.errors.map((e) => `<li>${_esc(e)}</li>`).join('')}</ul>`;
        }
        return res;
    }

    function testInSandbox(customHtml) {
        const html = customHtml || (document.getElementById('cs-code-input')?.value || '');
        const check = CreatorStudio.auditSubmissionHtml(html);
        if (!check.ok) {
            runLivePreCheck();
            return;
        }
        const wrap = document.getElementById('cs-preview-wrap');
        const fr = document.getElementById('cs-sandbox-preview');
        if (!wrap || !fr) return;
        wrap.style.display = 'block';
        fr.setAttribute('sandbox', 'allow-scripts');
        fr.srcdoc = CreatorStudio.prepareSandboxedHtml(html);
        wrap.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    async function submitFromEditor() {
        const msgEl = document.getElementById('cs-submit-msg');
        const setMsg = (txt, err) => {
            if (!msgEl) return;
            msgEl.innerText = txt;
            msgEl.style.color = err ? 'var(--accent-crimson)' : 'var(--accent-emerald)';
        };
        const sess = (typeof AuthProfile !== 'undefined') ? AuthProfile.getSession() : null;
        if (!sess || !sess.signedIn) {
            setMsg('Please sign in first using the SIGN IN / SIGN UP button above.', true);
            return;
        }
        const codeHtml = document.getElementById('cs-code-input')?.value || '';
        const title = document.getElementById('cs-title-input')?.value || '';
        const desc = document.getElementById('cs-desc-input')?.value || '';
        const target = document.getElementById('cs-target-input')?.value || 'Community Exergame';
        const banner = document.getElementById('cs-banner-select')?.value || _selectedBackdrop;
        const authorUrl = document.getElementById('cs-author-url-input')?.value || '';

        const res = await CreatorStudio.submitGame({
            gameId: _editingGameId || undefined,
            authorUsername: sess.username,
            authorName: sess.nickname,
            authorUrl,
            title,
            desc,
            target,
            banner,
            accent: '#a855f7',
            codeHtml
        });
        if (!res.ok) {
            setMsg(res.error || 'Submission failed.', true);
            runLivePreCheck();
            return;
        }
        _editingGameId = '';
        setMsg(`Submitted "${res.game.title}" (${res.game.gameId}) — Status: PENDING REVIEW!`, false);
        if (typeof Engagement !== 'undefined') {
            Engagement.showToast('GAME SUBMITTED FOR REVIEW', `${res.game.title} (${res.game.gameId})`, '🚀');
        }
        setTimeout(() => switchTab('submissions'), 700);
    }

    // ---- TAB 3: My Submissions & Analytics ----
    async function renderMySubmissions() {
        const host = document.getElementById('cs-my-submissions-list');
        if (!host) return;
        const sess = (typeof AuthProfile !== 'undefined') ? AuthProfile.getSession() : null;
        if (!sess || !sess.signedIn) {
            host.innerHTML = `<div class="cs-empty-note">Sign in to view your submitted games, approval status, play counts, and player ratings. <br><br><button type="button" class="btn-arcade yellow compact" onclick="CreatorStudioUI.promptDeveloperLogin()">SIGN IN / SIGN UP</button></div>`;
            return;
        }
        host.innerHTML = '<div class="cs-empty-note">Loading your submissions...</div>';
        const list = await CreatorStudio.getMySubmissions(sess.username);
        if (!list.length) {
            host.innerHTML = `<div class="cs-empty-note">You haven't submitted a game yet. Head to <strong>SPRITE &amp; THEME KIT</strong> or <strong>UPLOAD &amp; MOTION MAP</strong> to submit your first exergame!</div>`;
            return;
        }
        host.innerHTML = list.map((g) => {
            const stClass = g.status === 'approved' ? 'approved' : (g.status === 'changes_requested' ? 'changes' : 'pending');
            const stLabel = g.status === 'approved' ? 'APPROVED & LIVE' : (g.status === 'changes_requested' ? 'CHANGES REQUESTED' : 'PENDING REVIEW');
            const ratingTxt = g.ratingCount > 0 ? `★ ${g.avgRating.toFixed(1)} (${g.ratingCount})` : 'No ratings yet';
            return `
                <div class="cs-sub-card">
                    <div class="cs-sub-top">
                        <div>
                            <h4>${_esc(g.title)} <span class="cs-gid">${_esc(g.gameId)}</span></h4>
                            <p>${_esc(g.desc)}</p>
                        </div>
                        <span class="cs-status-pill ${stClass}">${stLabel}</span>
                    </div>
                    <div class="cs-sub-metrics">
                        <span>▶ <strong>${g.plays || 0}</strong> Plays</span>
                        <span>${ratingTxt}</span>
                        <span>Updated ${String(g.updatedAt || '').slice(0, 10)}</span>
                    </div>
                    ${g.reviewNotes ? `<div class="cs-review-note"><strong>Maintainer Note:</strong> ${_esc(g.reviewNotes)}</div>` : ''}
                    <div class="cs-sub-actions">
                        <button type="button" class="btn-ghost compact-btn" onclick="CreatorStudioUI.editSubmission('${_esc(g.gameId)}')">EDIT &amp; RESUBMIT</button>
                        ${g.status === 'approved' ? `<button type="button" class="btn-arcade yellow compact" onclick="CreatorStudioUI.playApproved('${_esc(g.gameId)}')">PLAY LIVE</button>` : ''}
                    </div>
                </div>
            `;
        }).join('');
    }

    async function editSubmission(gameId) {
        const sess = (typeof AuthProfile !== 'undefined') ? AuthProfile.getSession() : null;
        if (!sess) return;
        const list = await CreatorStudio.getMySubmissions(sess.username);
        const g = list.find((x) => x.gameId === gameId);
        if (!g) return;
        _editingGameId = g.gameId;
        const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
        setVal('cs-title-input', g.title);
        setVal('cs-desc-input', g.desc);
        setVal('cs-target-input', g.target);
        setVal('cs-author-url-input', g.authorUrl);
        setVal('cs-code-input', g.codeHtml);
        switchTab('upload');
    }

    function playApproved(gameId) {
        close();
        if (typeof launchGameWithBriefing === 'function') launchGameWithBriefing(`community:${gameId}`);
        else if (typeof launchMVP === 'function') launchMVP(`community:${gameId}`);
    }

    // ---- TAB 4: Admin Dashboard (Review Queue + People & Study A + Overall & Per-Game Performance) ----
    function switchAdminSub(sub) {
        _adminSub = sub || 'queue';
        document.querySelectorAll('[data-admin-sub]').forEach((b) => {
            b.classList.toggle('active', b.dataset.adminSub === _adminSub);
        });
        document.querySelectorAll('.cs-admin-sub').forEach((p) => {
            p.classList.toggle('active', p.id === `cs-admin-sub-${_adminSub}`);
        });
        if (_lastAdminOverview) {
            if (_adminSub === 'people') _renderAdminPeople(_lastAdminOverview.people);
            if (_adminSub === 'perf') _renderAdminPerf(_lastAdminOverview);
        }
    }

    function setPeopleFilter(role) {
        _peopleFilter = role || 'all';
        document.querySelectorAll('[data-people-filter]').forEach((b) => {
            b.classList.toggle('active', b.dataset.peopleFilter === _peopleFilter);
        });
        if (_lastAdminOverview) _renderAdminPeople(_lastAdminOverview.people);
    }

    async function renderAdminDashboard() {
        const token = document.getElementById('cs-admin-token')?.value || '';
        const listHost = document.getElementById('cs-admin-list');
        if (listHost) listHost.innerHTML = '<div class="cs-empty-note">Loading admin data...</div>';
        try {
            const ov = await CreatorStudio.getAdminOverview(token);
            _lastAdminOverview = ov;
            _renderAdminReviewList(ov.communityGames || []);
            _renderAdminPeople(ov.people || []);
            _renderAdminPerf(ov);
        } catch (err) {
            const msg = `<div class="cs-empty-note" style="color:var(--accent-crimson)">${_esc((err && err.message) || 'Enter valid Admin Token to unlock cloud analytics.')}</div>`;
            if (listHost) listHost.innerHTML = msg;
            const pt = document.getElementById('cs-admin-people-table');
            if (pt) pt.innerHTML = msg;
            const gt = document.getElementById('cs-admin-games-table');
            if (gt) gt.innerHTML = msg;
        }
    }

    function _renderAdminReviewList(list) {
        const host = document.getElementById('cs-admin-list');
        if (!host) return;
        if (!list.length) {
            host.innerHTML = '<div class="cs-empty-note">No community submissions in the review queue yet.</div>';
            return;
        }
        window.__csAdminGames = list;
        host.innerHTML = list.map((g, idx) => {
            const scan = CreatorStudio.auditSubmissionHtml(g.codeHtml);
            const scanBadge = scan.ok
                ? `<span class="cs-scan-pass">SECURITY SCAN PASS (${scan.mapKeys.length} moves)</span>`
                : `<span class="cs-scan-fail">SCAN FAILED (${scan.errors.length})</span>`;
            const stClass = g.status === 'approved' ? 'approved' : (g.status === 'changes_requested' ? 'changes' : 'pending');
            return `
                <div class="cs-sub-card">
                    <div class="cs-sub-top">
                        <div>
                            <h4>${_esc(g.title)} <span class="cs-gid">by @${_esc(g.authorUsername)}</span></h4>
                            <p>${_esc(g.desc)}</p>
                            <div style="margin-top:0.35rem">${scanBadge}</div>
                        </div>
                        <span class="cs-status-pill ${stClass}">${_esc(g.status.toUpperCase())}</span>
                    </div>
                    <input type="text" id="cs-note-${idx}" class="neon-number full" style="margin:0.5rem 0;text-align:left" placeholder="Optional review note to developer..." value="${_esc(g.reviewNotes || '')}" />
                    <div class="cs-sub-actions">
                        <button type="button" class="btn-ghost compact-btn" onclick="CreatorStudioUI.adminPreview(${idx})">TEST IN SANDBOX</button>
                        <button type="button" class="btn-arcade yellow compact" onclick="CreatorStudioUI.adminDecide('${_esc(g.gameId)}','approved',${idx})">APPROVE &amp; PUBLISH</button>
                        <button type="button" class="btn-ghost danger compact-btn" onclick="CreatorStudioUI.adminDecide('${_esc(g.gameId)}','changes_requested',${idx})">REQUEST CHANGES</button>
                        <button type="button" class="btn-ghost compact-btn" onclick="CreatorStudioUI.exportForGit(${idx})">EXPORT .HTML</button>
                    </div>
                </div>
            `;
        }).join('');
    }

    function _renderAdminPeople(people) {
        const host = document.getElementById('cs-admin-people-table');
        if (!host) return;
        const rows = (people || []).filter((p) => {
            if (_peopleFilter === 'developer') return (p.roles || []).includes('developer');
            if (_peopleFilter === 'study_a') return (p.roles || []).includes('study_a');
            if (_peopleFilter === 'open_research') return (p.roles || []).includes('open_research');
            return true;
        });
        if (!rows.length) {
            host.innerHTML = '<div class="cs-empty-note">No matching individuals recorded yet.</div>';
            return;
        }
        host.innerHTML = `
            <table class="cs-data-table">
                <thead>
                    <tr>
                        <th>Individual</th>
                        <th>Study ID / Consent</th>
                        <th>Role</th>
                        <th>Sessions</th>
                        <th>Reps / Kcal</th>
                        <th>Avg / Peak HR</th>
                        <th>LVL / XP</th>
                        <th>Games (Appr/Sub)</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows.map((p) => {
                        const badges = (p.roles || []).map((r) => {
                            const lbl = r === 'study_a' ? 'STUDY A' : (r === 'open_research' ? 'OPEN RESEARCH' : r.toUpperCase());
                            return `<span class="cs-role-pill ${r}">${lbl}</span>`;
                        }).join(' ');
                        const hr = p.avgHR > 0 ? `${p.avgHR} / ${p.peakHR || p.avgHR}` : '--';
                        const consentMark = p.consentAcceptedAt ? ` <span title="Consent recorded ${String(p.consentAcceptedAt).slice(0, 10)}" style="color:var(--accent-emerald)">✓</span>` : '';
                        return `
                            <tr>
                                <td><strong>${_esc(p.nickname)}</strong><br><small>@${_esc(p.username || p.playerId)}</small></td>
                                <td><code>${_esc(p.participantId || '—')}</code>${consentMark}</td>
                                <td>${badges}</td>
                                <td>${p.sessions || 0}</td>
                                <td>${p.reps || 0} / ${p.kcal || 0}</td>
                                <td>${hr}</td>
                                <td>L${p.level || 1} (${p.xp || 0})</td>
                                <td>${p.gamesApproved || 0} / ${p.gamesSubmitted || 0}</td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        `;
    }

    function _renderAdminPerf(ov) {
        const s = (ov && ov.summary) || {};
        const kpiHost = document.getElementById('cs-admin-kpis');
        if (kpiHost) {
            kpiHost.innerHTML = `
                <div class="cs-kpi-card"><span>TOTAL USERS</span><strong>${s.totalUsers || 0}</strong></div>
                <div class="cs-kpi-card"><span>DEVELOPERS</span><strong>${s.developers || 0}</strong></div>
                <div class="cs-kpi-card"><span>STUDY A / OPEN</span><strong>${s.studyAParticipants || 0} / ${s.openResearchParticipants || 0}</strong></div>
                <div class="cs-kpi-card"><span>SESSIONS / REPS</span><strong>${s.totalSessions || 0} / ${s.totalReps || 0}</strong></div>
                <div class="cs-kpi-card"><span>OVERALL AVG ★</span><strong>${s.totalRatings > 0 ? s.overallAvgRating.toFixed(1) + '★' : '--'}</strong></div>
                <div class="cs-kpi-card"><span>HANDS-FREE RATED</span><strong>${s.totalRatings > 0 ? s.handsFreeRatingPct + '%' : '--'}</strong></div>
            `;
        }
        const gHost = document.getElementById('cs-admin-games-table');
        if (!gHost) return;
        const games = (ov && ov.games) || [];
        if (!games.length) {
            gHost.innerHTML = '<div class="cs-empty-note">No game telemetry recorded yet.</div>';
            return;
        }
        gHost.innerHTML = `
            <table class="cs-data-table">
                <thead>
                    <tr>
                        <th>Game</th>
                        <th>Creator</th>
                        <th>Plays</th>
                        <th>Avg Rating</th>
                        <th>Ratings</th>
                        <th>Hands-Free</th>
                        <th>Top Score</th>
                    </tr>
                </thead>
                <tbody>
                    ${games.map((g) => `
                        <tr>
                            <td><strong>${_esc(g.title)}</strong>${g.community ? ' <span class="cs-role-pill developer">COMM</span>' : ''}</td>
                            <td>${_esc(g.author)}</td>
                            <td>${g.plays || 0}</td>
                            <td>${g.ratingCount > 0 ? '★ ' + Number(g.avgRating).toFixed(1) : '—'}</td>
                            <td>${g.ratingCount || 0}</td>
                            <td>${g.handsFreeRatings || 0}</td>
                            <td>${g.topScore ? Number(g.topScore).toLocaleString() : '—'}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
    }

    function exportPeopleCSV() {
        if (!_lastAdminOverview) return;
        _downloadFile(`fitarcade-people-studyA-${Date.now()}.csv`, CreatorStudio.adminPeopleToCSV(_lastAdminOverview.people), 'text/csv;charset=utf-8');
    }

    function exportGamesCSV() {
        if (!_lastAdminOverview) return;
        _downloadFile(`fitarcade-games-performance-${Date.now()}.csv`, CreatorStudio.adminGamesToCSV(_lastAdminOverview.games), 'text/csv;charset=utf-8');
    }

    async function renderAdminQueue() { return renderAdminDashboard(); }

    function adminPreview(idx) {
        const g = window.__csAdminGames && window.__csAdminGames[idx];
        if (!g) return;
        const wrap = document.getElementById('cs-admin-preview-wrap');
        const fr = document.getElementById('cs-admin-sandbox');
        if (!wrap || !fr) return;
        wrap.style.display = 'block';
        fr.setAttribute('sandbox', 'allow-scripts');
        fr.srcdoc = CreatorStudio.prepareSandboxedHtml(g.codeHtml);
    }

    async function adminDecide(gameId, status, idx) {
        const token = document.getElementById('cs-admin-token')?.value || '';
        const note = document.getElementById(`cs-note-${idx}`)?.value || '';
        const res = await CreatorStudio.reviewGame(gameId, status, note, token);
        if (!res.ok) {
            alert(res.error || 'Review update failed.');
            return;
        }
        await refreshCommunityCatalog();
        await renderAdminDashboard();
        if (typeof Engagement !== 'undefined') {
            Engagement.showToast(
                status === 'approved' ? 'COMMUNITY GAME APPROVED & LIVE!' : 'REVIEW STATUS UPDATED',
                `${gameId} → ${status.toUpperCase()}`,
                status === 'approved' ? '✅' : '📝'
            );
        }
    }

    function exportForGit(idx) {
        const g = window.__csAdminGames && window.__csAdminGames[idx];
        if (!g) return;
        const slug = String(g.title || 'community-game').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'community-game';
        _downloadFile(`${slug}.html`, g.codeHtml, 'text/html;charset=utf-8');
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(CreatorStudio.buildRegistrySnippet(g)).catch(() => {});
        }
    }

    // ---- Post-Game Hands-Free (Clap / Gesture) & Click 1-5 Star Rating Widget ----
    function stopHandsFreeRating() {
        _clapActive = false;
        if (typeof HandsFreeFeedback !== 'undefined') HandsFreeFeedback.stop();
        const btn = document.getElementById('btn-enable-clap-rating');
        if (btn) { btn.innerText = '👏 CLAP 1–5× TO RATE'; btn.classList.remove('active-mic'); }
    }

    function setupSummaryRating(gameKey, gameTitle) {
        stopHandsFreeRating();
        const box = document.getElementById('summary-rating-box');
        if (!box) return;
        _ratingTargetGame = gameKey || '';
        _selectedRatingStars = 3;
        if (!gameKey) { box.style.display = 'none'; return; }
        box.style.display = 'block';
        const heading = document.getElementById('summary-rating-title');
        if (heading) heading.innerText = `RATE YOUR EXPERIENCE: ${String(gameTitle || gameKey).toUpperCase()}`;
        const status = document.getElementById('summary-rating-status');
        if (status) status.innerText = '';
        const inp = document.getElementById('summary-rating-comment');
        if (inp) inp.value = '';
        selectRatingStar(3);

        // Immediately listen for zero-touch Body Gestures via MotionBus
        if (typeof HandsFreeFeedback !== 'undefined') {
            HandsFreeFeedback.startGestureMode({
                onSelect: (stars, method) => {
                    selectRatingStar(stars);
                    const st = document.getElementById('summary-rating-status');
                    if (st) st.innerText = `${method === 'clap' ? '👏' : '🙌'} ${stars}★ selected — ${method === 'clap' ? 'pause 2s to auto-submit!' : 'Raise Arms / Jump to confirm!'}`;
                },
                onConfirm: (stars, method) => {
                    selectRatingStar(stars);
                    submitSummaryRating(method);
                }
            });
        }
    }

    async function toggleClapRating() {
        const btn = document.getElementById('btn-enable-clap-rating');
        const st = document.getElementById('summary-rating-status');
        if (_clapActive) {
            stopHandsFreeRating();
            return;
        }
        if (typeof HandsFreeFeedback === 'undefined') return;
        const r = await HandsFreeFeedback.enableClapListening({
            onSelect: (stars) => {
                selectRatingStar(stars);
                if (st) st.innerText = `👏 Heard ${stars} clap${stars === 1 ? '' : 's'} (${stars}★) — pause 2.2s to auto-submit!`;
            },
            onConfirm: (stars) => {
                selectRatingStar(stars);
                submitSummaryRating('clap');
            }
        });
        if (r.ok) {
            _clapActive = true;
            if (btn) { btn.innerText = '🎙️ LISTENING (CLAP 1–5×)'; btn.classList.add('active-mic'); }
            if (st) st.innerText = '👏 Microphone live — clap 1 to 5 times, then pause 2 seconds to auto-submit!';
        } else {
            if (st) st.innerText = `Mic unavailable (${r.error}) — use Body Gestures or click stars.`;
        }
    }

    function selectRatingStar(n) {
        _selectedRatingStars = n;
        document.querySelectorAll('#summary-rating-stars .star-btn').forEach((btn) => {
            const v = Number(btn.dataset.star) || 0;
            btn.classList.toggle('active', v <= n);
        });
    }

    async function submitSummaryRating(inputMethod) {
        const method = inputMethod || 'click';
        const status = document.getElementById('summary-rating-status');
        if (!_ratingTargetGame || _selectedRatingStars < 1) {
            if (status) status.innerText = 'Select 1 to 5 stars first.';
            return;
        }
        stopHandsFreeRating();
        const comment = document.getElementById('summary-rating-comment')?.value || '';
        const sess = (typeof AuthProfile !== 'undefined') ? AuthProfile.getSession() : null;
        const res = await CreatorStudio.rateGame(_ratingTargetGame, _selectedRatingStars, comment, {
            playerId: sess ? sess.playerId : '',
            nickname: sess ? sess.nickname : 'PLAYER',
            playMode: window.KEYBOARD_MODE ? 'keyboard' : 'exergame',
            inputMethod: method
        });
        if (res.ok) {
            if (typeof audio !== 'undefined' && typeof audio.playSuccess === 'function') audio.playSuccess();
            const via = method === 'clap' ? ' via Claps 👏' : (method === 'gesture' ? ' via Body Gesture 🙌' : '');
            if (status) status.innerText = `Submitted ${_selectedRatingStars}★${via}! (Avg ${res.stats.avgRating.toFixed(1)}★ from ${res.stats.ratingCount} rating${res.stats.ratingCount === 1 ? '' : 's'})`;
            await refreshCommunityCatalog();
        }
    }

    const CreatorStudioUI = {
        open,
        close,
        switchTab,
        switchAdminSub,
        setPeopleFilter,
        refreshCommunityCatalog,
        getApprovedCommunityGame,
        getCardStats,
        selectBackdrop,
        downloadThematicStarter,
        loadStarterIntoEditor,
        promptDeveloperLogin,
        handleFileUpload,
        injectMotionMap,
        runLivePreCheck,
        testInSandbox,
        submitFromEditor,
        editSubmission,
        playApproved,
        renderAdminDashboard,
        renderAdminQueue,
        adminPreview,
        adminDecide,
        exportForGit,
        exportPeopleCSV,
        exportGamesCSV,
        setupSummaryRating,
        stopHandsFreeRating,
        toggleClapRating,
        selectRatingStar,
        submitSummaryRating
    };

    root.CreatorStudioUI = CreatorStudioUI;
    root.openCreatorStudio = (tab) => CreatorStudioUI.open(tab);
    root.openSubmitGameModal = () => CreatorStudioUI.open('upload');

    if (typeof window !== 'undefined') {
        window.addEventListener('DOMContentLoaded', () => {
            refreshCommunityCatalog();
        });
    }
})(typeof window !== 'undefined' ? window : globalThis);
