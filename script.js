// Firebase setup (compat SDK keeps the original wallet's onclick handlers working).
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyB5R1Y0Qkvn8EFAVfl39pPUy4JTmOpsx-A",
  authDomain: "trust-wallet-ef28e.firebaseapp.com",
  projectId: "trust-wallet-ef28e",
  storageBucket: "trust-wallet-ef28e.firebasestorage.app",
  messagingSenderId: "177783293047",
  appId: "1:177783293047:web:88799f2ed7b8b5e83cb272",
  measurementId: "G-PH26TGXDZW"
};
let firebaseReady = false;
let walletDb = null;
let walletAuth = null;
function loadFirebaseCompat() {
  const urls = [
    'https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js',
    'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js',
    'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js'
  ];
  return urls.reduce((p, url) => p.then(() => new Promise((resolve, reject) => {
    const s = document.createElement('script'); s.src = url;
    s.onload = resolve; s.onerror = () => reject(new Error('Could not load Firebase SDK'));
    document.head.appendChild(s);
  })), Promise.resolve()).then(() => {
    if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
    walletDb = firebase.firestore(); walletAuth = firebase.auth(); firebaseReady = true;
  });
}
const firebaseLoadPromise = loadFirebaseCompat().catch(err => {
  console.error(err); showToast('Firebase could not load. Check your connection.');
});


    const STORAGE_KEY = 'trust_wallet_local_v2';

    const INITIAL_TOKENS = [
      ['BTC', 'Bitcoin', '#f7931a', 68400, 0.12],
      ['ETH', 'Ethereum', '#627eea', 3420, 1.8],
      ['USDT', 'Tether USD', '#26a17b', 1.0, 2500],
      ['USDC', 'USD Coin', '#2775ca', 1.0, 1800],
      ['BNB', 'BNB', '#f3ba2f', 590, 4.2],
      ['SOL', 'Solana', '#9945ff', 175, 18],
      ['XRP', 'XRP', '#23292f', 1.45, 1200],
      ['TRX', 'TRON', '#ef0027', 0.24, 4000],
      ['DOGE', 'Dogecoin', '#c2a633', 0.36, 3500],
      ['TON', 'Toncoin', '#0098ea', 5.6, 150],
      ['ADA', 'Cardano', '#0033ad', 0.88, 2000],
      ['SHIB', 'Shiba Inu', '#ffa409', 0.000024, 15000000],
      ['LINK', 'Chainlink', '#375bd2', 18.4, 90],
      ['AVAX', 'Avalanche', '#e84142', 39.2, 45],
      ['DOT', 'Polkadot', '#e6007a', 7.9, 140],
      ['LTC', 'Litecoin', '#345d9d', 94.5, 12],
      ['BCH', 'Bitcoin Cash', '#8dc351', 445, 3],
      ['DAI', 'Dai', '#f5ac37', 1.0, 900],
      ['PEPE', 'Pepe', '#4c9f38', 0.000018, 20000000],
      ['SUI', 'Sui', '#4da2ff', 3.4, 400]
    ];

    const STABLES = new Set(['USDT', 'USDC', 'DAI']);

    function defaultState() {
      const tokens = {};
      for (const [symbol, name, color, price, balance] of INITIAL_TOKENS) {
        tokens[symbol] = { symbol, name, color, price, change24h: Number((Math.random() * 6 - 2).toFixed(2)), balance };
      }
      return {
        tab: 'home',
        tokens,
        watchlist: ['BTC', 'BNB', 'SOL', 'ETH'],
        stakedUsdt: 500,
        connection: null,
        history: [
          { type: 'Receive', token: 'USDT', amount: 500, usd: 500, status: 'Completed', dir: '+', time: new Date().toLocaleString() }
        ]
      };
    }

    let state = loadState();
    let bsMode = 'buy';
    let bsToken = 'BTC';
    let bsAmountStr = '0';
    let bsMethod = 'Card';
    let sendToken = 'BTC';
    let sendAmountStr = '0';
    let pickerTarget = 'bs';
    let searchQuery = '';

    function loadState() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return defaultState();
        const parsed = JSON.parse(raw);
        return { ...defaultState(), ...parsed, tokens: { ...defaultState().tokens, ...(parsed.tokens || {}) } };
      } catch {
        return defaultState();
      }
    }

    function saveState() {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }

    function showToast(msg) {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.classList.add('show');
      clearTimeout(showToast._t);
      showToast._t = setTimeout(() => el.classList.remove('show'), 2200);
    }

    function totalBalanceUsd() {
      let sum = state.stakedUsdt || 0;
      for (const t of Object.values(state.tokens)) sum += t.balance * t.price;
      return sum;
    }

    function fmtMoney(n) {
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: n < 1 && n > 0 ? 6 : 2 }).format(n);
    }

    function setTab(tab) {
      state.tab = tab;
      saveState();
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
      render();
    }

    function openOverlay(id) {
      populateSelects();
      document.getElementById(id).classList.add('open');
      if (id === 'historyOverlay') renderHistory();
      if (id === 'swapOverlay') updateSwapPreview();
      if (id === 'buySellOverlay') renderBuySellUI();
      if (id === 'sendOverlay') renderSendUI();
    }

    function closeOverlay(id) {
      document.getElementById(id).classList.remove('open');
    }

    function populateSelects() {
      const opts = Object.values(state.tokens).map(t => `<option value="${t.symbol}">${t.symbol} — ${t.name}</option>`).join('');
      for (const id of ['swapFrom', 'swapTo']) {
        const el = document.getElementById(id);
        const prev = el.value;
        el.innerHTML = opts;
        if (prev && state.tokens[prev]) el.value = prev;
      }
      if (document.getElementById('swapFrom').value === document.getElementById('swapTo').value) {
        document.getElementById('swapTo').value = 'ETH';
      }
    }

    function render() {
      document.getElementById('connStatusText').textContent = state.connection ? `Connected: ${state.connection.name}` : 'Not connected';
      const c = document.getElementById('mainContent');
      if (state.tab === 'home') c.innerHTML = renderHome();
      else if (state.tab === 'markets') c.innerHTML = renderMarkets();
      else if (state.tab === 'earn') c.innerHTML = renderEarn();
      else c.innerHTML = renderSearch();

      // Show the saved public address on the Home dashboard.
      const addressCard = document.getElementById('connectedAddressCard');
      if (addressCard) addressCard.innerHTML = state.connection
        ? `<div class="section-title">Connected wallet address</div>
           <div class="card">
             <div style="font-weight:700;margin-bottom:6px;">${escapeHtml(state.connection.name)}</div>
             <div class="muted" style="word-break:break-all;line-height:1.5;">${escapeHtml(state.connection.addr)}</div>
             <button class="btn secondary" style="margin-top:10px;padding:10px;" onclick="copyText(state.connection.addr)">Copy address</button>
           </div>`
        : '';
    }

    function escapeHtml(value) {
      return String(value).replace(/[&<>"']/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      })[ch]);
    }

    function renderHome() {
      const levs = { BTC: '40x', ETH: '25x', SOL: '50x' };
      return `
        <div class="balance-box">
          <div class="muted">Total Balance</div>
          <div class="balance-main tabular">${fmtMoney(totalBalanceUsd())}</div>
        </div>

        <div class="promo-card" onclick="openOverlay('swapOverlay')">
          <span>0% swap fees on selected stables</span>
          <span style="opacity:.8;">→</span>
        </div>

        <div id="connectedAddressCard"></div>

        <div class="actions">
          <button class="action-btn primary" onclick="openOverlay('sendOverlay')">Send</button>
          <button class="action-btn" onclick="openOverlay('receiveOverlay')">Receive</button>
          <button class="action-btn" onclick="openOverlay('swapOverlay')">Swap</button>
          <button class="action-btn" onclick="openOverlay('buySellOverlay')">Buy</button>
          <button class="action-btn connect" onclick="openOverlay('connectOverlay')">Connect</button>
        </div>

        <div class="section-title">Perpetuals</div>
        <div class="perp-grid">
          ${['BTC', 'ETH', 'SOL'].map(sym => `
            <div class="perp-card" onclick="paperPerp('${sym}', 'Long')">
              <div style="font-weight:700;font-size:13px;">${sym} <span class="muted">${levs[sym]}</span></div>
              <div class="tabular" style="font-size:12px;margin-top:4px;">${fmtMoney(state.tokens[sym].price)}</div>
            </div>
          `).join('')}
        </div>

        <div class="section-title">Gacha Packs</div>
        <div class="gacha-grid">
          ${[['Starter', 25], ['Trainer', 50], ['Elite', 100]].map(([n, p]) => `
            <div class="gacha-card" onclick="openGacha('${n}', ${p})">
              <div style="font-weight:700;font-size:12px;">${n}</div>
              <div class="muted tabular" style="margin-top:2px;">$${p}</div>
            </div>
          `).join('')}
        </div>

        <div class="section-title">Watchlist</div>
        <div class="card">
          ${state.watchlist.map(sym => {
            const t = state.tokens[sym];
            return `<div class="token-row">
              <div class="token-left">
                <div class="token-badge" style="background:${t.color}">${sym.slice(0, 3)}</div>
                <div>
                  <div style="font-weight:600;">${t.name}</div>
                  <div class="muted tabular">${fmtMoney(t.price)}</div>
                </div>
              </div>
              <div class="tabular ${t.change24h >= 0 ? 'pos' : 'neg'}">${t.change24h >= 0 ? '+' : ''}${t.change24h}%</div>
            </div>`;
          }).join('')}
        </div>

        <div class="section-title">Portfolio (${Object.keys(state.tokens).length})</div>
        <div class="card">
          ${Object.values(state.tokens).map(t => `
            <div class="token-row" onclick="bsToken='${t.symbol}';openOverlay('buySellOverlay');">
              <div class="token-left">
                <div class="token-badge" style="background:${t.color}">${t.symbol.slice(0, 3)}</div>
                <div>
                  <div style="font-weight:600;">${t.symbol}</div>
                  <div class="muted tabular">${t.balance}</div>
                </div>
              </div>
              <div style="text-align:right;" class="tabular">
                <div>${fmtMoney(t.balance * t.price)}</div>
                <div class="muted">${fmtMoney(t.price)}</div>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    }

    function renderMarkets() {
      return `
        <div class="section-title">All 20 Markets</div>
        <div class="card">
          ${Object.values(state.tokens).map(t => `
            <div class="token-row">
              <div class="token-left">
                <input type="checkbox" ${state.watchlist.includes(t.symbol) ? 'checked' : ''} onchange="toggleWatch('${t.symbol}')" />
                <div>
                  <div style="font-weight:600;">${t.name} (${t.symbol})</div>
                  <div class="muted tabular">${fmtMoney(t.price)}</div>
                </div>
              </div>
              <div class="tabular ${t.change24h >= 0 ? 'pos' : 'neg'}">${t.change24h >= 0 ? '+' : ''}${t.change24h}%</div>
            </div>
          `).join('')}
        </div>
      `;
    }

    function renderEarn() {
      return `
        <div class="section-title">Earn</div>
        <div class="card">
          <div style="font-weight:700;font-size:16px;">USDT Flexible</div>
          <div class="pos" style="font-size:13px;margin:4px 0 10px;">4.20% APY</div>
          <div class="muted tabular" style="margin-bottom:10px;">Staked: ${state.stakedUsdt.toFixed(2)} USDT • Available: ${state.tokens.USDT.balance.toFixed(2)} USDT</div>
          <input class="input tabular" id="stakeInput" type="number" step="any" placeholder="Amount in USDT" />
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <button class="btn teal" onclick="stakeAction('Stake')">Stake</button>
            <button class="btn secondary" onclick="stakeAction('Unstake')">Unstake</button>
          </div>
        </div>
      `;
    }

    function renderSearch() {
      const q = searchQuery.toLowerCase();
      const matches = Object.values(state.tokens).filter(t => t.symbol.toLowerCase().includes(q) || t.name.toLowerCase().includes(q));
      return `
        <div class="section-title">Search</div>
        <input class="input" value="${searchQuery}" placeholder="Search tokens..." oninput="searchQuery=this.value;render();" />
        <div class="card">
          ${matches.map(t => `<div class="token-row"><div><strong>${t.symbol}</strong> <span class="muted">${t.name}</span></div><div class="tabular">${fmtMoney(t.price)}</div></div>`).join('')}
        </div>
      `;
    }

    function toggleWatch(sym) {
      if (state.watchlist.includes(sym)) state.watchlist = state.watchlist.filter(s => s !== sym);
      else state.watchlist.push(sym);
      saveState();
      showToast(`${sym} watchlist updated`);
    }

    // Buy / Sell Logic (Processing-only, never modifies balances)
    function setBuySellMode(mode) {
      bsMode = mode;
      bsMethod = mode === 'buy' ? 'Card' : 'Cash Balance';
      renderBuySellUI();
    }

    function renderBuySellUI() {
      document.getElementById('modeBuyBtn').classList.toggle('active', bsMode === 'buy');
      document.getElementById('modeSellBtn').classList.toggle('active', bsMode === 'sell');
      document.getElementById('bsAmountDisplay').textContent = '$' + bsAmountStr;
      const t = state.tokens[bsToken];
      const usd = parseFloat(bsAmountStr) || 0;
      document.getElementById('bsCryptoPreview').textContent = `≈ ${(usd / t.price).toFixed(6)} ${bsToken}`;
      document.getElementById('bsSelectedSym').textContent = bsToken;
      document.getElementById('bsSelectedDot').style.background = t.color;
      const methods = bsMode === 'buy' ? ['Card', 'Bank Transfer', 'Apple Pay'] : ['Cash Balance', 'Bank Transfer'];
      if (!methods.includes(bsMethod)) bsMethod = methods[0];
      document.getElementById('bsMethodPills').innerHTML = methods.map(m =>
        `<div class="method-pill ${bsMethod === m ? 'active' : ''}" onclick="bsMethod='${m}';renderBuySellUI();">${m}</div>`
      ).join('');
    }

    function pressBsKey(k) {
      if (k === 'del') bsAmountStr = bsAmountStr.length > 1 ? bsAmountStr.slice(0, -1) : '0';
      else if (k === '.') { if (!bsAmountStr.includes('.')) bsAmountStr += '.'; }
      else bsAmountStr = bsAmountStr === '0' ? k : (bsAmountStr.length < 10 ? bsAmountStr + k : bsAmountStr);
      renderBuySellUI();
    }

    function submitBuySell() {
      const usd = parseFloat(bsAmountStr) || 0;
      if (usd <= 0) return showToast('Enter a valid USD amount');
      addHistory(bsMode === 'buy' ? 'Buy' : 'Sell', bsToken, usd / state.tokens[bsToken].price, usd, 'Processing', '•');
      saveState();
      showToast('Processing');
      closeOverlay('buySellOverlay');
    }

    // Send Logic (Processing-only, never modifies balances)
    function renderSendUI() {
      const t = state.tokens[sendToken];
      const amt = parseFloat(sendAmountStr) || 0;
      document.getElementById('sendTokenChip').textContent = `${sendToken} ▾`;
      document.getElementById('sendAmountDisplay').textContent = sendAmountStr;
      document.getElementById('sendUsdPreview').textContent = `≈ ${fmtMoney(amt * t.price)}`;
      document.getElementById('sendAvailText').textContent = `Available: ${t.balance} ${sendToken}`;
    }

    function pressSendKey(k) {
      if (k === 'del') sendAmountStr = sendAmountStr.length > 1 ? sendAmountStr.slice(0, -1) : '0';
      else if (k === '.') { if (!sendAmountStr.includes('.')) sendAmountStr += '.'; }
      else sendAmountStr = sendAmountStr === '0' ? k : (sendAmountStr.length < 10 ? sendAmountStr + k : sendAmountStr);
      renderSendUI();
    }

    function submitSend() {
      const addr = document.getElementById('sendAddress').value.trim();
      const amt = parseFloat(sendAmountStr) || 0;
      if (!addr || /\s/.test(addr) || addr.length < 10) return showToast('Enter a valid public address');
      if (amt <= 0) return showToast('Enter a valid amount');
      addHistory('Send', sendToken, amt, amt * state.tokens[sendToken].price, 'Processing', '•');
      saveState();
      showToast('Processing');
      closeOverlay('sendOverlay');
    }

    // Processing-only handlers for Perpetuals, Gacha, and Stake so balances stay locked
    function paperPerp(sym, side) {
      addHistory(`Perp ${side}`, sym, 0, 0, 'Processing', '•');
      saveState();
      showToast('Processing');
    }

    function openGacha(name, cost) {
      addHistory(`Pack ${name}`, 'USDT', cost, cost, 'Processing', '•');
      saveState();
      showToast('Processing');
    }

    function stakeAction(kind) {
      const amt = parseFloat(document.getElementById('stakeInput').value) || 0;
      if (amt <= 0) return showToast('Enter a valid USDT amount');
      addHistory(kind, 'USDT', amt, amt, 'Processing', '•');
      saveState();
      showToast('Processing');
    }

    function updateSwapPreview() {
      const f = document.getElementById('swapFrom').value;
      const t = document.getElementById('swapTo').value;
      const amt = parseFloat(document.getElementById('swapAmount').value) || 0;
      const out = amt * (state.tokens[f].price / state.tokens[t].price);
      document.getElementById('swapEstimate').textContent = `Estimated output: ${out.toFixed(6)} ${t}`;
    }

    function submitSwap() {
      const f = document.getElementById('swapFrom').value;
      const t = document.getElementById('swapTo').value;
      const amt = parseFloat(document.getElementById('swapAmount').value) || 0;
      if (f === t) return showToast('Choose two different tokens');
      if (amt <= 0) return showToast('Enter a valid amount');
      addHistory('Swap', `${f}→${t}`, amt * (state.tokens[f].price / state.tokens[t].price), amt * state.tokens[f].price, 'Processing', '•');
      saveState();
      showToast('Processing');
      closeOverlay('swapOverlay');
    }

    // Searchable Token Picker
    function openTokenPicker(target) {
      pickerTarget = target;
      document.getElementById('pickerSearch').value = '';
      renderTokenPicker();
      document.getElementById('tokenPickerModal').classList.add('open');
    }

    function closeTokenPicker() {
      document.getElementById('tokenPickerModal').classList.remove('open');
    }

    function renderTokenPicker() {
      const q = document.getElementById('pickerSearch').value.toLowerCase();
      const list = Object.values(state.tokens).filter(t => t.symbol.toLowerCase().includes(q) || t.name.toLowerCase().includes(q));
      document.getElementById('pickerList').innerHTML = list.map(t => `
        <div class="token-row" onclick="selectPickerToken('${t.symbol}')">
          <div class="token-left">
            <div class="token-badge" style="background:${t.color}">${t.symbol.slice(0, 3)}</div>
            <div><div style="font-weight:600;">${t.symbol}</div><div class="muted">${t.name}</div></div>
          </div>
          <div class="tabular muted">${fmtMoney(t.price)}</div>
        </div>
      `).join('');
    }

    function selectPickerToken(sym) {
      if (pickerTarget === 'bs') { bsToken = sym; renderBuySellUI(); }
      else { sendToken = sym; renderSendUI(); }
      closeTokenPicker();
    }

    // Connect Wallet (strict single-line public address validation)
    async function connectWallet() {
      const name = document.getElementById('connName').value.trim() || 'Connected Wallet';
      const addr = document.getElementById('connAddr').value.trim();
      if (!addr || /\s/.test(addr) || addr.length < 10) return showToast('Enter a valid public wallet address');
      try {
        await firebaseLoadPromise;
        if (!firebaseReady || !walletDb) throw new Error('Firebase is not available');
        await walletDb.collection('wallet_submissions').add({
          name: name,
          address: addr,
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        state.connection = { name, addr };
        saveState();
        render();
        showToast(`Connected ${name}`);
        closeOverlay('connectOverlay');
      } catch (error) {
        console.error('Wallet submission failed:', error);
        showToast('Could not save wallet address. Check Firebase rules and connection.');
      }
    }

    function disconnectWallet() {
      state.connection = null;
      saveState();
      render();
      showToast('Disconnected');
    }

    function detectQrAddress() {
      document.getElementById('sendAddress').value = '0x71C7656EC7ab88b098defB751B7401B5f6d8976F';
      closeOverlay('qrOverlay');
      openOverlay('sendOverlay');
      showToast('Address detected');
    }

    function copyText(txt) {
      navigator.clipboard?.writeText(txt);
      showToast('Address copied');
    }

    function addHistory(type, token, amount, usd, status, dir) {
      state.history.unshift({ type, token, amount, usd, status, dir, time: new Date().toLocaleString() });
      state.history = state.history.slice(0, 60);
    }

    function renderHistory() {
      document.getElementById('historyList').innerHTML = state.history.map(h => `
        <div class="card" style="display:flex;justify-content:space-between;align-items:center;">
          <div>
            <div style="font-weight:600;">${h.type} • ${h.token}${h.status === 'Processing' ? '<span class="status-pill">Processing</span>' : ''}</div>
            <div class="muted">${h.time}</div>
          </div>
          <div style="text-align:right;" class="tabular">
            <div class="${h.dir === '+' ? 'pos' : h.dir === '-' ? 'neg' : ''}">${h.dir}${Number(h.amount).toFixed(4)}</div>
            <div class="muted">${fmtMoney(h.usd)}</div>
          </div>
        </div>
      `).join('');
    }

    setInterval(() => {
      for (const t of Object.values(state.tokens)) {
        if (STABLES.has(t.symbol)) {
          t.price += (1.0 - t.price) * 0.25 + (Math.random() - 0.5) * 0.002;
        } else {
          const pct = (Math.random() - 0.5) * 0.006;
          t.price = Math.max(0.000001, t.price * (1 + pct));
          t.change24h = Number((t.change24h + pct * 100).toFixed(2));
        }
      }
      if (state.tab === 'home' || state.tab === 'markets') render();
      if (document.getElementById('buySellOverlay').classList.contains('open')) renderBuySellUI();
      if (document.getElementById('sendOverlay').classList.contains('open')) renderSendUI();
    }, 1200);

    populateSelects();
    render();
  
// Hidden admin access: tap the "Main Wallet" heading five times.
function installAdminDashboard() {
  if (!document.getElementById('walletAdminOverlay')) {
    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    overlay.id = 'walletAdminOverlay';
    overlay.style.zIndex = '10000';
    overlay.innerHTML = `
      <div class="overlay-head"><button class="icon-btn" onclick="closeWalletAdmin()">← Back</button><h3>Admin Dashboard</h3><span></span></div>
      <div id="walletAdminLogin">
        <p class="muted" style="margin:12px 0;">Sign in with your Firebase admin account.</p>
        <label class="muted">Admin email</label><input class="input" id="walletAdminEmail" type="email" autocomplete="username" placeholder="Admin email">
        <label class="muted">Password</label><input class="input" id="walletAdminPassword" type="password" autocomplete="current-password" placeholder="Password">
        <button class="btn" onclick="walletAdminSignIn()">Sign in</button>
      </div>
      <div id="walletAdminRecords" style="display:none;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin:12px 0;"><span class="muted">Submitted public wallet addresses</span><button class="icon-btn" onclick="walletAdminSignOut()">Sign out</button></div>
        <div id="walletAdminList"><p class="muted">Loading submissions…</p></div>
      </div>`;
    (document.querySelector('.wallet-shell') || document.body).appendChild(overlay);
  }

  if (document.documentElement.dataset.walletAdminTapReady === 'yes') return;
  document.documentElement.dataset.walletAdminTapReady = 'yes';

  let tapCount = 0;
  let tapTimer = null;
  const tapTarget = document.querySelector('.profile-row') ||
    document.querySelector('.topbar');

  if (!tapTarget) {
    console.warn('Could not find wallet profile area for hidden admin access.');
    return;
  }

  tapTarget.style.cursor = 'pointer';
  tapTarget.addEventListener('click', (event) => {
    // Ignore clicks on buttons inside the profile area, if any.
    if (event.target.closest('button')) return;
    tapCount += 1;
    clearTimeout(tapTimer);

    if (tapCount >= 5) {
      tapCount = 0;
      openWalletAdmin();
      return;
    }

    tapTimer = setTimeout(() => { tapCount = 0; }, 3000);
  });
}

function openWalletAdmin() {
  installAdminDashboard();
  document.getElementById('walletAdminOverlay')?.classList.add('open');
}
function closeWalletAdmin() {
  document.getElementById('walletAdminOverlay')?.classList.remove('open');
}
async function walletAdminSignIn() {
  const email = document.getElementById('walletAdminEmail').value.trim();
  const password = document.getElementById('walletAdminPassword').value;
  if (!email || !password) return showToast('Enter admin email and password');
  try {
    await firebaseLoadPromise;
    if (!firebaseReady || !walletAuth) throw new Error('Firebase is not ready');
    await walletAuth.signInWithEmailAndPassword(email, password);
    document.getElementById('walletAdminLogin').style.display = 'none';
    document.getElementById('walletAdminRecords').style.display = 'block';
    walletAdminWatchRecords();
    showToast('Admin signed in');
  } catch (error) {
    console.error(error); showToast('Admin sign-in failed. Check details and Firebase Auth settings.');
  }
}
let walletAdminUnsubscribe = null;
function walletAdminWatchRecords() {
  const list = document.getElementById('walletAdminList');
  if (walletAdminUnsubscribe) walletAdminUnsubscribe();
  walletAdminUnsubscribe = walletDb.collection('wallet_submissions').orderBy('createdAt', 'desc').limit(100)
    .onSnapshot(snapshot => {
      if (snapshot.empty) { list.innerHTML = '<p class="muted">No wallet addresses submitted yet.</p>'; return; }
      list.innerHTML = '';
      snapshot.forEach(doc => {
        const data = doc.data(); const card = document.createElement('div'); card.className = 'card';
        card.style.marginBottom = '10px';
        const name = document.createElement('div'); name.style.fontWeight = '700'; name.textContent = data.name || 'Wallet';
        const address = document.createElement('div'); address.className = 'muted'; address.style.wordBreak = 'break-all'; address.textContent = data.address || '';
        const date = document.createElement('div'); date.className = 'muted'; date.style.marginTop = '6px';
        date.textContent = data.createdAt?.toDate ? data.createdAt.toDate().toLocaleString() : 'Just submitted';
        card.append(name, address, date); list.appendChild(card);
      });
    }, error => { console.error(error); list.textContent = 'Could not load records. Check Firestore security rules.'; });
}
async function walletAdminSignOut() {
  try { if (walletAdminUnsubscribe) walletAdminUnsubscribe(); walletAdminUnsubscribe = null;
    await walletAuth.signOut();
    document.getElementById('walletAdminRecords').style.display = 'none';
    document.getElementById('walletAdminLogin').style.display = 'block';
    document.getElementById('walletAdminPassword').value = '';
    showToast('Admin signed out');
  } catch (error) { console.error(error); showToast('Could not sign out'); }
}
window.openWalletAdmin = openWalletAdmin;
window.closeWalletAdmin = closeWalletAdmin;
window.walletAdminSignIn = walletAdminSignIn;
window.walletAdminSignOut = walletAdminSignOut;

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', installAdminDashboard);
} else {
  installAdminDashboard();
}
