// Device capability check and the shared "safe mode" flag.
// Phones (even flagships: iPhone Pro, Galaxy S Ultra, Pixel Pro) and weak PCs can freeze or
// overheat on a per-pixel ray tracer, so the start screen warns them and the
// renderer starts in a reduced mode.

const SAFE_KEY = 'gargantua-safe';

function gpuName(){
  try {
    const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
    if(!gl) return '';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  } catch { return ''; }
}

function detect(){
  const ua = navigator.userAgent || '';
  const uaMobile = navigator.userAgentData?.mobile === true
    || /Android|iPhone|iPod|Mobile|Silk|Kindle|Opera Mini|IEMobile/i.test(ua);
  // iPadOS reports itself as a Mac; tell it apart by touch support.
  const iPad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const coarse = matchMedia?.('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
  const mobile = uaMobile || iPad || (coarse && Math.min(screen.width, screen.height) < 900);

  const gpu = gpuName();
  const software = /swiftshader|llvmpipe|softpipe|basic render|microsoft basic|software/i.test(gpu);
  // Integrated / low-power GPUs. Intel Arc is a dedicated card; Apple Silicon
  // Macs are fast enough, so "Apple" is not treated as weak on desktop.
  const integrated = /intel|mali|adreno|powervr|videocore|vivante/i.test(gpu)
    && !/\barc\b|iris xe max/i.test(gpu);
  const cores = navigator.hardwareConcurrency || 0;
  const memory = navigator.deviceMemory || 0;      // Chromium only, in GB
  const lowSpecs = (cores > 0 && cores <= 4) || (memory > 0 && memory <= 4);
  const weak = !mobile && (software || integrated || lowSpecs);

  return { mobile, weak, software, gpu, risky: mobile || weak };
}

export const device = detect();

/** Safe mode: remembered between visits; defaults to on for risky devices. */
export function getSafeMode(){
  try {
    const v = localStorage.getItem(SAFE_KEY);
    if(v === '1') return true;
    if(v === '0') return false;
  } catch {}
  return device.risky;
}

export function setSafeMode(on){
  try { localStorage.setItem(SAFE_KEY, on ? '1' : '0'); } catch {}
}
