// Entry point: start screen (warnings, language, credits). The heavy renderer
// in main.js is only downloaded and started once the user clicks "Enter".
import './style.css';
import { t, applyI18n, languageSelect, onLangChange } from './i18n.js';
import { fatal, installGlobalHandlers, consumeErrorParam, errorMessage, markStarted } from './errors.js';
import { openCredits, REPO_URL, AUTHOR_URL } from './credits.js';
import { unlockMusic } from './audio.js';
import { device, getSafeMode, setSafeMode } from './device.js';

installGlobalHandlers();

// The static summary in index.html is for crawlers and no-JS visitors only.
document.getElementById('seo')?.remove();

const hasWebGL2 = (() => {
  try { return !!document.createElement('canvas').getContext('webgl2'); }
  catch { return false; }
})();

const intro = document.createElement('div');
intro.className = 'intro';
intro.setAttribute('role', 'dialog');
intro.setAttribute('aria-modal', 'true');
intro.setAttribute('aria-labelledby', 'introTitle');
intro.innerHTML = `
  <div class="intro-sky" aria-hidden="true"></div>
  <div class="intro-bh" aria-hidden="true"><span></span></div>
  <div class="intro-top"></div>
  <main class="intro-card">
    <p class="intro-kicker">Gargantua Kerr Lab</p>
    <h1 id="introTitle" data-i18n="intro.tagline"></h1>
    <p class="intro-lead" data-i18n="intro.lead"></p>
    <p class="intro-banner" role="alert" hidden></p>
    <p class="intro-device" role="alert" hidden></p>
    <section class="intro-warn">
      <h2 data-i18n="intro.warnTitle"></h2>
      <ul>
        <li data-i18n="intro.warn.light"></li>
        <li data-i18n="intro.warn.gpu"></li>
        <li data-i18n="intro.warn.audio"></li>
        <li data-i18n="intro.warn.science"></li>
      </ul>
    </section>
    <label class="intro-music"><input type="checkbox" id="introMusic" checked> <span data-i18n="intro.music"></span></label>
    <label class="intro-music intro-safe"><input type="checkbox" id="introSafe"> <span data-i18n="intro.safe"></span></label>
    <div class="intro-actions">
      <button type="button" class="intro-enter" id="introEnter" data-i18n="intro.enter"></button>
      <a class="intro-secondary" href="./physics.html" data-i18n="nav.physics"></a>
      <button type="button" class="intro-link" id="introCredits" data-i18n="intro.credits"></button>
    </div>
    <p class="intro-hint" data-i18n="intro.hint"></p>
    <p class="intro-links">
      <a href="${REPO_URL}" target="_blank" rel="noopener" data-i18n="intro.repo"></a>
      · <a href="${AUTHOR_URL}" target="_blank" rel="noopener">happyuky7.com</a>
      · <span>MIT</span>
    </p>
  </main>
`;
intro.querySelector('.intro-top').appendChild(languageSelect('intro-lang'));
document.body.appendChild(intro);
applyI18n(intro);

const banner = intro.querySelector('.intro-banner');
const enterBtn = intro.querySelector('#introEnter');
const lastError = consumeErrorParam();

function showBanner(){
  if(!hasWebGL2){
    banner.textContent = t('intro.noWebgl');
    banner.hidden = false;
  } else if(lastError){
    banner.textContent = t('error.banner', { msg: errorMessage(lastError) });
    banner.hidden = false;
  }
}
showBanner();
onLangChange(showBanner);

// ---------- Phones and weak PCs: safety warning + safe mode ----------
const safeBox = intro.querySelector('#introSafe');
safeBox.checked = getSafeMode();
safeBox.addEventListener('change', () => setSafeMode(safeBox.checked));

const deviceNote = intro.querySelector('.intro-device');
const deviceKey = device.mobile ? 'mobile' : 'weak';
function showDeviceNote(){
  if(!device.risky) return;
  deviceNote.textContent = t(`device.${deviceKey}.short`);
  deviceNote.hidden = false;
}
showDeviceNote();
onLangChange(showDeviceNote);

function showDeviceAlert(){
  const dlg = document.createElement('dialog');
  dlg.className = 'device-alert';
  dlg.setAttribute('aria-labelledby', 'deviceAlertTitle');
  dlg.innerHTML = `
    <div class="device-alert-icon" aria-hidden="true">⚠</div>
    <h2 id="deviceAlertTitle" data-i18n="device.title"></h2>
    <p data-i18n="device.${deviceKey}.body"></p>
    <ul>
      <li data-i18n="device.tip.pc"></li>
      <li data-i18n="device.tip.safe"></li>
      <li data-i18n="device.tip.stop"></li>
    </ul>
    <div class="device-alert-actions">
      <button type="button" class="intro-enter" data-act="safe" data-i18n="device.continueSafe"></button>
      <button type="button" class="intro-link" data-act="full" data-i18n="device.continueFull"></button>
    </div>`;
  applyI18n(dlg);
  const off = onLangChange(() => applyI18n(dlg));
  dlg.addEventListener('click', e => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if(!act) return;
    if(act === 'full' && !confirm(t('device.confirmFull'))) return;
    safeBox.checked = act === 'safe';
    setSafeMode(safeBox.checked);
    try { sessionStorage.setItem('gargantua-device-ack', '1'); } catch {}
    dlg.close();
  });
  // Escape = keep the safe choice.
  dlg.addEventListener('close', () => { off(); dlg.remove(); enterBtn.focus(); });
  document.body.appendChild(dlg);
  dlg.showModal();
  dlg.querySelector('[data-act="safe"]').focus();
}

let acked = false;
try { acked = sessionStorage.getItem('gargantua-device-ack') === '1'; } catch {}
if(device.risky && hasWebGL2 && !acked) showDeviceAlert();

enterBtn.disabled = !hasWebGL2;
intro.querySelector('#introCredits').addEventListener('click', openCredits);

enterBtn.addEventListener('click', async () => {
  const withMusic = intro.querySelector('#introMusic').checked;
  setSafeMode(safeBox.checked);
  // Start the audio right now, inside the click, before the 3D engine loads.
  if(withMusic) unlockMusic();
  enterBtn.disabled = true;
  enterBtn.textContent = t('intro.loading');
  let app;
  try {
    app = await import('./main.js');
  } catch(err) {
    fatal(/webgl/i.test(String(err?.message)) ? 'webgl' : 'load', err);
    return;
  }
  markStarted();
  if(withMusic) app.playMusic();
  intro.classList.add('leaving');
  setTimeout(() => intro.remove(), 900);
});

if(hasWebGL2) enterBtn.focus();
