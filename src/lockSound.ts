// 鎖定畫面密碼鍵盤的音效（用瀏覽器合成，不需要音檔）
//
// ===== 在這裡換音效：改引號裡的名字就好 =====
// 按數字鍵：  "iphone"（模仿 iPhone 鍵盤的輕脆「嗒」聲）  "tock"（輕輕的木頭聲）  "click"（機械喀噠）  "pop"（水滴泡泡）
//            "file"（播放自己的音檔，路徑寫在下面 KEY_FILE）  "off"（無聲）
export const KEY_SOUND: "iphone" | "tock" | "click" | "pop" | "file" | "off" =
  "tock";
// 自己的按鍵音檔：放在 public/sounds/ 資料夾裡，檔名要完全一致（大小寫也要）
export const KEY_FILE = "sounds/key.mp3";
export const KEY_VOLUME = 0.6; // 音檔音量，0 ~ 1
// 密碼輸錯：  "thud"（低沉悶響）  "double"（兩聲短促）  "buzz"（嗡嗡）  "off"（無聲）
export const WRONG_SOUND: "thud" | "double" | "buzz" | "off" = "double";
// ==========================================

let ctx: AudioContext | null = null;

function getCtx(): AudioContext {
  if (!ctx) {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    ctx = new AC();
  }
  if (ctx.state !== "running") void ctx.resume();
  return ctx;
}

// 一個會快速消失的音：頻率從 f0 滑到 f1
function blip(
  c: AudioContext,
  at: number,
  type: OscillatorType,
  f0: number,
  f1: number,
  dur: number,
  vol: number,
) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, at);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g);
  g.connect(c.destination);
  o.start(at);
  o.stop(at + dur + 0.02);
}

// 一小段雜訊（做「喀」的聲音）
function noiseClick(c: AudioContext, at: number, vol: number) {
  const len = Math.floor(c.sampleRate * 0.025);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++)
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = 2600;
  f.Q.value = 0.9;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(f);
  f.connect(g);
  g.connect(c.destination);
  src.start(at);
}

// 模仿 iPhone 鍵盤聲：柔和的低頻「嗒」。想再調：看下面三個數字
const SOFT_FREQ = 1500; // 雜訊中心頻率：越低越悶、越高越脆
const SOFT_NOISE = 0.4; // 雜訊音量：越小越柔和
const SOFT_THUMP = 0.4; // 低音音量：越大越厚實
function iphoneKey(c: AudioContext, at: number) {
  const len = Math.floor(c.sampleRate * 0.035);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++)
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const src = c.createBufferSource();
  src.buffer = buf;
  const band = c.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = SOFT_FREQ;
  band.Q.value = 0.7;
  const low = c.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = 2200; // 把尖銳的高音切掉
  const g = c.createGain();
  g.gain.value = SOFT_NOISE;
  src.connect(band);
  band.connect(low);
  low.connect(g);
  g.connect(c.destination);
  src.start(at);
  blip(c, at, "sine", 640, 340, 0.055, SOFT_THUMP);
}

export function playKeyTick() {
  if (KEY_SOUND === "off") return;
  if (KEY_SOUND === "file") {
    // 每次按都新建一個，連續快按也不會被切斷
    const a = new Audio(import.meta.env.BASE_URL + KEY_FILE);
    a.volume = KEY_VOLUME;
    void a.play().catch(() => {});
    return;
  }
  try {
    const c = getCtx();
    const t = c.currentTime;
    if (KEY_SOUND === "iphone") {
      iphoneKey(c, t);
    } else if (KEY_SOUND === "tock") {
      blip(c, t, "sine", 620, 420, 0.07, 0.22);
    } else if (KEY_SOUND === "click") {
      noiseClick(c, t, 0.9);
    } else {
      blip(c, t, "sine", 320, 900, 0.09, 0.2);
    }
  } catch {
    /* 播不出來就算了 */
  }
}

export function playWrongBuzz() {
  if (WRONG_SOUND === "off") return;
  try {
    const c = getCtx();
    const t = c.currentTime;
    if (WRONG_SOUND === "thud") {
      blip(c, t, "sine", 150, 70, 0.28, 0.5);
    } else if (WRONG_SOUND === "double") {
      blip(c, t, "sine", 420, 380, 0.09, 0.22);
      blip(c, t + 0.13, "sine", 420, 380, 0.09, 0.22);
    } else {
      [0, 0.17].forEach((d) => blip(c, t + d, "triangle", 190, 190, 0.14, 0.22));
    }
  } catch {
    /* 播不出來就算了 */
  }
}