/**
 * ============================================================================
 * 《虯髯客傳：風塵三俠》完整單一檔案遊戲引擎
 * 包含：Web Audio 古風音效合成、多層次手繪古風人物建模、對話半身立繪、
 * 自訂圖片即時替換器、12道隨機選項國文考題(答錯天雷扣45HP)、100錢藥商與狂暴Boss戰
 * ============================================================================
 */

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const portraitCanvasLeft = document.getElementById('portraitCanvasLeft');
const pCtxLeft = portraitCanvasLeft.getContext('2d');
const portraitCanvasRight = document.getElementById('portraitCanvasRight');
const pCtxRight = portraitCanvasRight.getContext('2d');

const W = 1024;
const H = 550;
let globalTick = 0;

// --- Web Audio API 無外部依賴古風音效合成器 ---
let audioCtx = null;
function initAudio() {
    if (!audioCtx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (AudioContext) audioCtx = new AudioContext();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

function playSFX(type) {
    try {
        initAudio();
        if (!audioCtx) return;
        const now = audioCtx.currentTime;

        if (type === 'slash') {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(320, now);
            osc.frequency.exponentialRampToValueAtTime(75, now + 0.14);
            gain.gain.setValueAtTime(0.22, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.14);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start(now);
            osc.stop(now + 0.14);
        } else if (type === 'hit') {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(160, now);
            osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
            gain.gain.setValueAtTime(0.28, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.12);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start(now);
            osc.stop(now + 0.12);
        } else if (type === 'quake') {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(110, now);
            osc.frequency.exponentialRampToValueAtTime(28, now + 0.38);
            gain.gain.setValueAtTime(0.38, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.38);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start(now);
            osc.stop(now + 0.38);
        } else if (type === 'thunder') {
            // 答錯題天雷轟頂音效
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(480, now);
            osc.frequency.exponentialRampToValueAtTime(38, now + 0.55);
            gain.gain.setValueAtTime(0.45, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.55);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start(now);
            osc.stop(now + 0.55);
        } else if (type === 'coin' || type === 'correct') {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(587.33, now); // D5
            osc.frequency.setValueAtTime(880, now + 0.08); // A5
            gain.gain.setValueAtTime(0.22, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.28);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start(now);
            osc.stop(now + 0.28);
        } else if (type === 'potion') {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(440, now);
            osc.frequency.exponentialRampToValueAtTime(784, now + 0.25);
            gain.gain.setValueAtTime(0.25, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.25);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start(now);
            osc.stop(now + 0.25);
        }
    } catch (e) {}
}

// --- 自訂圖片與地圖即時替換系統 ---
const customImages = {
    chars: {
        PLAYER: null,
        HONGFU: null,
        LIJING: null,
        LISHIMIN: null,
        MERCHANT: null,
        ENEMY: null,
        BOSS: null
    },
    maps: {
        0: null, 1: null, 2: null, 3: null, 4: null, 5: null
    }
};

function initCustomImagePanel() {
    const charConfigs = [
        { key: 'PLAYER', label: '主角：虯髯客（張仲堅）' },
        { key: 'HONGFU', label: '夥伴：紅拂女（張出塵）' },
        { key: 'LIJING', label: '夥伴：李靖（李藥師）' },
        { key: 'LISHIMIN', label: '名士：太原公子・李世民' },
        { key: 'MERCHANT', label: '商人：西域藥商・胡萬金' },
        { key: 'ENEMY', label: '反派：隋軍虎賁衛 / 惡霸' },
        { key: 'BOSS', label: '首領：守關大將軍 Boss' }
    ];
    const charContainer = document.getElementById('custom-char-list');
    charContainer.innerHTML = '';
    charConfigs.forEach(cfg => {
        const div = document.createElement('div');
        div.className = 'flex items-center justify-between gap-2 bg-stone-900/90 p-2 rounded border border-stone-700';
        div.innerHTML = `
            <span class="font-bold text-stone-200">${cfg.label}</span>
            <label class="btn-ancient px-2.5 py-1 rounded cursor-pointer text-[11px] shrink-0">
                📂 選擇圖檔
                <input type="file" accept="image/*" class="hidden" onchange="uploadCustomAsset('chars', '${cfg.key}', this)">
            </label>
        `;
        charContainer.appendChild(div);
    });

    const mapConfigs = [
        { key: 0, label: '序章：終南山・俠隱備戰大廳' },
        { key: 1, label: '第一章：西京長安・紅拂夜奔' },
        { key: 2, label: '第二章：靈石客棧・風塵結義' },
        { key: 3, label: '第三章：汾河古道・望氣尋龍' },
        { key: 4, label: '第四章：太原行館・弈棋見真龍' },
        { key: 5, label: '第五章：東都洛陽・傾囊相授' }
    ];
    const mapContainer = document.getElementById('custom-map-list');
    mapContainer.innerHTML = '';
    mapConfigs.forEach(cfg => {
        const div = document.createElement('div');
        div.className = 'flex items-center justify-between gap-2 bg-stone-900/90 p-2 rounded border border-stone-700';
        div.innerHTML = `
            <span class="font-bold text-stone-200">${cfg.label}</span>
            <label class="btn-ancient px-2.5 py-1 rounded cursor-pointer text-[11px] shrink-0">
                🗺️ 選擇背景圖
                <input type="file" accept="image/*" class="hidden" onchange="uploadCustomAsset('maps', '${cfg.key}', this)">
            </label>
        `;
        mapContainer.appendChild(div);
    });
}

function uploadCustomAsset(category, key, inputEl) {
    if (!inputEl.files || !inputEl.files[0]) return;
    const file = inputEl.files[0];
    const reader = new FileReader();
    reader.onload = function(e) {
        const img = new Image();
        img.onload = function() {
            customImages[category][key] = img;
            spawnFloatText(player.x, player.y - 45, `✨ 已成功套用自訂圖片！`, '#34d399', 18);
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

function resetAllCustomImages() {
    Object.keys(customImages.chars).forEach(k => customImages.chars[k] = null);
    Object.keys(customImages.maps).forEach(k => customImages.maps[k] = null);
    spawnFloatText(player.x, player.y - 45, `🔄 已恢復預設精細手繪古風建模！`, '#fbbf24', 18);
    closeModal('modal-custom-img');
}

// --- 12 道《虯髯客傳》精選國文考題 (正確答案均勻打散於 1, 2, 3，絕不固定第2個) ---
const QA_DATABASE = [
    {
        id: 1,
        chap: '序章・備戰大廳',
        q: '【第 1 題】《虯髯客傳》被譽為唐代豪俠傳奇之冠，請問其作者與所處時代為何？',
        options: [
            '1. 元稹（中唐時期）',
            '2. 白行簡（中唐時期）',
            '3. 杜光庭（唐末五代道士、文學家）'
        ],
        correct: 3, // 答案 3
        expl: '【課文詳解】《虯髯客傳》作者為唐末五代道士杜光庭，全篇結構嚴謹，塑造出「風塵三俠」鮮明形象。'
    },
    {
        id: 2,
        chap: '第一章・西京長安',
        q: '【第 2 題】故事開端，李靖以布衣之身前往獻策，卻遭哪一位「驕貴自傲、姬妾羅列」的隋朝權臣冷遇？',
        options: [
            '1. 越國公・楊素（司空）',
            '2. 隋煬帝・楊廣',
            '3. 宇文化及'
        ],
        correct: 1, // 答案 1
        expl: '【課文詳解】楊素貴為越國公，面對天下危機卻「踞床而見」，反被身後的紅拂女識出李靖非凡之才。'
    },
    {
        id: 3,
        chap: '第一章・西京長安',
        q: '【第 3 題】紅拂女慧眼識英雄，當夜投奔李靖逆旅時，身穿何種裝束叩門？',
        options: [
            '1. 披掛黃金鎖子甲、手持長槍',
            '2. 身穿大紅嫁衣、頭戴鳳冠',
            '3. 紫衣戴帽，手執一革囊'
        ],
        correct: 3, // 答案 3
        expl: '【課文詳解】原文載：「夜五鼓，聞扣門聲低…則紫衣戴帽人，杖揭一囊。」展現紅拂女果決機敏的俠女風範。'
    },
    {
        id: 4,
        chap: '第一章・西京長安',
        q: '【第 4 題】紅拂女向李靖自述為何決心離開楊素府第，她用了哪一句名言比喻自己的覺醒？',
        options: [
            '1. 「良禽擇木而棲，賢臣擇主而事。」',
            '2. 「絲蘿非獨生，願託喬木，故來奔耳。」',
            '3. 「燕雀安知鴻鵠之志哉！」'
        ],
        correct: 2, // 答案 2
        expl: '【課文詳解】紅拂女言「屍居餘氣，不足畏也…絲蘿非獨生，願託喬木」，以兔絲附喬木比喻願終身託付李靖。'
    },
    {
        id: 5,
        chap: '第二章・靈石客棧',
        q: '【第 5 題】在靈石旅舍中，虯髯客闖入臥看紅拂女梳頭，當時正在刷馬的李靖有何心理反應？',
        options: [
            '1. 靖怒甚，未決，猶刷馬（強忍怒火，權衡局勢）',
            '2. 立即拔劍與虯髯客決一死戰',
            '3. 嚇得魂飛魄散，躲進馬廄不敢出聲'
        ],
        correct: 1, // 答案 1
        expl: '【課文詳解】「靖怒甚，未決，猶刷馬」僅七字便生動刻劃李靖雖極度憤怒，卻能沉著觀察、不輕易魯莽動手的儒將性格。'
    },
    {
        id: 6,
        chap: '第二章・靈石客棧',
        q: '【第 6 題】紅拂女在客棧面對陌生豪客臥看梳頭，如何展現過人的應變智慧化解衝突？',
        options: [
            '1. 大聲呼救引來官兵圍捕',
            '2. 將手中紅拂塵擲向對方眼睛',
            '3. 一手握髮、一手映身搖示李靖勿怒，並主動問姓認兄'
        ],
        correct: 3, // 答案 3
        expl: '【課文詳解】紅拂女「熟視其面，一手握髮，一手映身搖示靖，令勿怒」，隨即得知對方亦姓張，順勢結為兄妹，化敵為友！'
    },
    {
        id: 7,
        chap: '第二章・靈石客棧',
        q: '【第 7 題】虯髯客從革囊中取出何物與李靖、紅拂女下酒，展現其粗獷豪邁又嫉惡如仇的性格？',
        options: [
            '1. 仇人之頭與心肝（切而共食之，曰：此人天下負心者）',
            '2. 宮廷御賜的西域葡萄美酒',
            '3. 黃金打造的夜光酒杯'
        ],
        correct: 1, // 答案 1
        expl: '【課文詳解】虯髯客取出一顆人頭與心肝，以匕首切食，說明「此人天下負心者，銜之十年，今始獲之」，盡顯游俠快意恩仇。'
    },
    {
        id: 8,
        chap: '第三章・汾河古道',
        q: '【第 8 題】虯髯客向李靖打聽「太原奇人」時，提到有人望氣發現太原上方有何異象？',
        options: [
            '1. 漫天飛雪，六月結霜',
            '2. 有奇氣（龍興之氣），訪之將有真命天子崛起',
            '3. 彗星襲月，兵戈四起'
        ],
        correct: 2, // 答案 2
        expl: '【課文詳解】虯髯客本欲趁亂世起兵爭天下，因聽聞望氣者言「太原有奇氣」，特與李靖相約於汾陽橋一同前往印證。'
    },
    {
        id: 9,
        chap: '第三章・汾河古道',
        q: '【第 9 題】李靖能夠順利引薦虯髯客前往太原見到李世民，是透過哪位故友的協助？',
        options: [
            '1. 劉文靜（與李靖素有交情之太原名士）',
            '2. 房玄齡',
            '3. 魏徵'
        ],
        correct: 1, // 答案 1
        expl: '【課文詳解】李靖與劉文靜素有舊交，藉著謊稱「有善相者思見郎君（李世民）」，成功安排了太原弈棋的歷史名場面。'
    },
    {
        id: 10,
        chap: '第四章・太原行館',
        q: '【第 10 題】李世民出場時「不衫不履，裼裘而來，神氣揚揚」，請問「裼裘」展現了李世民何種形象？',
        options: [
            '1. 家境貧寒，買不起正式官服',
            '2. 披著皮襖、不拘小節卻自帶威儀的天生帝王氣度',
            '3. 剛從戰場敗退，衣甲殘破不堪'
        ],
        correct: 2, // 答案 2
        expl: '【課文詳解】「不衫不履，裼裘而來，神氣揚揚，貌與常異」極寫李世民自然流露的領袖魅力，令虯髯客一見便心折。'
    },
    {
        id: 11,
        chap: '第四章・太原行館',
        q: '【第 11 題】道士（虯髯客之師兄）見到李世民後，推開棋局嘆道：「此局全輸矣！救無路矣！」此話運用了何種修辭？',
        options: [
            '1. 誇飾與借代',
            '2. 排比與層遞',
            '3. 雙關（表面說圍棋輸局，實指虯髯客爭奪天下之局已全盤輸給李世民）'
        ],
        correct: 3, // 答案 3
        expl: '【課文詳解】此乃全篇最精采的「語意雙關」！道士既指眼前棋局無路可救，更暗指真命天子已出，虯髯客中原逐鹿之夢徹底斷絕。'
    },
    {
        id: 12,
        chap: '第五章・東都洛陽',
        q: '【第 12 題】虯髯客決定退出中原，在洛陽將「二十床家財與兵法文簿」全數贈予李靖，其原因為何？',
        options: [
            '1. 識天命、順大勢，助李靖輔佐真主開創太平盛世，自己另往海外扶餘國稱王',
            '2. 被隋朝官兵通緝，來不及搬走家產',
            '3. 準備出家修道，不再過問塵世之事'
        ],
        correct: 1, // 答案 1
        expl: '【課文詳解】虯髯客「拿得起、放得下」，既成全李世民與李靖成就貞觀盛世，自己亦於十年後率十萬帆入扶餘國自立為王！'
    }
];

// --- 國文考點圖鑑資料 ---
const CODEX_DATA = [
    {
        title: '一、作者與文體定位',
        badge: '文學常識',
        content: '作者杜光庭（850－933），唐末五代著名道士。本文屬「唐代傳奇小說」中的「豪俠類」代表作，與《崑崙奴傳》、《紅線傳》、《聶隱娘》並稱唐人四大豪俠小說。'
    },
    {
        title: '二、「風塵三俠」人物形象',
        badge: '核心人物',
        content: '「風塵」兼指亂世與非凡風采。紅拂女（張出塵）慧眼果敢、有膽有識；李靖（李藥師）沉穩大度、文武兼資；虯髯客（張仲堅）豪邁慷慨、拿得起放得下。'
    },
    {
        title: '三、襯托法與結構美學',
        badge: '寫作手法',
        content: '全篇以楊素的「尸居餘氣、驕貴無禮」反襯李靖的才華與紅拂女的慧眼；再以虯髯客的「神威豪氣、富可敵國」作為烘雲托月之筆，層層襯托出真命天子李世民的「龍鳳之姿」。'
    },
    {
        title: '四、靈石客棧：戲劇張力最高潮',
        badge: '情節賞析',
        content: '透過「梳頭（長髮委地）」、「刷馬（怒甚未決）」、「臥看（虎目虬髯）」、「映身搖手（智化解危）」四個連續鏡頭，不著一字評論，卻將三人性格刻劃得入木三分。'
    },
    {
        title: '五、太原弈棋：精妙的雙關修辭',
        badge: '修辭亮點',
        content: '道士見李世民後嘆曰：「此局全輸矣！於此失卻局，奇哉！救無路矣！復奚言！」表面講圍棋死局，實則宣告虯髯客逐鹿中原的天下大局已輸給真龍天子。'
    },
    {
        title: '六、主題思想：天命論與英雄出路',
        badge: '主題深意',
        content: '小說雖帶有「真命天子不可妄求」的時代色彩，但虯髯客並未因此消沉，反而傾盡家財助李靖建功，自己則「入扶餘國自立為王」，展現開闊昂揚的生命格局。'
    }
];

// --- 遊戲難度設定 ---
const DIFFICULTIES = [
    { name: '標準', dmgMult: 1.0, hpMult: 1.0 },
    { name: '修羅', dmgMult: 1.45, hpMult: 1.45 },
    { name: '輕鬆演示', dmgMult: 0.45, hpMult: 0.7 }
];
let diffIndex = 0;

// --- 角色與強化狀態 ---
const WEAPON_TIERS = ['青銅短匕', '精鐵斬馬刀', '松紋七星古劍', '崑崙赤龍巨闕', '太阿天子聖劍'];
const ARMOR_TIERS = ['粗布勁裝', '玄鐵鎖子甲', '紫金護心寶甲', '麒麟吞雲戰袍', '扶餘國主金甲'];

const player = {
    x: 150,
    y: 360,
    r: 22,
    facing: 1, // 1: 右, -1: 左
    hp: 160,
    maxHp: 160,
    sp: 100,
    maxSp: 100,
    coins: 350,
    potions: 2, // 100錢補血藥水
    weaponLv: 1,
    armorLv: 1,
    skillLv: 1,
    speed: 4.1,
    walkCycle: 0,
    isMoving: false,
    // 攻擊與連段
    atkTimer: 0,
    comboStep: 0,
    comboResetTimer: 0,
    // 閃避與技能冷卻 (幀數，60 FPS)
    dashTimer: 0,
    dashCooldown: 0,
    cdK: 0,
    cdU: 0,
    cdI: 0,
    cdH: 0,
    cdNotifyTimer: 0,
    dashVx: 0,
    dashVy: 0,
    invulnTimer: 0,
    // 統計
    qaSolved: new Set(),
    thunderCount: 0,
    kills: 0,

    get atkPower() {
        return 24 + (this.weaponLv - 1) * 14 + (this.skillLv - 1) * 6;
    },
    get defenseRate() {
        return Math.min(0.55, (this.armorLv - 1) * 0.12);
    }
};

// --- 遊戲章節與動態物件容器 ---
let currentChapter = 0;
let gameState = 'PLAY'; // PLAY, DIALOGUE
let npcs = [];
let allies = [];
let enemies = [];
let chests = [];
let projectiles = [];
let particles = [];
let shockwaves = [];
let vfxEffects = [];
let floatTexts = [];
let portal = null;

// 畫面震動與閃光特效
let screenShake = 0;
let flashColor = null;
let flashAlpha = 0;
let lightningBolt = null;
let thunderCutsceneTimer = 0;

// 鍵盤與滑鼠狀態
const keys = {};
let mouseX = 0, mouseY = 0;

// --- 建立並載入六大章節 ---
const CHAPTER_TITLES = [
    '序章・終南山備戰',
    '第一章・長安夜奔',
    '第二章・靈石客棧',
    '第三章・汾河古道',
    '第四章・太原行館',
    '第五章・洛陽贈財'
];

function jumpToChapter(chapIdx) {
    closeDialogue();
    loadChapter(chapIdx);
}

const SKILL_COOLDOWNS = {
    K: 180, // 3.0 秒
    U: 360, // 6.0 秒
    I: 720, // 12.0 秒
    L: 90,  // 1.5 秒
    H: 300  // 5.0 秒
};

function resetPlayerCooldowns() {
    player.cdK = 0;
    player.cdU = 0;
    player.cdI = 0;
    player.cdH = 0;
    player.dashCooldown = 0;
    updateSkillCooldownUI();
}

function loadChapter(chapIdx) {
    currentChapter = chapIdx;
    thunderCutsceneTimer = 0;
    resetPlayerCooldowns();
    npcs = [];
    allies = [];
    enemies = [];
    chests = [];
    projectiles = [];
    particles = [];
    shockwaves = [];
    vfxEffects = [];
    portal = null;

    // 更新導覽列高亮
    for (let i = 0; i <= 5; i++) {
        const btn = document.getElementById(`chap-btn-${i}`);
        if (btn) {
            if (i === chapIdx) btn.classList.add('btn-chap-active');
            else btn.classList.remove('btn-chap-active');
        }
    }

    player.x = 110;
    player.y = 365;
    player.facing = 1;

    const hpScale = DIFFICULTIES[diffIndex].hpMult;

    if (chapIdx === 0) {
        // 序章：終南山・俠隱備戰大廳（零敵人安全區）
        npcs.push({
            x: 230, y: 270, role: 'MERCHANT', name: '🧪 西域藥商・胡萬金',
            title: '【100錢補血藥水】', isMerchant: true
        });
        npcs.push({
            x: 410, y: 265, role: 'DAOIST', name: '📜 說書人・杜光庭',
            title: '【原作導覽＆考題 1】',
            dialogue: [
                { speaker: '說書人・杜光庭', role: 'DAOIST', text: '「大隋大業年間，煬帝巡幸江都，天下盜賊蜂起。少俠如今化身為豪俠虯髯客，即將踏入這場決定天下歸屬的風雲際會！」' },
                { speaker: '說書人・杜光庭', role: 'DAOIST', text: '「大廳中央設有不會反擊的【機關木人樁】，你可以盡情試用 J 連斬、K 赤龍斬、U 裂地破與 I 合擊大招；左側有胡萬金販售 100 錢回春藥水。」' },
                { type: 'QA', qaId: 1 }
            ]
        });
        chests.push({ x: 320, y: 445, opened: false, name: '🎁 新手備戰百寶箱', coins: 200, potions: 1 });

        // 不會反擊的機關木人樁
        enemies.push(createEnemy(640, 360, '機關木人樁（練功用）', 'DUMMY', 99999, 0, false));

        portal = { x: 935, y: 310, w: 65, h: 120, target: 1, label: '下山入長安 ➔' };

    } else if (chapIdx === 1) {
        // 第一章：西京長安・紅拂夜奔 (左側為安全區)
        npcs.push({
            x: 165, y: 265, role: 'MERCHANT', name: '🧪 西域藥商・胡萬金',
            title: '【100錢補血藥水】', isMerchant: true
        });
        npcs.push({
            x: 295, y: 275, role: 'LIJING', name: '⚔️ 衛公・李靖',
            title: '【長安逆旅・考題 2】',
            dialogue: [
                { speaker: '李靖（李藥師）', role: 'LIJING', text: '「某今日以布衣之身前往司空楊素府第獻策，豈料楊素踞床而見，毫無匡扶天下之心！」' },
                { speaker: '李靖（李藥師）', role: 'LIJING', text: '「然而楊素身後有一執紅拂之佳人，竟對某注目良久…不知今夜會有何變故？」' },
                { type: 'QA', qaId: 2 }
            ]
        });
        npcs.push({
            x: 425, y: 280, role: 'HONGFU', name: '🌺 紅拂女・張出塵',
            title: '【紫衣夜奔・考題 3&4】',
            dialogue: [
                { speaker: '紅拂女（張出塵）', role: 'HONGFU', text: '「妾乃楊司空家妓張氏，排行第一。今日見郎君氣宇軒昂，深知楊素屍居餘氣，不足畏也！」' },
                { type: 'QA', qaId: 3 },
                { speaker: '紅拂女（張出塵）', role: 'HONGFU', text: '「絲蘿非獨生，願託喬木，故趁夜色來奔！但宇文府的护院追兵已至巷口，還請壯士助我二人突圍！」' },
                { type: 'QA', qaId: 4 }
            ]
        });
        chests.push({ x: 250, y: 455, opened: false, name: '📦 楊府密藏金箱', coins: 160, potions: 1 });

        // 右半部敵軍與守關 Boss
        enemies.push(createEnemy(620, 320, '宇文府惡霸', 'THUG', Math.round(160 * hpScale), 16, false));
        enemies.push(createEnemy(680, 420, '宇文府惡霸', 'THUG', Math.round(160 * hpScale), 16, false));
        enemies.push(createEnemy(820, 365, '宇文府護院總管・雷霸', 'BOSS_1', Math.round(680 * hpScale), 26, true));

        portal = { x: 940, y: 310, w: 65, h: 120, target: 2, label: '前往靈石客棧 ➔' };

    } else if (chapIdx === 2) {
        // 第二章：靈石客棧・風塵結義
        npcs.push({
            x: 165, y: 265, role: 'MERCHANT', name: '🧪 西域藥商・胡萬金',
            title: '【100錢補血藥水】', isMerchant: true
        });
        npcs.push({
            x: 340, y: 285, role: 'LIJING', name: '🐎 刷馬中的李靖',
            title: '【怒甚未決・考題 5】',
            dialogue: [
                { speaker: '李靖（李藥師）', role: 'LIJING', text: '「（緊握馬刷，額角青筋微跳）此赤髯漢子竟大剌剌投革囊於爐前，取枕臥看內人梳頭！某當真怒極，但未知其深淺，且看張氏如何應對…」' },
                { type: 'QA', qaId: 5 }
            ]
        });
        npcs.push({
            x: 475, y: 270, role: 'HONGFU', name: '🪮 梳頭的紅拂女',
            title: '【認兄結義・考題 6&7】',
            dialogue: [
                { speaker: '紅拂女（張出塵）', role: 'HONGFU', text: '「（一手握長髮，一手在背後輕搖示意李靖息怒）妾觀兄長龍虎之姿，亦姓張排行第三，今日得遇三兄，實乃天賜良緣！」' },
                { type: 'QA', qaId: 6 },
                { speaker: '虯髯客（張仲堅）', role: 'PLAYER', text: '「哈哈哈！一妹果真女中豪傑！李郎亦非庸碌之輩！來，某革囊中有下酒奇物，與二位共飲結拜！」' },
                { type: 'QA', qaId: 7 }
            ]
        });
        chests.push({ x: 520, y: 455, opened: false, name: '🥩 客棧行囊寶箱', coins: 180, potions: 1 });

        // 助戰夥伴紅拂女
        allies.push({ x: 260, y: 390, role: 'HONGFU', name: '紅拂女(助戰)', atkTimer: 0 });

        // 追兵與刺客
        enemies.push(createEnemy(690, 315, '大隋驍果鐵衛', 'GUARD', Math.round(210 * hpScale), 20, false));
        enemies.push(createEnemy(740, 425, '隋軍神臂弩手', 'ARCHER', Math.round(170 * hpScale), 22, false));
        enemies.push(createEnemy(835, 360, '大隋驍果鐵衛', 'GUARD', Math.round(210 * hpScale), 20, false));

        portal = { x: 940, y: 310, w: 65, h: 120, target: 3, label: '踏上汾河古道 ➔' };

    } else if (chapIdx === 3) {
        // 第三章：汾河古道・望氣尋龍
        npcs.push({
            x: 165, y: 265, role: 'MERCHANT', name: '🧪 西域藥商・胡萬金',
            title: '【100錢補血藥水】', isMerchant: true
        });
        npcs.push({
            x: 330, y: 265, role: 'STELE', name: '🪨 汾陽橋古石碑',
            title: '【望氣尋龍・考題 8&9】',
            dialogue: [
                { speaker: '汾陽橋古石碑', role: 'DAOIST', text: '「碑文記載：太原之地，紫氣沖霄。虯髯客與李靖夫婦相約於汾陽橋會合，欲往太原一探真龍虛實。」' },
                { type: 'QA', qaId: 8 },
                { speaker: '李靖（李藥師）', role: 'LIJING', text: '「三兄放心，某在太原有一故友，可為我等引見唐公之子李世民！」' },
                { type: 'QA', qaId: 9 }
            ]
        });
        chests.push({ x: 420, y: 455, opened: false, name: '📦 汾河軍餉寶箱', coins: 220, potions: 1 });

        allies.push({ x: 240, y: 400, role: 'LIJING', name: '李靖(助戰)', atkTimer: 0 });

        enemies.push(createEnemy(590, 310, '大隋驍果鐵衛', 'GUARD', Math.round(230 * hpScale), 22, false));
        enemies.push(createEnemy(650, 435, '隋軍神臂弩手', 'ARCHER', Math.round(190 * hpScale), 24, false));
        enemies.push(createEnemy(815, 365, '虎賁中郎將・麻叔謀', 'BOSS_2', Math.round(820 * hpScale), 30, true));

        portal = { x: 940, y: 310, w: 65, h: 120, target: 4, label: '進入太原行館 ➔' };

    } else if (chapIdx === 4) {
        // 第四章：太原行館・弈棋見真龍（全書最高潮）
        npcs.push({
            x: 155, y: 265, role: 'MERCHANT', name: '🧪 西域藥商・胡萬金',
            title: '【100錢補血藥水】', isMerchant: true
        });
        npcs.push({
            x: 315, y: 270, role: 'LISHIMIN', name: '👑 太原公子・李世民',
            title: '【真龍天子・考題 10】',
            dialogue: [
                { speaker: '太原公子・李世民', role: 'LISHIMIN', text: '「（不衫不履，裼裘而來，神氣揚揚，雙目似電）久聞劉兄言有奇士來訪，世民特來相見，諸位請坐！」' },
                { speaker: '虯髯客（張仲堅）', role: 'PLAYER', text: '「（暗自心驚，默然揖坐）此子年方二十，竟有如此威嚴龍鳳之姿…某今日方知天命所歸！」' },
                { type: 'QA', qaId: 10 }
            ]
        });
        npcs.push({
            x: 455, y: 270, role: 'DAOIST', name: '☯️ 峨嵋道士（師兄）',
            title: '【此局全輸矣・考題 11】',
            dialogue: [
                { speaker: '峨嵋道士', role: 'DAOIST', text: '「（望見李世民神采，慘然推開棋子）此局全輸矣！於此失卻局，奇哉！救無路矣！復奚言！」' },
                { type: 'QA', qaId: 11 },
                { speaker: '虯髯客（張仲堅）', role: 'PLAYER', text: '「李郎，此真天子也！十年間即當混一九州。門外大隋驍果衛大統領率軍欲對公子不利，待某先替太原掃除此獠！」' }
            ]
        });
        chests.push({ x: 380, y: 455, opened: false, name: '♟️ 太原紫金寶箱', coins: 260, potions: 2 });

        allies.push({ x: 230, y: 390, role: 'HONGFU', name: '紅拂女(助戰)', atkTimer: 0 });
        allies.push({ x: 270, y: 430, role: 'LIJING', name: '李靖(助戰)', atkTimer: 0 });

        enemies.push(createEnemy(640, 310, '隋軍神臂弩手', 'ARCHER', Math.round(210 * hpScale), 24, false));
        enemies.push(createEnemy(810, 365, '大隋驍果衛大統領・宇文成都', 'BOSS_3', Math.round(1050 * hpScale), 35, true));

        portal = { x: 940, y: 310, w: 65, h: 120, target: 5, label: '前往洛陽贈財 ➔' };

    } else if (chapIdx === 5) {
        // 第五章：東都洛陽・傾囊相授（大結局）
        npcs.push({
            x: 160, y: 265, role: 'MERCHANT', name: '🧪 西域藥商・胡萬金',
            title: '【100錢補血藥水】', isMerchant: true
        });
        npcs.push({
            x: 350, y: 275, role: 'LIJING', name: '📜 李靖與紅拂女',
            title: '【傾囊相授・考題 12】',
            dialogue: [
                { speaker: '虯髯客（張仲堅）', role: 'PLAYER', text: '「李郎、一妹！此二十床金銀奇珍與珪璋兵書，乃某半生積蓄。今真主已出，某留之無用，全數贈予二位，助李郎輔佐真龍開創太平盛世！」' },
                { speaker: '虯髯客（張仲堅）', role: 'PLAYER', text: '「今世界終了，某將往東南海外尋扶餘國自立為王。若十餘年後聞東南有異事，即某得志之秋也，二位當瀝酒東南相賀！」' },
                { type: 'QA', qaId: 12 },
                { speaker: '紅拂女 ＆ 李靖', role: 'HONGFU', text: '「三兄大恩大德，沒齒難忘！只要再破除前方最後的【天罡八陣圖劍靈】試煉，便可正式揚帆出海！」' }
            ]
        });
        chests.push({ x: 470, y: 455, opened: false, name: '💎 洛陽二十床奇珍箱', coins: 500, potions: 2 });

        allies.push({ x: 250, y: 390, role: 'HONGFU', name: '紅拂女(助戰)', atkTimer: 0 });
        allies.push({ x: 290, y: 430, role: 'LIJING', name: '李靖(助戰)', atkTimer: 0 });

        enemies.push(createEnemy(790, 365, '洛陽終極試煉・天罡八陣劍靈', 'BOSS_FINAL', Math.round(1200 * hpScale), 38, true));

        portal = { x: 940, y: 310, w: 65, h: 120, target: 99, label: '🏆 完成傳奇結算' };
    }

    updateUIHeader();
}

// --- 建立敵人與守關 Boss 實例 ---
function createEnemy(x, y, name, type, maxHp, atk, isBoss) {
    return {
        x, y,
        r: isBoss ? 34 : 22,
        name,
        type, // DUMMY, THUG, GUARD, ARCHER, BOSS_1, BOSS_2, BOSS_3, BOSS_FINAL
        hp: maxHp,
        maxHp,
        atk,
        isBoss,
        facing: -1,
        walkCycle: Math.random() * 10,
        hitFlash: 0,
        // Boss 專屬護體罡氣與二階段狂暴狀態
        poise: isBoss ? 200 : 0,
        maxPoise: isBoss ? 200 : 0,
        stunnedTimer: 0, // 破防虛弱計時
        enraged: false,  // 55% 血量二階段狂暴
        atkCooldown: 70 + Math.floor(Math.random() * 40),
        telegraph: null  // Boss 紅區預警殺招物件
    };
}

// --- 繪製六大章節高精細 2.5D 立體古風場景 (靜態細節離屏快取 + 動態光影粒子) ---
const bgStaticCache = {};
const ambientMotes = Array.from({ length: 34 }, (_, i) => ({
    x: (i * 137) % W,
    y: (i * 89) % H,
    r: 1.2 + (i % 3) * 0.9,
    speed: 0.25 + (i % 5) * 0.14,
    phase: i * 0.7
}));

function drawMountainLayer(c, yBase, amp, freq, phase, colorTop, colorBot, jagged = 0) {
    const grad = c.createLinearGradient(0, yBase - amp * 1.4, 0, yBase + 15);
    grad.addColorStop(0, colorTop);
    grad.addColorStop(1, colorBot);
    c.fillStyle = grad;
    c.beginPath();
    c.moveTo(0, yBase + 25);
    for (let x = 0; x <= W; x += 24) {
        const ridge = Math.sin(x * freq + phase) * amp
            + Math.cos(x * freq * 2.3 + phase * 1.7) * (amp * 0.42)
            + Math.sin(x * 0.06 + phase) * jagged;
        c.lineTo(x, yBase - Math.abs(ridge));
    }
    c.lineTo(W, yBase + 25);
    c.closePath();
    c.fill();
}

function drawPerspectiveFloor(c, topCol, midCol, botCol, lineCol, highlightCol, isCobble = false) {
    const floorGrad = c.createLinearGradient(0, 215, 0, H);
    floorGrad.addColorStop(0, topCol);
    floorGrad.addColorStop(0.45, midCol);
    floorGrad.addColorStop(1, botCol);
    c.fillStyle = floorGrad;
    c.fillRect(0, 215, W, H - 215);

    // 透視收斂點 (Vanishing Point)
    const vx = W * 0.5;
    const vy = 85;
    const rows = [215, 232, 252, 276, 304, 337, 376, 422, 476, 540, 555];

    for (let r = 0; r < rows.length - 1; r++) {
        const y1 = rows[r];
        const y2 = rows[r + 1];
        const t1 = (y1 - vy) / (H - vy);
        const t2 = (y2 - vy) / (H - vy);
        const cols = 14;
        const stagger = (r % 2) * 0.5;

        for (let i = -3; i <= cols + 2; i++) {
            const u1 = ((i + stagger) / cols - 0.5) * 1.65;
            const u2 = ((i + 1 + stagger) / cols - 0.5) * 1.65;
            const x1L = vx + u1 * W * t1;
            const x1R = vx + u2 * W * t1;
            const x2L = vx + u1 * W * t2;
            const x2R = vx + u2 * W * t2;

            // 石磚明暗變化製造凹凸感
            const hash = Math.abs(Math.sin((r + 1) * 12.9898 + (i + 5) * 78.233));
            c.fillStyle = hash > 0.6
                ? 'rgba(255, 255, 255, 0.028)'
                : (hash < 0.28 ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 245, 225, 0.01)');

            c.beginPath();
            c.moveTo(x1L, y1);
            c.lineTo(x1R, y1);
            c.lineTo(x2R, y2);
            c.lineTo(x2L, y2);
            c.closePath();
            c.fill();

            // 暗面磚縫
            c.strokeStyle = lineCol;
            c.lineWidth = isCobble ? 1.5 : 1.1;
            c.stroke();

            // 石磚上緣高光斜角 (Bevel highlight)
            c.strokeStyle = highlightCol;
            c.lineWidth = 1;
            c.beginPath();
            c.moveTo(x1L + 2, y1 + 1);
            c.lineTo(x1R - 2, y1 + 1);
            c.stroke();
        }
    }

    // 牆角環境光遮蔽陰影 (Ambient Occlusion)
    const ao = c.createLinearGradient(0, 215, 0, 255);
    ao.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
    ao.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = ao;
    c.fillRect(0, 215, W, 40);
}

function drawTangPillar(c, x, topY, botY, w, woodDark = '#3a0e0a', woodMid = '#7c1d13', woodHi = '#b45309') {
    // 地面投射陰影
    c.fillStyle = 'rgba(0, 0, 0, 0.45)';
    c.beginPath();
    c.ellipse(x + 6, botY + 3, w * 0.95, 6, 0, 0, Math.PI * 2);
    c.fill();

    // 柱身立體圓柱漸層
    const pGrad = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    pGrad.addColorStop(0, '#1a0604');
    pGrad.addColorStop(0.28, woodHi);
    pGrad.addColorStop(0.55, woodMid);
    pGrad.addColorStop(0.85, woodDark);
    pGrad.addColorStop(1, '#120402');
    c.fillStyle = pGrad;
    c.fillRect(x - w / 2, topY, w, botY - topY);

    // 柱身細微縱向木紋高光
    c.fillStyle = 'rgba(255, 220, 170, 0.14)';
    c.fillRect(x - w * 0.22, topY, 2.5, botY - topY);

    // 底部雕刻石柱礎 (立體斜角底座)
    const plinthGrad = c.createLinearGradient(x - w * 0.8, botY - 12, x + w * 0.8, botY + 2);
    plinthGrad.addColorStop(0, '#a8a29e');
    plinthGrad.addColorStop(0.4, '#78716c');
    plinthGrad.addColorStop(1, '#292524');
    c.fillStyle = plinthGrad;
    c.beginPath();
    c.moveTo(x - w * 0.62, botY - 12);
    c.lineTo(x + w * 0.62, botY - 12);
    c.lineTo(x + w * 0.85, botY + 2);
    c.lineTo(x - w * 0.85, botY + 2);
    c.closePath();
    c.fill();
    c.strokeStyle = '#1c1917';
    c.lineWidth = 1;
    c.stroke();

    // 柱頭鎏金箍與斗拱
    c.fillStyle = '#d97706';
    c.fillRect(x - w * 0.62, topY + 2, w * 1.24, 6);
    c.fillStyle = '#fde047';
    c.fillRect(x - w * 0.56, topY + 2, w * 0.45, 2);

    // 斗拱層疊木塊
    c.fillStyle = '#451a03';
    c.fillRect(x - w * 0.9, topY - 12, w * 1.8, 7);
    c.fillStyle = '#78350f';
    c.fillRect(x - w * 1.2, topY - 18, w * 2.4, 7);
    c.strokeStyle = '#b45309';
    c.lineWidth = 1;
    c.strokeRect(x - w * 1.2, topY - 18, w * 2.4, 7);
}

function drawRoofCorridor(c, roofY, tileDark = '#1c1917', tileLight = '#44403c', trimGold = '#d97706', startX = 0, endX = W) {
    const spanW = endX - startX;
    // 屋簷陰影投射在背牆上
    const eaveShadow = c.createLinearGradient(0, roofY, 0, roofY + 34);
    eaveShadow.addColorStop(0, 'rgba(0,0,0,0.72)');
    eaveShadow.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = eaveShadow;
    c.fillRect(startX, roofY, spanW, 34);

    // 橫樑與檐下枋
    const beamGrad = c.createLinearGradient(0, roofY - 16, 0, roofY + 4);
    beamGrad.addColorStop(0, '#5c1912');
    beamGrad.addColorStop(0.5, '#7f1d1d');
    beamGrad.addColorStop(1, '#290a07');
    c.fillStyle = beamGrad;
    c.fillRect(startX, roofY - 14, spanW, 18);
    c.fillStyle = trimGold;
    c.fillRect(startX, roofY + 2, spanW, 3);

    // 飛簷筒瓦屋頂 (若非滿版則於 endX 處翹起飛簷)
    const roofGrad = c.createLinearGradient(0, 0, 0, roofY - 10);
    roofGrad.addColorStop(0, '#0c0a09');
    roofGrad.addColorStop(0.6, tileDark);
    roofGrad.addColorStop(1, tileLight);
    c.fillStyle = roofGrad;
    c.beginPath();
    c.moveTo(startX, 0);
    if (endX < W) {
        c.lineTo(endX - 28, 0);
        c.quadraticCurveTo(endX - 6, roofY - 24, endX + 18, roofY - 26);
        c.quadraticCurveTo(endX + 4, roofY - 10, endX, roofY - 10);
    } else {
        c.lineTo(endX, 0);
        c.lineTo(endX, roofY - 12);
    }
    c.lineTo(startX, roofY - 12);
    c.closePath();
    c.fill();

    // 瓦壟立體條紋與圓形金邊瓦當
    for (let x = startX; x < endX - 10; x += 22) {
        c.fillStyle = 'rgba(255,255,255,0.06)';
        c.fillRect(x + 2, 0, 5, roofY - 14);
        c.fillStyle = 'rgba(0,0,0,0.35)';
        c.fillRect(x + 14, 0, 4, roofY - 14);

        // 瓦當圓盤
        c.fillStyle = '#292524';
        c.beginPath();
        c.arc(x + 11, roofY - 12, 7.5, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = trimGold;
        c.lineWidth = 1.2;
        c.stroke();
    }
}

function drawBalustrade(c, y, startX, endX, railCol = '#57534e', hiCol = '#a8a29e') {
    c.fillStyle = 'rgba(0,0,0,0.35)';
    c.fillRect(startX, y - 4, endX - startX, 8);
    const rGrad = c.createLinearGradient(0, y - 28, 0, y);
    rGrad.addColorStop(0, hiCol);
    rGrad.addColorStop(0.35, railCol);
    rGrad.addColorStop(1, '#1c1917');
    c.fillStyle = rGrad;
    c.fillRect(startX, y - 26, endX - startX, 5);
    c.fillRect(startX, y - 8, endX - startX, 8);
    for (let x = startX + 14; x < endX; x += 48) {
        c.fillStyle = railCol;
        c.fillRect(x - 4, y - 32, 8, 32);
        c.fillStyle = hiCol;
        c.beginPath();
        c.arc(x, y - 34, 5, 0, Math.PI * 2);
        c.fill();
        // 欄板鏤空花紋
        if (x + 44 < endX) {
            c.strokeStyle = railCol;
            c.lineWidth = 2;
            c.strokeRect(x + 8, y - 21, 32, 12);
        }
    }
}

function getStaticBackground(chap) {
    if (bgStaticCache[chap]) return bgStaticCache[chap];
    const off = document.createElement('canvas');
    off.width = W;
    off.height = H;
    const c = off.getContext('2d');

    if (chap === 0) {
        // 序章：終南山・俠隱備戰大廳
        const sky = c.createLinearGradient(0, 0, 0, 215);
        sky.addColorStop(0, '#091a16');
        sky.addColorStop(0.55, '#133128');
        sky.addColorStop(1, '#285242');
        c.fillStyle = sky;
        c.fillRect(0, 0, W, 215);

        // 晨曦日輪
        const sunGlow = c.createRadialGradient(780, 108, 10, 780, 108, 135);
        sunGlow.addColorStop(0, 'rgba(254, 240, 138, 0.7)');
        sunGlow.addColorStop(0.4, 'rgba(245, 158, 11, 0.24)');
        sunGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
        c.fillStyle = sunGlow;
        c.fillRect(580, 0, 444, 215);

        // 多重水墨遠山
        drawMountainLayer(c, 185, 58, 0.008, 0.3, '#1f4a3d', '#112921', 4);
        drawMountainLayer(c, 200, 44, 0.013, 2.1, '#15382c', '#0b1f18', 7);
        drawMountainLayer(c, 215, 28, 0.019, 4.4, '#0c241b', '#07140f', 5);

        // 山腰古亭飛簷剪影
        c.fillStyle = '#0d1f18';
        c.fillRect(735, 116, 46, 26);
        c.beginPath();
        c.moveTo(720, 118); c.quadraticCurveTo(758, 92, 796, 118); c.closePath();
        c.fill();

        // 地面透視青石演武場
        drawPerspectiveFloor(c, '#252420', '#1d1b18', '#11100e', 'rgba(0,0,0,0.45)', 'rgba(255,245,210,0.06)');

        // 石造雕花欄杆與山門廊柱
        drawBalustrade(c, 215, 0, W, '#57534e', '#a8a29e');
        drawRoofCorridor(c, 58, '#1c1917', '#3f3f46', '#d97706');
        [85, 315, 545, 775, 955].forEach(px => drawTangPillar(c, px, 60, 215, 22, '#3a1a0d', '#6b2c12', '#b45309'));

        // 背廊兵器架 (增添演武備戰氛圍)
        [155, 480].forEach(rx => {
            c.fillStyle = '#451a03';
            c.fillRect(rx - 28, 145, 56, 6);
            c.fillRect(rx - 24, 145, 5, 68);
            c.fillRect(rx + 19, 145, 5, 68);
            for (let s = -16; s <= 16; s += 11) {
                c.fillStyle = '#cbd5e1';
                c.fillRect(rx + s, 128, 2.5, 68);
                c.fillStyle = '#dc2626';
                c.fillRect(rx + s - 1.5, 134, 5.5, 5);
            }
        });

        // 序章立體太極演武石台 (640, 370)
        c.save();
        c.translate(640, 370);
        c.scale(1, 0.58); // 2.5D 透視壓扁成真實地面圓台
        const platGrad = c.createRadialGradient(-25, -25, 15, 0, 0, 125);
        platGrad.addColorStop(0, '#44403c');
        platGrad.addColorStop(0.75, '#292524');
        platGrad.addColorStop(1, '#1c1917');
        // 石台厚度斜邊
        c.fillStyle = '#0c0a09';
        c.beginPath(); c.arc(0, 14, 126, 0, Math.PI * 2); c.fill();
        c.fillStyle = platGrad;
        c.beginPath(); c.arc(0, 0, 125, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#d97706';
        c.lineWidth = 4;
        c.stroke();
        // 太極陰陽刻紋
        c.fillStyle = 'rgba(250, 204, 21, 0.14)';
        c.beginPath(); c.arc(0, 0, 86, -Math.PI / 2, Math.PI / 2); c.fill();
        c.fillStyle = 'rgba(15, 23, 42, 0.45)';
        c.beginPath(); c.arc(0, 0, 86, Math.PI / 2, Math.PI * 1.5); c.fill();
        c.beginPath(); c.arc(0, -43, 43, 0, Math.PI * 2); c.fillStyle = 'rgba(250, 204, 21, 0.14)'; c.fill();
        c.beginPath(); c.arc(0, 43, 43, 0, Math.PI * 2); c.fillStyle = 'rgba(15, 23, 42, 0.45)'; c.fill();
        c.restore();

    } else if (chap === 1) {
        // 第一章：西京長安・紅拂夜奔 (長安月夜、楊素高府、燈火巷陌)
        const sky = c.createLinearGradient(0, 0, 0, 215);
        sky.addColorStop(0, '#050816');
        sky.addColorStop(0.55, '#13162d');
        sky.addColorStop(1, '#261833');
        c.fillStyle = sky;
        c.fillRect(0, 0, W, 215);

        // 皎潔長安明月與月暈 (位於右側開放夜空)
        const moonGlow = c.createRadialGradient(860, 68, 16, 860, 68, 135);
        moonGlow.addColorStop(0, 'rgba(254, 249, 195, 0.88)');
        moonGlow.addColorStop(0.28, 'rgba(226, 232, 240, 0.28)');
        moonGlow.addColorStop(1, 'rgba(30, 41, 59, 0)');
        c.fillStyle = moonGlow;
        c.fillRect(680, 0, 344, 205);
        c.fillStyle = '#fefce8';
        c.beginPath(); c.arc(860, 68, 22, 0, Math.PI * 2); c.fill();

        // 遠景長安重樓與城闕剪影
        c.fillStyle = '#0c0d1c';
        c.fillRect(600, 125, 160, 90);
        c.beginPath(); c.moveTo(580, 128); c.quadraticCurveTo(680, 96, 780, 128); c.closePath(); c.fill();
        c.fillRect(645, 88, 70, 38);
        c.beginPath(); c.moveTo(628, 92); c.quadraticCurveTo(680, 68, 732, 92); c.closePath(); c.fill();

        // 地面暗青夜街石板
        drawPerspectiveFloor(c, '#1e1c24', '#16151c', '#0d0c12', 'rgba(0,0,0,0.6)', 'rgba(148,163,184,0.08)', true);

        // 左側：楊素司空府朱紅高牆與暖光雕花窗欞
        const wallGrad = c.createLinearGradient(0, 62, 0, 215);
        wallGrad.addColorStop(0, '#3b1512');
        wallGrad.addColorStop(1, '#240b09');
        c.fillStyle = wallGrad;
        c.fillRect(0, 62, 540, 153);
        // 牆基石條
        c.fillStyle = '#44403c';
        c.fillRect(0, 195, 540, 20);
        // 透出暖光的雕花窗格 (楊府夜宴)
        [120, 270, 420].forEach(wx => {
            c.fillStyle = '#fef08a';
            c.fillRect(wx - 28, 102, 56, 56);
            const winGlow = c.createRadialGradient(wx, 130, 8, wx, 130, 68);
            winGlow.addColorStop(0, 'rgba(251, 191, 36, 0.35)');
            winGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
            c.fillStyle = winGlow;
            c.fillRect(wx - 70, 65, 140, 140);
            // 窗格木條
            c.strokeStyle = '#451a03';
            c.lineWidth = 3;
            c.strokeRect(wx - 28, 102, 56, 56);
            c.lineWidth = 2;
            c.beginPath();
            c.moveTo(wx - 10, 102); c.lineTo(wx - 10, 158);
            c.moveTo(wx + 10, 102); c.lineTo(wx + 10, 158);
            c.moveTo(wx - 28, 120); c.lineTo(wx + 28, 120);
            c.moveTo(wx - 28, 140); c.lineTo(wx + 28, 140);
            c.stroke();
        });

        drawRoofCorridor(c, 58, '#171717', '#334155', '#d97706', 0, 560);
        [75, 220, 365, 515].forEach(px => drawTangPillar(c, px, 60, 215, 20, '#3a0e0a', '#7f1d1d', '#b45309'));
        // 右側長安夜街矮欄
        drawBalustrade(c, 215, 540, W, '#44403c', '#78716c');

    } else if (chap === 2) {
        // 第二章：靈石客棧・風塵結義 (溫馨粗獷的唐代旅舍大堂)
        const wallGrad = c.createLinearGradient(0, 0, 0, 215);
        wallGrad.addColorStop(0, '#1e1008');
        wallGrad.addColorStop(0.5, '#3b2010');
        wallGrad.addColorStop(1, '#261409');
        c.fillStyle = wallGrad;
        c.fillRect(0, 0, W, 215);

        // 室內木格壁板與夯土牆肌理
        c.fillStyle = '#4a2c18';
        c.fillRect(0, 75, W, 140);
        for (let wx = 0; wx < W; wx += 96) {
            c.strokeStyle = '#291509';
            c.lineWidth = 3;
            c.strokeRect(wx, 75, 96, 140);
        }

        // 左側：客棧馬廄木柵欄與乾草堆 (李靖刷馬典故)
        c.fillStyle = '#78350f';
        c.fillRect(35, 130, 155, 85);
        c.fillStyle = '#ca8a04';
        c.beginPath(); c.arc(78, 208, 32, Math.PI, Math.PI * 2); c.fill();
        c.fillStyle = '#eab308';
        c.beginPath(); c.arc(92, 210, 24, Math.PI, Math.PI * 2); c.fill();

        // 中間：客棧酒櫃與「酒」字布招、大酒罈
        c.fillStyle = '#291509';
        c.fillRect(280, 92, 230, 123);
        c.fillStyle = '#5c2d14';
        c.fillRect(288, 136, 214, 7);
        c.fillRect(288, 178, 214, 7);
        for (let j = 0; j < 5; j++) {
            const jx = 312 + j * 42;
            const jarGrad = c.createRadialGradient(jx - 3, 122, 2, jx, 124, 14);
            jarGrad.addColorStop(0, '#b45309');
            jarGrad.addColorStop(1, '#451a03');
            c.fillStyle = jarGrad;
            c.beginPath(); c.ellipse(jx, 124, 11, 13, 0, 0, Math.PI * 2); c.fill();
            c.fillStyle = '#dc2626';
            c.fillRect(jx - 6, 109, 12, 4);
        }
        // 酒旗
        c.fillStyle = '#991b1b';
        c.fillRect(545, 75, 34, 64);
        c.strokeStyle = '#fbbf24';
        c.lineWidth = 1.5;
        c.strokeRect(548, 78, 28, 58);
        c.fillStyle = '#fef08a';
        c.font = 'bold 18px "Noto Serif TC", serif';
        c.textAlign = 'center';
        c.fillText('酒', 562, 115);

        // 右側：山水題詩掛軸
        c.fillStyle = '#fef3c7';
        c.fillRect(685, 86, 62, 102);
        c.strokeStyle = '#78350f';
        c.lineWidth = 4;
        c.strokeRect(685, 86, 62, 102);
        c.fillStyle = '#57534e';
        c.beginPath(); c.moveTo(692, 165); c.lineTo(712, 128); c.lineTo(736, 165); c.closePath(); c.fill();

        drawPerspectiveFloor(c, '#322015', '#25170f', '#140c08', 'rgba(0,0,0,0.55)', 'rgba(251,191,36,0.06)');
        drawRoofCorridor(c, 58, '#291509', '#452310', '#d97706');
        [65, 255, 615, 835, 975].forEach(px => drawTangPillar(c, px, 60, 215, 22, '#291206', '#5c280e', '#9a3412'));

        // (415, 345) 立體石砌火塘底座與鐵鍋支架
        c.save();
        c.translate(415, 345);
        c.fillStyle = 'rgba(0,0,0,0.55)';
        c.beginPath(); c.ellipse(4, 10, 38, 20, 0, 0, Math.PI * 2); c.fill();
        const pitGrad = c.createRadialGradient(-8, -6, 4, 0, 0, 34);
        pitGrad.addColorStop(0, '#78716c');
        pitGrad.addColorStop(1, '#292524');
        c.fillStyle = pitGrad;
        c.beginPath(); c.ellipse(0, 0, 34, 18, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#57534e';
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = '#1c1917';
        c.beginPath(); c.ellipse(0, 0, 23, 11, 0, 0, Math.PI * 2); c.fill();
        c.restore();

    } else if (chap === 3) {
        // 第三章：汾河古道・望氣尋龍 (蒼茫暮色、汾水石橋、太原紫氣沖霄)
        const sky = c.createLinearGradient(0, 0, 0, 175);
        sky.addColorStop(0, '#09192b');
        sky.addColorStop(0.6, '#153a52');
        sky.addColorStop(1, '#285e75');
        c.fillStyle = sky;
        c.fillRect(0, 0, W, 175);

        // 東北方天際「太原紫氣沖霄」光柱
        const qiGrad = c.createRadialGradient(780, 125, 10, 780, 80, 210);
        qiGrad.addColorStop(0, 'rgba(217, 70, 239, 0.52)');
        qiGrad.addColorStop(0.45, 'rgba(250, 204, 21, 0.24)');
        qiGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        c.fillStyle = qiGrad;
        c.fillRect(520, 0, 504, 175);

        // 層疊遠山
        drawMountainLayer(c, 155, 52, 0.008, 1.4, '#1d445c', '#0e283b', 5);
        drawMountainLayer(c, 165, 32, 0.014, 3.8, '#102d42', '#0a1c2b', 4);

        // 汾河水面 (Y: 158 ~ 215)
        const riverGrad = c.createLinearGradient(0, 158, 0, 215);
        riverGrad.addColorStop(0, '#0e4a63');
        riverGrad.addColorStop(0.5, '#0c627d');
        riverGrad.addColorStop(1, '#083344');
        c.fillStyle = riverGrad;
        c.fillRect(0, 158, W, 57);

        // 遠處汾陽古石拱橋
        c.fillStyle = '#44403c';
        c.beginPath();
        c.moveTo(470, 178);
        c.quadraticCurveTo(610, 126, 750, 178);
        c.lineTo(750, 198);
        c.lineTo(670, 198);
        c.arc(610, 198, 60, 0, Math.PI, true);
        c.lineTo(470, 198);
        c.closePath();
        c.fill();
        c.strokeStyle = '#a8a29e';
        c.lineWidth = 2;
        c.stroke();

        // 河岸石砌護欄
        drawPerspectiveFloor(c, '#2d2a24', '#22201b', '#14130f', 'rgba(0,0,0,0.48)', 'rgba(255,255,255,0.06)');
        drawBalustrade(c, 215, 0, W, '#67625c', '#b6b0a8');

    } else if (chap === 4) {
        // 第四章：太原行館・弈棋見真龍 (華貴朱漆大殿、山水屏風、漢白玉圍棋桌)
        const hallGrad = c.createLinearGradient(0, 0, 0, 215);
        hallGrad.addColorStop(0, '#22090c');
        hallGrad.addColorStop(0.5, '#471316');
        hallGrad.addColorStop(1, '#2b0d0e');
        c.fillStyle = hallGrad;
        c.fillRect(0, 0, W, 215);

        // 中央大型三摺山水金漆屏風
        c.fillStyle = '#1c1917';
        c.fillRect(320, 74, 384, 140);
        for (let p = 0; p < 3; p++) {
            const px = 326 + p * 126;
            const scrGrad = c.createLinearGradient(px, 80, px, 208);
            scrGrad.addColorStop(0, '#fef3c7');
            scrGrad.addColorStop(1, '#d97706');
            c.fillStyle = scrGrad;
            c.fillRect(px, 80, 120, 128);
            c.strokeStyle = '#78350f';
            c.lineWidth = 3;
            c.strokeRect(px, 80, 120, 128);
            // 屏風內水墨松嶽
            c.fillStyle = 'rgba(41, 37, 36, 0.55)';
            c.beginPath();
            c.moveTo(px + 6, 204);
            c.lineTo(px + 42, 130 + p * 10);
            c.lineTo(px + 86, 155 - p * 8);
            c.lineTo(px + 114, 204);
            c.closePath();
            c.fill();
        }

        // 左右龍紋錦旗與青銅燭台
        [150, 874].forEach(bx => {
            c.fillStyle = '#7f1d1d';
            c.fillRect(bx - 24, 72, 48, 118);
            c.strokeStyle = '#fbbf24';
            c.lineWidth = 2;
            c.strokeRect(bx - 20, 76, 40, 110);
            c.fillStyle = '#fbbf24';
            c.beginPath(); c.arc(bx, 125, 12, 0, Math.PI * 2); c.fill();
            // 燭台座
            c.fillStyle = '#b45309';
            c.fillRect(bx - 10, 204, 20, 11);
            c.fillRect(bx - 3, 158, 6, 46);
            c.fillStyle = '#fde047';
            c.fillRect(bx - 8, 154, 16, 5);
        });

        drawPerspectiveFloor(c, '#312118', '#241711', '#140c08', 'rgba(0,0,0,0.52)', 'rgba(253,224,71,0.06)');
        drawRoofCorridor(c, 58, '#1f0b0b', '#451212', '#fbbf24');
        [65, 255, 769, 959].forEach(px => drawTangPillar(c, px, 60, 215, 24, '#450a0a', '#991b1b', '#f59e0b'));

        // (385, 315) 立體漢白玉圍棋桌 (含陰影、木雕桌腳、透視棋盤與黑白光澤棋子)
        c.save();
        c.translate(385, 315);
        c.fillStyle = 'rgba(0,0,0,0.5)';
        c.beginPath(); c.ellipse(4, 22, 44, 16, 0, 0, Math.PI * 2); c.fill();
        // 桌腳
        c.fillStyle = '#451a03';
        c.fillRect(-30, 4, 8, 22);
        c.fillRect(22, 4, 8, 22);
        // 漢白玉桌面厚度與透視梯形
        c.fillStyle = '#78716c';
        c.beginPath();
        c.moveTo(-40, 4); c.lineTo(40, 4); c.lineTo(40, 11); c.lineTo(-40, 11); c.closePath(); c.fill();
        const jadeTop = c.createLinearGradient(-34, -22, 34, 4);
        jadeTop.addColorStop(0, '#fafaf9');
        jadeTop.addColorStop(1, '#d6d3d1');
        c.fillStyle = jadeTop;
        c.beginPath();
        c.moveTo(-30, -22); c.lineTo(30, -22); c.lineTo(40, 4); c.lineTo(-40, 4); c.closePath(); c.fill();
        c.strokeStyle = '#92400e';
        c.lineWidth = 2;
        c.stroke();
        // 棋盤經緯線
        c.strokeStyle = 'rgba(28, 25, 23, 0.45)';
        c.lineWidth = 0.9;
        for (let g = -2; g <= 2; g++) {
            c.beginPath(); c.moveTo(g * 9, -18); c.lineTo(g * 11.5, 1); c.stroke();
            c.beginPath(); c.moveTo(-26, -9 + g * 4); c.lineTo(26, -9 + g * 4); c.stroke();
        }
        // 立體黑白棋子
        [[-12, -10, '#1c1917'], [9, -4, '#1c1917'], [-4, -2, '#1c1917'], [5, -12, '#ffffff'], [-9, -3, '#ffffff'], [16, -9, '#ffffff']].forEach(([sx, sy, col]) => {
            c.fillStyle = col;
            c.beginPath(); c.ellipse(sx, sy, 3.6, 2.5, 0, 0, Math.PI * 2); c.fill();
            c.fillStyle = col === '#ffffff' ? '#d6d3d1' : 'rgba(255,255,255,0.45)';
            c.beginPath(); c.arc(sx - 1, sy - 0.8, 1.1, 0, Math.PI * 2); c.fill();
        });
        c.restore();

    } else {
        // 第五章：東都洛陽・傾囊相授 (金色曙光、海帆遠影、二十床奇珍、天罡劍陣)
        const sky = c.createLinearGradient(0, 0, 0, 215);
        sky.addColorStop(0, '#291206');
        sky.addColorStop(0.5, '#6b2f0e');
        sky.addColorStop(1, '#b45309');
        c.fillStyle = sky;
        c.fillRect(0, 0, W, 215);

        // 東方破曉烈陽與光芒 (位於右側海港天際)
        const dawn = c.createRadialGradient(860, 88, 14, 860, 88, 220);
        dawn.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
        dawn.addColorStop(0.35, 'rgba(245, 158, 11, 0.38)');
        dawn.addColorStop(1, 'rgba(180, 83, 9, 0)');
        c.fillStyle = dawn;
        c.fillRect(540, 0, 484, 215);
        c.fillStyle = '#fef9c3';
        c.beginPath(); c.arc(860, 88, 24, 0, Math.PI * 2); c.fill();

        // 遠海與十萬海帆剪影 (預告虯髯客揚帆入扶餘國)
        const seaG = c.createLinearGradient(0, 155, 0, 215);
        seaG.addColorStop(0, '#78350f'); seaG.addColorStop(1, '#451a03');
        c.fillStyle = seaG;
        c.fillRect(0, 155, W, 60);
        [635, 755, 905].forEach((sx, idx) => {
            const sc = 0.85 + idx * 0.14;
            c.save();
            c.translate(sx, 166);
            c.scale(sc, sc);
            c.fillStyle = '#1c1008';
            c.beginPath(); c.moveTo(-28, 0); c.lineTo(28, 0); c.lineTo(18, 12); c.lineTo(-20, 12); c.closePath(); c.fill();
            c.fillRect(-1.5, -48, 3, 48);
            c.fillStyle = 'rgba(254, 243, 199, 0.45)';
            c.beginPath(); c.moveTo(2, -45); c.quadraticCurveTo(22, -26, 18, -6); c.lineTo(2, -8); c.closePath(); c.fill();
            c.restore();
        });

        drawPerspectiveFloor(c, '#332519', '#251a11', '#140e09', 'rgba(0,0,0,0.48)', 'rgba(253,224,71,0.08)');
        drawBalustrade(c, 215, 0, W, '#78350f', '#d97706');
        drawRoofCorridor(c, 58, '#291509', '#5c2d14', '#fbbf24', 0, 585);
        [80, 320, 550].forEach(px => drawTangPillar(c, px, 60, 215, 22, '#451a03', '#92400e', '#fbbf24'));

        // 背廊「二十床金銀奇珍」堆疊木箱與珠寶光澤
        [155, 215, 420].forEach((tx, idx) => {
            c.fillStyle = '#78350f';
            c.fillRect(tx, 174, 42, 34);
            c.strokeStyle = '#fbbf24';
            c.lineWidth = 2;
            c.strokeRect(tx, 174, 42, 34);
            c.fillStyle = '#fde047';
            c.fillRect(tx + 17, 184, 8, 8);
            if (idx % 2 === 0) {
                c.fillStyle = '#92400e';
                c.fillRect(tx + 8, 148, 32, 26);
                c.strokeRect(tx + 8, 148, 32, 26);
            }
        });
    }

    bgStaticCache[chap] = off;
    return off;
}

function drawBackgroundScene(chap) {
    // 若玩家上傳了自訂地圖背景，優先繪製自訂地圖
    if (customImages.maps[chap]) {
        ctx.drawImage(customImages.maps[chap], 0, 0, W, H);
    } else {
        // 1. 繪製高精細快取靜態立體場景
        ctx.drawImage(getStaticBackground(chap), 0, 0);

        // 2. 動態光線、波光、火光、宮燈與環境特效
        // 頂部廊下搖曳宮燈與立體地面光斑 (非第3章全露天場景)
        const lanternXs = chap === 3 ? []
            : (chap === 1 ? [145, 290, 440]
                : (chap === 5 ? [175, 430] : [175, 430, 665, 875]));
        lanternXs.forEach(x => {
            const swing = Math.sin(globalTick * 0.04 + x * 0.05) * 4.5;
            const lx = x + swing;
            const ly = 96;

            // 光錐灑落至地面光斑
            const floorGlow = ctx.createRadialGradient(lx, 232, 5, lx, 232, 58);
            floorGlow.addColorStop(0, 'rgba(251, 191, 36, 0.16)');
            floorGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
            ctx.fillStyle = floorGlow;
            ctx.beginPath(); ctx.ellipse(lx, 232, 58, 18, 0, 0, Math.PI * 2); ctx.fill();

            // 燈籠周圍光暈
            const glow = ctx.createRadialGradient(lx, ly, 3, lx, ly, 46);
            glow.addColorStop(0, 'rgba(253, 224, 71, 0.62)');
            glow.addColorStop(0.5, 'rgba(245, 158, 11, 0.22)');
            glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath(); ctx.arc(lx, ly, 46, 0, Math.PI * 2); ctx.fill();

            // 掛繩與立體流蘇紅燈籠
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.moveTo(x, 60); ctx.lineTo(lx, ly - 15); ctx.stroke();

            const lanGrad = ctx.createRadialGradient(lx - 3, ly - 4, 2, lx, ly, 16);
            lanGrad.addColorStop(0, '#fef08a');
            lanGrad.addColorStop(0.45, '#ef4444');
            lanGrad.addColorStop(1, '#7f1d1d');
            ctx.fillStyle = lanGrad;
            ctx.beginPath(); ctx.ellipse(lx, ly, 11.5, 15, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.fillStyle = '#d97706';
            ctx.fillRect(lx - 5, ly - 16, 10, 3.5);
            ctx.fillRect(lx - 5, ly + 13, 10, 3.5);
            // 紅流蘇
            ctx.strokeStyle = '#dc2626';
            ctx.beginPath(); ctx.moveTo(lx, ly + 16); ctx.lineTo(lx + swing * 0.4, ly + 25); ctx.stroke();
        });

        // 章節專屬動態層
        if (chap === 0) {
            // 序章：太極陣微光旋轉符環
            ctx.save();
            ctx.translate(640, 370);
            ctx.scale(1, 0.58);
            ctx.rotate(globalTick * 0.008);
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
            ctx.lineWidth = 2.5;
            ctx.setLineDash([14, 10]);
            ctx.beginPath(); ctx.arc(0, 0, 106, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
        } else if (chap === 1) {
            // 長安夜奔：斜照清冷月光束
            ctx.save();
            const ray = ctx.createLinearGradient(840, 50, 560, 420);
            ray.addColorStop(0, 'rgba(226, 232, 240, 0.11)');
            ray.addColorStop(1, 'rgba(226, 232, 240, 0)');
            ctx.fillStyle = ray;
            ctx.beginPath();
            ctx.moveTo(815, 45); ctx.lineTo(905, 45);
            ctx.lineTo(660, 450); ctx.lineTo(440, 450);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        } else if (chap === 2) {
            // 靈石客棧：火塘跳動烈焰、暖光暈與蒸騰白氣
            ctx.save();
            ctx.translate(415, 345);
            const fGlow = ctx.createRadialGradient(0, -6, 6, 0, 0, 95);
            fGlow.addColorStop(0, 'rgba(251, 146, 60, 0.42)');
            fGlow.addColorStop(1, 'rgba(251, 146, 60, 0)');
            ctx.fillStyle = fGlow;
            ctx.beginPath(); ctx.ellipse(0, 0, 95, 52, 0, 0, Math.PI * 2); ctx.fill();

            const flicker = Math.sin(globalTick * 0.28) * 3;
            ctx.fillStyle = '#ea580c';
            ctx.beginPath();
            ctx.moveTo(-14, 2); ctx.quadraticCurveTo(-8, -22 - flicker, 0, -26 - flicker);
            ctx.quadraticCurveTo(10, -20, 14, 2); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.moveTo(-7, 2); ctx.quadraticCurveTo(0, -16 - flicker * 0.6, 7, 2); ctx.closePath(); ctx.fill();

            ctx.fillStyle = '#fde047';
            ctx.font = 'bold 11px "Noto Serif TC", serif';
            ctx.textAlign = 'center';
            ctx.fillText('🔥 客棧爐火', 0, 32);
            ctx.restore();
        } else if (chap === 3) {
            // 汾河古道：動態河面鱗光與垂柳擺動
            for (let i = 0; i < 18; i++) {
                const wx = ((i * 78 + globalTick * (0.65 + (i % 3) * 0.25)) % (W + 60)) - 30;
                const wy = 166 + (i % 5) * 9;
                ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
                ctx.lineWidth = 1.4;
                ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + 24 + (i % 3) * 8, wy); ctx.stroke();
            }
            // 兩岸垂柳絲絛
            [45, 95, 915, 970].forEach((lx, idx) => {
                const sway = Math.sin(globalTick * 0.035 + idx) * 9;
                ctx.strokeStyle = '#15803d';
                ctx.lineWidth = 2.5;
                for (let b = -18; b <= 18; b += 9) {
                    ctx.beginPath();
                    ctx.moveTo(lx + b * 0.4, 0);
                    ctx.quadraticCurveTo(lx + b + sway * 0.5, 55, lx + b + sway, 118 + (Math.abs(b) % 15));
                    ctx.stroke();
                }
            });
        } else if (chap === 4) {
            // 太原行館：燭台火苗閃爍 + 漢白玉棋局標籤
            [150, 874].forEach(bx => {
                const fl = Math.sin(globalTick * 0.25 + bx) * 2;
                const cGlow = ctx.createRadialGradient(bx, 146, 2, bx, 146, 36);
                cGlow.addColorStop(0, 'rgba(253, 224, 71, 0.55)');
                cGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
                ctx.fillStyle = cGlow;
                ctx.beginPath(); ctx.arc(bx, 146, 36, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#fef08a';
                ctx.beginPath(); ctx.ellipse(bx, 147, 3.5, 6 + fl * 0.4, 0, 0, Math.PI * 2); ctx.fill();
            });
            ctx.save();
            ctx.fillStyle = '#fde047';
            ctx.font = 'bold 11px "Noto Serif TC", serif';
            ctx.textAlign = 'center';
            ctx.fillText('♟️ 太原生死棋局', 385, 354);
            ctx.restore();
        } else if (chap === 5) {
            // 東都洛陽：天罡八陣圖動態旋轉劍陣符紋
            ctx.save();
            ctx.translate(790, 365);
            ctx.scale(1, 0.56);
            ctx.rotate(-globalTick * 0.012);
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(0, 0, 128, 0, Math.PI * 2); ctx.stroke();
            ctx.setLineDash([12, 8]);
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
            ctx.beginPath(); ctx.arc(0, 0, 96, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
        }

        // 漂浮古風塵埃 / 螢火 / 曙光金粉
        ctx.save();
        ambientMotes.forEach(m => {
            const mx = (m.x + globalTick * m.speed) % W;
            const my = m.y + Math.sin(globalTick * 0.03 + m.phase) * 12;
            ctx.fillStyle = chap === 1 ? 'rgba(186, 230, 253, 0.32)'
                : (chap === 3 ? 'rgba(216, 180, 254, 0.35)' : 'rgba(253, 224, 71, 0.32)');
            ctx.beginPath();
            ctx.arc(mx, my, m.r, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.restore();
    }

    // 3. 繪製右側立體石拱傳送門
    if (portal) {
        ctx.save();
        const px = portal.x + portal.w / 2;
        const py = portal.y + portal.h / 2;
        const pulse = Math.sin(globalTick * 0.08) * 5;

        const pGlow = ctx.createRadialGradient(px, py, 8, px, py, 75 + pulse);
        pGlow.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
        pGlow.addColorStop(0.45, 'rgba(217, 119, 6, 0.42)');
        pGlow.addColorStop(1, 'rgba(217, 119, 6, 0)');
        ctx.fillStyle = pGlow;
        ctx.beginPath(); ctx.arc(px, py, 75 + pulse, 0, Math.PI * 2); ctx.fill();

        // 石門立體底座與拱框
        ctx.fillStyle = '#292524';
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(px, py, 27, 55, 0, 0, Math.PI * 2); ctx.stroke();

        // 旋轉太極流光旋渦
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(0.46, 1);
        ctx.rotate(globalTick * 0.05);
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 3;
        ctx.setLineDash([18, 12]);
        ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 13px "Noto Serif TC", serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 3;
        ctx.strokeText(portal.label, px - 10, portal.y - 12);
        ctx.fillText(portal.label, px - 10, portal.y - 12);
        ctx.restore();
    }
}

// --- 精細古風多層次 2.5D 立體角色建模繪圖核心 (支援地圖角色 & 對話半身立繪共用) ---
const ROLE_PALETTES = {
    PLAYER:     { robeHi: '#7e22ce', robeMid: '#4c1d95', robeDark: '#2e1065', trim: '#f59e0b', inner: '#dc2626', capeHi: '#dc2626', capeDark: '#7f1d1d', belt: '#fbbf24', skin: '#f6bd8e', hair: '#1c1917', armor: true },
    HONGFU:     { robeHi: '#9333ea', robeMid: '#6b21a8', robeDark: '#3b0764', trim: '#fde047', inner: '#fb7185', capeHi: '#f43f5e', capeDark: '#9f1239', belt: '#fde047', skin: '#ffe0c4', hair: '#18181b', armor: false },
    LIJING:     { robeHi: '#2563eb', robeMid: '#1e3a8a', robeDark: '#0f172a', trim: '#bae6fd', inner: '#38bdf8', capeHi: '#1d4ed8', capeDark: '#172554', belt: '#e2e8f0', skin: '#f5c29b', hair: '#1c1917', armor: true },
    LISHIMIN:   { robeHi: '#f59e0b', robeMid: '#b45309', robeDark: '#78350f', trim: '#fef08a', inner: '#fef08a', capeHi: '#92400e', capeDark: '#451a03', belt: '#fde047', skin: '#fbd1ad', hair: '#1c1917', armor: false },
    MERCHANT:   { robeHi: '#10b981', robeMid: '#065f46', robeDark: '#022c22', trim: '#fbbf24', inner: '#fbbf24', capeHi: '#059669', capeDark: '#064e3b', belt: '#f59e0b', skin: '#eab387', hair: '#27272a', armor: false },
    DAOIST:     { robeHi: '#64748b', robeMid: '#334155', robeDark: '#0f172a', trim: '#bae6fd', inner: '#f8fafc', capeHi: '#475569', capeDark: '#1e293b', belt: '#38bdf8', skin: '#f5c9a6', hair: '#e2e8f0', armor: false },
    THUG:       { robeHi: '#52525b', robeMid: '#3f3f46', robeDark: '#18181b', trim: '#b91c1c', inner: '#991b1b', capeHi: '#7f1d1d', capeDark: '#450a0a', belt: '#a1a1aa', skin: '#dfa579', hair: '#18181b', armor: false },
    GUARD:      { robeHi: '#71717a', robeMid: '#3f3f46', robeDark: '#18181b', trim: '#fbbf24', inner: '#b91c1c', capeHi: '#991b1b', capeDark: '#450a0a', belt: '#d4d4d8', skin: '#eab892', hair: '#18181b', armor: true },
    ARCHER:     { robeHi: '#475569', robeMid: '#1e293b', robeDark: '#0f172a', trim: '#94a3b8', inner: '#991b1b', capeHi: '#334155', capeDark: '#0f172a', belt: '#94a3b8', skin: '#e8b68f', hair: '#18181b', armor: false },
    BOSS_1:     { robeHi: '#7f1d1d', robeMid: '#450a0a', robeDark: '#1c0404', trim: '#f59e0b', inner: '#fbbf24', capeHi: '#b91c1c', capeDark: '#450a0a', belt: '#fde047', skin: '#d89b6c', hair: '#18181b', armor: true },
    BOSS_2:     { robeHi: '#881337', robeMid: '#4c0519', robeDark: '#1f020a', trim: '#fbbf24', inner: '#f97316', capeHi: '#9f1239', capeDark: '#4c0519', belt: '#fde047', skin: '#e2ad84', hair: '#18181b', armor: true },
    BOSS_3:     { robeHi: '#b45309', robeMid: '#78350f', robeDark: '#3b1506', trim: '#fef08a', inner: '#dc2626', capeHi: '#dc2626', capeDark: '#7f1d1d', belt: '#fde047', skin: '#f3be93', hair: '#18181b', armor: true },
    BOSS_FINAL: { robeHi: '#0284c7', robeMid: '#1e3a8a', robeDark: '#091534', trim: '#fde047', inner: '#38bdf8', capeHi: '#0ea5e9', capeDark: '#1e1b4b', belt: '#fef08a', skin: '#e0f2fe', hair: '#bae6fd', armor: true }
};

function drawAncientCharacter(targetCtx, x, y, role, facing = 1, walkCycle = 0, isAttacking = false, atkProgress = 0, scale = 1, isPortrait = false, hitFlash = false) {
    // 檢查是否有玩家自訂上傳的圖片
    let customKey = role;
    if (role === 'THUG' || role === 'GUARD' || role === 'ARCHER') customKey = 'ENEMY';
    if (role.startsWith('BOSS')) customKey = 'BOSS';

    if (customImages.chars[customKey]) {
        targetCtx.save();
        targetCtx.translate(x, y);
        targetCtx.scale(facing * scale, scale);
        const img = customImages.chars[customKey];
        targetCtx.drawImage(img, -36, -68, 72, 82);
        targetCtx.restore();
        return;
    }

    targetCtx.save();
    targetCtx.translate(x, y);
    targetCtx.scale(facing * scale, scale);

    // 呼吸、步伐與出招動態偏移
    const breath = isPortrait ? Math.sin(globalTick * 0.05) * 0.5 : Math.sin(globalTick * 0.08 + x * 0.05) * 1.3;
    const legSwing = isPortrait ? 0 : Math.sin(walkCycle) * 7.5;
    const bodyTilt = isAttacking ? 0.14 * Math.sin(atkProgress * Math.PI) : (Math.abs(legSwing) > 1 ? 0.04 : 0);

    // 地面雙層柔和接觸陰影
    if (!isPortrait) {
        const shGrad = targetCtx.createRadialGradient(0, 12, 3, 0, 12, 23);
        shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
        shGrad.addColorStop(0.65, 'rgba(0, 0, 0, 0.25)');
        shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        targetCtx.fillStyle = shGrad;
        targetCtx.beginPath();
        targetCtx.ellipse(0, 12, 23, 8, 0, 0, Math.PI * 2);
        targetCtx.fill();
    }

    // 專用物件建模：立體木人樁
    if (role === 'DUMMY') {
        // 底座十字木座與斜面立體陰影
        const baseGrad = targetCtx.createLinearGradient(-20, 0, 20, 12);
        baseGrad.addColorStop(0, '#92400e');
        baseGrad.addColorStop(1, '#451a03');
        targetCtx.fillStyle = baseGrad;
        targetCtx.beginPath();
        targetCtx.moveTo(-20, 4); targetCtx.lineTo(20, 4); targetCtx.lineTo(24, 13); targetCtx.lineTo(-24, 13);
        targetCtx.closePath(); targetCtx.fill();
        targetCtx.strokeStyle = '#290f02'; targetCtx.lineWidth = 1.2; targetCtx.stroke();

        // 圓柱木樁本體 (水平漸層表現圓柱體)
        const trunkGrad = targetCtx.createLinearGradient(-11, 0, 11, 0);
        trunkGrad.addColorStop(0, '#451a03');
        trunkGrad.addColorStop(0.32, '#d97706');
        trunkGrad.addColorStop(0.65, '#92400e');
        trunkGrad.addColorStop(1, '#451a03');
        targetCtx.fillStyle = trunkGrad;
        targetCtx.beginPath();
        targetCtx.roundRect(-11, -50, 22, 56, 4);
        targetCtx.fill();

        // 銅箍與麻繩纏繞護墊
        targetCtx.fillStyle = '#fbbf24';
        targetCtx.fillRect(-11.5, -14, 23, 3.5);
        targetCtx.fillRect(-11.5, -44, 23, 3.5);
        targetCtx.fillStyle = '#d6d3d1';
        targetCtx.fillRect(-11.5, -28, 23, 8);
        targetCtx.strokeStyle = '#78716c';
        targetCtx.lineWidth = 1;
        for (let ry = -26; ry <= -21; ry += 2.5) {
            targetCtx.beginPath(); targetCtx.moveTo(-11, ry); targetCtx.lineTo(11, ry); targetCtx.stroke();
        }

        // 立體橫臂 (左右交錯木樁手)
        const armG = targetCtx.createLinearGradient(0, -37, 0, -29);
        armG.addColorStop(0, '#f59e0b'); armG.addColorStop(1, '#78350f');
        targetCtx.fillStyle = armG;
        targetCtx.beginPath(); targetCtx.roundRect(-27, -37, 54, 7.5, 3); targetCtx.fill();
        targetCtx.beginPath(); targetCtx.roundRect(-4, -22, 27, 6.5, 3); targetCtx.fill();

        // 圓球木頭與朱紅靶心
        const headG = targetCtx.createRadialGradient(-4, -61, 2, 0, -57, 14);
        headG.addColorStop(0, '#fbbf24');
        headG.addColorStop(0.5, '#b45309');
        headG.addColorStop(1, '#451a03');
        targetCtx.fillStyle = headG;
        targetCtx.beginPath(); targetCtx.arc(0, -57, 13.5, 0, Math.PI * 2); targetCtx.fill();
        targetCtx.strokeStyle = '#dc2626'; targetCtx.lineWidth = 2.2;
        targetCtx.beginPath(); targetCtx.arc(2, -33, 6.5, 0, Math.PI * 2); targetCtx.stroke();
        targetCtx.fillStyle = '#fde047';
        targetCtx.beginPath(); targetCtx.arc(2, -33, 2.2, 0, Math.PI * 2); targetCtx.fill();
        targetCtx.restore();
        return;
    }

    // 專用物件建模：汾陽橋立體古石碑
    if (role === 'STELE') {
        // 底座須彌座
        const baseG = targetCtx.createLinearGradient(-26, -6, 26, 12);
        baseG.addColorStop(0, '#78716c'); baseG.addColorStop(1, '#292524');
        targetCtx.fillStyle = baseG;
        targetCtx.beginPath();
        targetCtx.moveTo(-25, -4); targetCtx.lineTo(25, -4); targetCtx.lineTo(29, 11); targetCtx.lineTo(-29, 11);
        targetCtx.closePath(); targetCtx.fill();
        // 碑身右側立體厚邊
        targetCtx.fillStyle = '#44403c';
        targetCtx.beginPath();
        targetCtx.roundRect(-14, -64, 38, 62, [14, 14, 0, 0]);
        targetCtx.fill();
        // 碑身正面受光面
        const stGrad = targetCtx.createLinearGradient(-20, -64, 18, 0);
        stGrad.addColorStop(0, '#a8a29e');
        stGrad.addColorStop(0.5, '#78716c');
        stGrad.addColorStop(1, '#57534e');
        targetCtx.fillStyle = stGrad;
        targetCtx.beginPath();
        targetCtx.roundRect(-20, -64, 36, 62, [14, 14, 0, 0]);
        targetCtx.fill();
        targetCtx.strokeStyle = '#fbbf24';
        targetCtx.lineWidth = 1.4;
        targetCtx.strokeRect(-14, -52, 24, 42);
        targetCtx.fillStyle = '#fef08a';
        targetCtx.font = 'bold 10px "Noto Serif TC", serif';
        targetCtx.textAlign = 'center';
        targetCtx.fillText('太原', -2, -34);
        targetCtx.fillText('奇氣', -2, -20);
        targetCtx.restore();
        return;
    }

    const pal = ROLE_PALETTES[role] || ROLE_PALETTES.GUARD;
    const isFemale = (role === 'HONGFU');

    // 受擊閃白濾鏡處理
    if (hitFlash) {
        targetCtx.shadowColor = '#ffffff';
        targetCtx.shadowBlur = 12;
    }

    // 整體微微前傾姿態
    targetCtx.rotate(bodyTilt);

    // ==================== 1. 後景特效 / 披風 / 背後裝備 ====================
    if (role === 'LISHIMIN') {
        targetCtx.save();
        const auraG = targetCtx.createRadialGradient(0, -32 + breath, 6, 0, -32 + breath, 36);
        auraG.addColorStop(0, 'rgba(253, 224, 71, 0.42)');
        auraG.addColorStop(0.6, 'rgba(168, 85, 247, 0.22)');
        auraG.addColorStop(1, 'rgba(250, 204, 21, 0)');
        targetCtx.fillStyle = auraG;
        targetCtx.beginPath(); targetCtx.arc(0, -32 + breath, 36, 0, Math.PI * 2); targetCtx.fill();
        targetCtx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
        targetCtx.lineWidth = 1.8;
        targetCtx.setLineDash([8, 6]);
        targetCtx.beginPath();
        targetCtx.arc(0, -32 + breath, 29 + Math.sin(globalTick * 0.08) * 2, globalTick * 0.02, globalTick * 0.02 + Math.PI * 2);
        targetCtx.stroke();
        targetCtx.restore();
    } else if (role === 'BOSS_FINAL') {
        // 天罡八陣劍靈：背後旋轉八卦法輪與三柄飛劍
        targetCtx.save();
        targetCtx.translate(0, -34 + breath);
        targetCtx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
        targetCtx.lineWidth = 2;
        targetCtx.beginPath(); targetCtx.arc(0, 0, 30, 0, Math.PI * 2); targetCtx.stroke();
        for (let s = 0; s < 3; s++) {
            const ang = globalTick * 0.05 + s * (Math.PI * 2 / 3);
            const sx = Math.cos(ang) * 28;
            const sy = Math.sin(ang) * 24;
            targetCtx.save();
            targetCtx.translate(sx, sy);
            targetCtx.rotate(ang + Math.PI / 2);
            targetCtx.fillStyle = '#e0f2fe';
            targetCtx.beginPath(); targetCtx.moveTo(0, -11); targetCtx.lineTo(2.5, 5); targetCtx.lineTo(-2.5, 5); targetCtx.closePath(); targetCtx.fill();
            targetCtx.fillStyle = '#fde047';
            targetCtx.fillRect(-4, 5, 8, 2);
            targetCtx.restore();
        }
        targetCtx.restore();
    }

    // 隨風飄動的雙層立體披風 / 紅拂女仙氣披帛
    const capeWave = Math.sin(globalTick * 0.11 + x * 0.04) * 5.5 + (isAttacking ? 5 : 0);
    if (isFemale) {
        // 紅拂女流蘇雙彩帛
        targetCtx.save();
        targetCtx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
        targetCtx.lineWidth = 4.5;
        targetCtx.lineCap = 'round';
        targetCtx.beginPath();
        targetCtx.moveTo(-7, -36 + breath);
        targetCtx.bezierCurveTo(-24 - capeWave, -28, -28 - capeWave, -4, -18 - capeWave * 0.6, 8);
        targetCtx.stroke();
        targetCtx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
        targetCtx.lineWidth = 2;
        targetCtx.beginPath();
        targetCtx.moveTo(-6, -34 + breath);
        targetCtx.bezierCurveTo(-22 - capeWave, -24, -24 - capeWave, -2, -15 - capeWave * 0.6, 8);
        targetCtx.stroke();
        targetCtx.restore();
    } else {
        // 兩層立體大氅 (裡布暗面 + 外層漸層高光摺皺)
        const capeG = targetCtx.createLinearGradient(-24, -40, 0, 8);
        capeG.addColorStop(0, pal.capeHi);
        capeG.addColorStop(0.6, pal.capeDark);
        capeG.addColorStop(1, '#09090b');
        targetCtx.fillStyle = capeG;
        targetCtx.beginPath();
        targetCtx.moveTo(-7, -39 + breath);
        targetCtx.bezierCurveTo(-24 - capeWave, -26, -28 - capeWave, -8, -23 - capeWave, 9);
        targetCtx.quadraticCurveTo(-12 - capeWave * 0.4, 6, -4, 7);
        targetCtx.closePath();
        targetCtx.fill();
        targetCtx.strokeStyle = 'rgba(0,0,0,0.45)';
        targetCtx.lineWidth = 1;
        targetCtx.stroke();
    }

    // 藥商背後的竹編藥簍與翡翠藥葫蘆 / 弩手箭壺
    if (role === 'MERCHANT') {
        targetCtx.fillStyle = '#78350f';
        targetCtx.strokeStyle = '#fbbf24';
        targetCtx.lineWidth = 1.3;
        targetCtx.beginPath(); targetCtx.roundRect(-23, -43 + breath, 15, 25, 3); targetCtx.fill(); targetCtx.stroke();
        // 竹編紋理與草藥葉
        targetCtx.strokeStyle = '#b45309';
        targetCtx.beginPath();
        targetCtx.moveTo(-22, -34 + breath); targetCtx.lineTo(-9, -34 + breath);
        targetCtx.moveTo(-22, -26 + breath); targetCtx.lineTo(-9, -26 + breath);
        targetCtx.stroke();
        targetCtx.fillStyle = '#22c55e';
        targetCtx.beginPath(); targetCtx.ellipse(-18, -45 + breath, 5, 3, -0.4, 0, Math.PI * 2); targetCtx.fill();
        // 立體雙節翡翠藥葫蘆
        const gourdG = targetCtx.createRadialGradient(-13, -48 + breath, 1, -12, -47 + breath, 6);
        gourdG.addColorStop(0, '#6ee7b7'); gourdG.addColorStop(1, '#047857');
        targetCtx.fillStyle = gourdG;
        targetCtx.beginPath(); targetCtx.arc(-12, -45 + breath, 4.5, 0, Math.PI * 2); targetCtx.fill();
        targetCtx.beginPath(); targetCtx.arc(-12, -51 + breath, 3.2, 0, Math.PI * 2); targetCtx.fill();
    } else if (role === 'ARCHER') {
        targetCtx.fillStyle = '#78350f';
        targetCtx.fillRect(-19, -42 + breath, 8, 22);
        targetCtx.strokeStyle = '#f8fafc';
        targetCtx.lineWidth = 1.5;
        for (let a = -17; a <= -13; a += 2) {
            targetCtx.beginPath(); targetCtx.moveTo(a, -42 + breath); targetCtx.lineTo(a - 2, -48 + breath); targetCtx.stroke();
        }
    }

    // 後臂與衣袖 (略暗以區分前後景深)
    targetCtx.save();
    targetCtx.translate(-7, -32 + breath);
    targetCtx.rotate(-0.18 - legSwing * 0.04);
    targetCtx.fillStyle = pal.robeDark;
    targetCtx.beginPath(); targetCtx.roundRect(-4, 0, 8, 17, 3.5); targetCtx.fill();
    targetCtx.fillStyle = pal.skin;
    targetCtx.beginPath(); targetCtx.arc(0, 18, 3.2, 0, Math.PI * 2); targetCtx.fill();
    targetCtx.restore();

    // ==================== 2. 雙腿與立體戰靴 (非立繪時繪製) ====================
    if (!isPortrait) {
        // 後腿 (暗面)
        targetCtx.save();
        targetCtx.translate(-5 + legSwing * 0.55, -5);
        targetCtx.fillStyle = '#09090b';
        targetCtx.beginPath(); targetCtx.roundRect(-3.5, 0, 7.5, 16, 2.5); targetCtx.fill();
        targetCtx.fillStyle = '#27272a';
        targetCtx.fillRect(-3.5, 11, 9, 5);
        targetCtx.restore();

        // 前腿 (受光面與護脛)
        targetCtx.save();
        targetCtx.translate(5 - legSwing * 0.55, -5);
        const legG = targetCtx.createLinearGradient(-4, 0, 4, 0);
        legG.addColorStop(0, '#3f3f46'); legG.addColorStop(1, '#18181b');
        targetCtx.fillStyle = legG;
        targetCtx.beginPath(); targetCtx.roundRect(-3.5, 0, 7.5, 16, 2.5); targetCtx.fill();
        targetCtx.fillStyle = pal.trim;
        targetCtx.fillRect(-3.5, 8, 7.5, 2.2);
        targetCtx.fillStyle = '#18181b';
        targetCtx.beginPath(); targetCtx.roundRect(-3.5, 11, 9.5, 5, 2); targetCtx.fill();
        targetCtx.restore();
    }

    // ==================== 3. 立體軀幹、交領漢服、甲冑與腰帶 ====================
    const torsoW = isFemale ? 11.5 : 14;
    const hemW = isFemale ? 15.5 : 16;

    // 圓柱漸層軀幹與微張衣擺
    const bodyGrad = targetCtx.createLinearGradient(-torsoW, -38 + breath, torsoW, -6 + breath);
    bodyGrad.addColorStop(0, pal.robeDark);
    bodyGrad.addColorStop(0.32, pal.robeHi);
    bodyGrad.addColorStop(0.68, pal.robeMid);
    bodyGrad.addColorStop(1, pal.robeDark);
    targetCtx.fillStyle = bodyGrad;
    targetCtx.beginPath();
    targetCtx.moveTo(-torsoW, -37 + breath);
    targetCtx.quadraticCurveTo(0, -40 + breath, torsoW, -37 + breath);
    targetCtx.lineTo(torsoW - 1.5, -18 + breath);
    targetCtx.lineTo(hemW, -2 + breath);
    targetCtx.quadraticCurveTo(0, 2 + breath, -hemW, -2 + breath);
    targetCtx.lineTo(-torsoW + 1.5, -18 + breath);
    targetCtx.closePath();
    targetCtx.fill();

    // 衣襬摺皺暗影與金邊滾邊
    targetCtx.strokeStyle = 'rgba(0, 0, 0, 0.36)';
    targetCtx.lineWidth = 1.3;
    targetCtx.beginPath();
    targetCtx.moveTo(-6, -15 + breath); targetCtx.lineTo(-8, -2 + breath);
    targetCtx.moveTo(6, -15 + breath); targetCtx.lineTo(8, -2 + breath);
    targetCtx.stroke();
    targetCtx.strokeStyle = pal.trim;
    targetCtx.lineWidth = 1.6;
    targetCtx.beginPath();
    targetCtx.moveTo(-hemW + 1, -2 + breath);
    targetCtx.quadraticCurveTo(0, 1.5 + breath, hemW - 1, -2 + breath);
    targetCtx.stroke();

    // 交領右衽雙層衣襟 (中衣 + 外袍鑲邊)
    targetCtx.fillStyle = pal.inner;
    targetCtx.beginPath();
    targetCtx.moveTo(-7, -38 + breath);
    targetCtx.lineTo(0, -25 + breath);
    targetCtx.lineTo(7, -38 + breath);
    targetCtx.closePath();
    targetCtx.fill();

    targetCtx.strokeStyle = pal.trim;
    targetCtx.lineWidth = 2.4;
    targetCtx.beginPath();
    targetCtx.moveTo(-8, -38 + breath);
    targetCtx.lineTo(1, -23 + breath);
    targetCtx.lineTo(8.5, -38 + breath);
    targetCtx.moveTo(1, -23 + breath);
    targetCtx.lineTo(1, -2 + breath);
    targetCtx.stroke();

    // 武將胸甲護心鏡與明光鎧紋理
    if (pal.armor) {
        const chestG = targetCtx.createRadialGradient(-1, -29 + breath, 1, 0, -28 + breath, 9);
        chestG.addColorStop(0, '#fef08a');
        chestG.addColorStop(0.45, '#d97706');
        chestG.addColorStop(1, '#451a03');
        targetCtx.fillStyle = chestG;
        targetCtx.beginPath(); targetCtx.arc(0, -28 + breath, 5.5, 0, Math.PI * 2); targetCtx.fill();
        targetCtx.strokeStyle = 'rgba(255,255,255,0.45)';
        targetCtx.lineWidth = 1;
        targetCtx.stroke();
    }

    // 裼裘：李世民狐皮毛領 (不衫不履、裼裘而來)
    if (role === 'LISHIMIN') {
        targetCtx.fillStyle = '#451a03';
        targetCtx.beginPath();
        targetCtx.ellipse(0, -36 + breath, 16, 6, 0, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.fillStyle = '#92400e';
        for (let f = -12; f <= 12; f += 4) {
            targetCtx.beginPath(); targetCtx.arc(f, -35 + breath, 3.2, 0, Math.PI * 2); targetCtx.fill();
        }
    }

    // 雕花革帶 / 玉帶、帶扣與飄動翡翠玉佩
    const beltG = targetCtx.createLinearGradient(-torsoW, -18 + breath, torsoW, -13 + breath);
    beltG.addColorStop(0, '#78350f');
    beltG.addColorStop(0.5, pal.belt);
    beltG.addColorStop(1, '#78350f');
    targetCtx.fillStyle = beltG;
    targetCtx.fillRect(-torsoW + 1, -18 + breath, torsoW * 2 - 2, 5.2);
    targetCtx.fillStyle = '#fef08a';
    targetCtx.beginPath(); targetCtx.roundRect(-3.5, -18.5 + breath, 7, 6, 1.5); targetCtx.fill();

    const jadeSway = Math.sin(globalTick * 0.12) * 1.5;
    targetCtx.fillStyle = '#10b981';
    targetCtx.beginPath(); targetCtx.arc(6 + jadeSway * 0.4, -10.5 + breath, 3.2, 0, Math.PI * 2); targetCtx.fill();
    targetCtx.strokeStyle = '#ef4444';
    targetCtx.lineWidth = 1.4;
    targetCtx.beginPath(); targetCtx.moveTo(6 + jadeSway * 0.4, -7 + breath); targetCtx.lineTo(6 + jadeSway, -2 + breath); targetCtx.stroke();

    // 立體層疊肩甲 (吞肩獸/金屬高光)
    if (pal.armor) {
        [-torsoW + 1, torsoW - 1].forEach((sx, idx) => {
            const pGrad = targetCtx.createRadialGradient(sx - 2, -37 + breath, 1, sx, -35 + breath, 8);
            pGrad.addColorStop(0, '#fef08a');
            pGrad.addColorStop(0.5, '#b45309');
            pGrad.addColorStop(1, '#292524');
            targetCtx.fillStyle = pGrad;
            targetCtx.beginPath();
            targetCtx.arc(sx, -35 + breath, 6.8, idx === 0 ? Math.PI * 0.8 : -0.2, idx === 0 ? Math.PI * 1.95 : Math.PI * 0.9);
            targetCtx.closePath();
            targetCtx.fill();
            targetCtx.strokeStyle = '#fde047';
            targetCtx.lineWidth = 1;
            targetCtx.stroke();
        });
    }

    // ==================== 4. 頸部、立體臉龐、五官神態與頭冠 ====================
    const headY = -51 + breath;

    // 頸部與下巴投影
    targetCtx.fillStyle = pal.skin;
    targetCtx.fillRect(-3.5, -42 + breath, 7, 6);
    targetCtx.fillStyle = 'rgba(120, 53, 15, 0.4)';
    targetCtx.fillRect(-3.5, -42 + breath, 7, 2.5);

    // 後髮襯底 (維持立體頭部輪廓)
    targetCtx.fillStyle = pal.hair;
    targetCtx.beginPath();
    targetCtx.arc(-2.5, headY - 2, 12.6, Math.PI * 0.55, Math.PI * 1.9);
    targetCtx.fill();

    // 立體鵝蛋臉 / 剛毅國字臉輪廓 (帶徑向皮膚光影)
    const faceG = targetCtx.createRadialGradient(3, headY - 3, 2, 0, headY, 13);
    faceG.addColorStop(0, '#ffedd5');
    faceG.addColorStop(0.6, pal.skin);
    faceG.addColorStop(1, '#c28157');
    targetCtx.fillStyle = faceG;
    targetCtx.beginPath();
    targetCtx.moveTo(-9.5, headY - 6);
    targetCtx.quadraticCurveTo(0, headY - 14.5, 10.5, headY - 5);
    targetCtx.quadraticCurveTo(11.5, headY + 4, 6.5, headY + 9.5);
    targetCtx.quadraticCurveTo(1, headY + 12.2, -5.5, headY + 9.5);
    targetCtx.quadraticCurveTo(-11, headY + 4, -9.5, headY - 6);
    targetCtx.closePath();
    targetCtx.fill();

    // 耳朵細節
    targetCtx.fillStyle = pal.skin;
    targetCtx.beginPath(); targetCtx.ellipse(-8.5, headY + 0.5, 2.4, 3.8, -0.1, 0, Math.PI * 2); targetCtx.fill();
    targetCtx.strokeStyle = 'rgba(120, 53, 15, 0.45)';
    targetCtx.lineWidth = 0.9;
    targetCtx.stroke();

    // 鼻樑立體微陰影
    targetCtx.strokeStyle = 'rgba(154, 52, 18, 0.35)';
    targetCtx.lineWidth = 1.2;
    targetCtx.beginPath();
    targetCtx.moveTo(5.5, headY - 2);
    targetCtx.lineTo(6.6, headY + 2.2);
    targetCtx.lineTo(5.0, headY + 2.8);
    targetCtx.stroke();

    // 精細眼睛 (眼白、虹膜瞳孔、高光亮點)
    const eyeX = 4.6;
    const eyeY = headY - 1.5;
    targetCtx.fillStyle = '#ffffff';
    targetCtx.beginPath();
    targetCtx.ellipse(eyeX, eyeY, 2.8, isFemale ? 1.9 : 2.1, 0, 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.fillStyle = role === 'BOSS_FINAL' ? '#0284c7' : '#18181b';
    targetCtx.beginPath();
    targetCtx.arc(eyeX + 0.6, eyeY, 1.45, 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.fillStyle = '#ffffff';
    targetCtx.beginPath();
    targetCtx.arc(eyeX + 1.0, eyeY - 0.5, 0.55, 0, Math.PI * 2);
    targetCtx.fill();
    // 上眼瞼線
    targetCtx.strokeStyle = '#1c1917';
    targetCtx.lineWidth = 1.2;
    targetCtx.beginPath();
    targetCtx.moveTo(eyeX - 2.8, eyeY - 1);
    targetCtx.quadraticCurveTo(eyeX + 0.5, eyeY - 2.6, eyeX + 3.2, eyeY - 0.6);
    targetCtx.stroke();

    // 角色專屬眉眼、髮冠、虯髯特徵
    if (role === 'PLAYER') {
        // 虯髯客：墨髮金冠紅纓 + 劍眉 + 立體捲曲赤紅虯髯
        targetCtx.fillStyle = '#1c1917';
        targetCtx.beginPath();
        targetCtx.arc(-1, headY - 4, 11.4, Math.PI * 0.9, Math.PI * 2.08);
        targetCtx.fill();
        // 紫金束髮冠
        const crownG = targetCtx.createLinearGradient(-5, headY - 18, 5, headY - 12);
        crownG.addColorStop(0, '#fef08a'); crownG.addColorStop(1, '#b45309');
        targetCtx.fillStyle = crownG;
        targetCtx.beginPath(); targetCtx.roundRect(-5, headY - 17.5, 10, 6.5, 1.5); targetCtx.fill();
        targetCtx.fillStyle = '#dc2626';
        targetCtx.beginPath(); targetCtx.ellipse(-6, headY - 16, 4.5, 2.2, -0.4, 0, Math.PI * 2); targetCtx.fill();
        // 豪氣赤紅劍眉
        targetCtx.strokeStyle = '#991b1b';
        targetCtx.lineWidth = 2.1;
        targetCtx.beginPath(); targetCtx.moveTo(1.5, headY - 4.5); targetCtx.lineTo(8.8, headY - 6.2); targetCtx.stroke();
        // 立體赤紅虯髯 (多層漸層捲曲絡腮鬍)
        const beardClusters = [[-5.5, 5, 3.6], [-2, 8, 4.2], [2.5, 9.2, 4.4], [6.5, 7.8, 3.8], [8.5, 4.5, 3.0], [1, 5.5, 3.6]];
        beardClusters.forEach(([bx, by, br]) => {
            const bg = targetCtx.createRadialGradient(bx - 1, headY + by - 1, 0.5, bx, headY + by, br);
            bg.addColorStop(0, '#ef4444');
            bg.addColorStop(0.65, '#b91c1c');
            bg.addColorStop(1, '#7f1d1d');
            targetCtx.fillStyle = bg;
            targetCtx.beginPath(); targetCtx.arc(bx, headY + by, br, 0, Math.PI * 2); targetCtx.fill();
        });
        // 虯曲鬍絲高光
        targetCtx.strokeStyle = '#fca5a5';
        targetCtx.lineWidth = 0.8;
        targetCtx.beginPath();
        targetCtx.arc(1, headY + 8, 2.4, 0.2, 2.4);
        targetCtx.arc(5.5, headY + 7, 2.0, 0.1, 2.2);
        targetCtx.stroke();

    } else if (role === 'HONGFU') {
        // 紅拂女：高聳唐代雲髻 + 翡翠金步搖 + 柳葉眉 + 朱唇
        targetCtx.fillStyle = '#18181b';
        targetCtx.beginPath();
        targetCtx.arc(-2, headY - 4, 11.8, Math.PI * 0.78, Math.PI * 2.12);
        targetCtx.fill();
        targetCtx.beginPath(); targetCtx.ellipse(-3, headY - 15.5, 7.5, 6.2, -0.2, 0, Math.PI * 2); targetCtx.fill();
        // 秀髮亮澤高光弧線
        targetCtx.strokeStyle = 'rgba(255,255,255,0.22)';
        targetCtx.lineWidth = 1.4;
        targetCtx.beginPath(); targetCtx.arc(-3, headY - 15.5, 4.5, Math.PI * 1.1, Math.PI * 1.8); targetCtx.stroke();
        // 金步搖髮簪與流蘇紅珠
        targetCtx.fillStyle = '#fde047';
        targetCtx.fillRect(-10, headY - 17, 15, 2.4);
        targetCtx.strokeStyle = '#fde047';
        targetCtx.lineWidth = 1;
        targetCtx.beginPath(); targetCtx.moveTo(4.5, headY - 15.5); targetCtx.lineTo(5.5, headY - 9.5); targetCtx.stroke();
        targetCtx.fillStyle = '#f43f5e';
        targetCtx.beginPath(); targetCtx.arc(5.5, headY - 9, 2.1, 0, Math.PI * 2); targetCtx.fill();
        // 柳葉彎眉、腮紅、點絳朱唇
        targetCtx.strokeStyle = '#18181b';
        targetCtx.lineWidth = 1.3;
        targetCtx.beginPath(); targetCtx.moveTo(1.5, headY - 4.4); targetCtx.quadraticCurveTo(5, headY - 6, 8.2, headY - 4.4); targetCtx.stroke();
        targetCtx.fillStyle = 'rgba(244, 63, 94, 0.28)';
        targetCtx.beginPath(); targetCtx.ellipse(2.8, headY + 2.2, 2.5, 1.4, 0, 0, Math.PI * 2); targetCtx.fill();
        targetCtx.fillStyle = '#e11d48';
        targetCtx.beginPath(); targetCtx.ellipse(5.5, headY + 5.2, 2.0, 1.1, 0, 0, Math.PI * 2); targetCtx.fill();

    } else if (role === 'LIJING') {
        // 李靖：儒將銀冠與冠帶、劍眉、清雅短鬚
        targetCtx.fillStyle = '#1c1917';
        targetCtx.beginPath(); targetCtx.arc(-1, headY - 4, 11.4, Math.PI * 0.85, Math.PI * 2.1); targetCtx.fill();
        const silverG = targetCtx.createLinearGradient(-4, headY - 18, 4, headY - 11);
        silverG.addColorStop(0, '#e0f2fe'); silverG.addColorStop(1, '#0284c7');
        targetCtx.fillStyle = silverG;
        targetCtx.beginPath(); targetCtx.roundRect(-4.5, headY - 17.5, 9, 6.5, 1.5); targetCtx.fill();
        // 飄動冠帶
        targetCtx.strokeStyle = '#bae6fd';
        targetCtx.lineWidth = 1.6;
        targetCtx.beginPath(); targetCtx.moveTo(-4, headY - 14); targetCtx.quadraticCurveTo(-13, headY - 9, -15, headY + 1); targetCtx.stroke();
        // 眉與短鬚
        targetCtx.strokeStyle = '#1c1917';
        targetCtx.lineWidth = 1.6;
        targetCtx.beginPath(); targetCtx.moveTo(1.5, headY - 4.6); targetCtx.lineTo(8.2, headY - 5.2); targetCtx.stroke();
        targetCtx.beginPath(); targetCtx.moveTo(4, headY + 4.8); targetCtx.quadraticCurveTo(6.5, headY + 5.5, 7.5, headY + 8.5); targetCtx.stroke();
        targetCtx.beginPath(); targetCtx.moveTo(3.5, headY + 8); targetCtx.lineTo(4.5, headY + 12); targetCtx.stroke();

    } else if (role === 'LISHIMIN') {
        // 李世民：紫金龍冠嵌紅寶石、朗目豐眉
        targetCtx.fillStyle = '#1c1917';
        targetCtx.beginPath(); targetCtx.arc(-1, headY - 4, 11.4, Math.PI * 0.85, Math.PI * 2.1); targetCtx.fill();
        const goldG = targetCtx.createLinearGradient(-6, headY - 21, 6, headY - 11);
        goldG.addColorStop(0, '#fef08a'); goldG.addColorStop(1, '#b45309');
        targetCtx.fillStyle = goldG;
        targetCtx.beginPath();
        targetCtx.moveTo(-6, headY - 12); targetCtx.lineTo(0, headY - 21.5); targetCtx.lineTo(6, headY - 12);
        targetCtx.closePath(); targetCtx.fill();
        targetCtx.fillStyle = '#dc2626';
        targetCtx.beginPath(); targetCtx.arc(0, headY - 15, 1.8, 0, Math.PI * 2); targetCtx.fill();
        targetCtx.strokeStyle = '#1c1917'; targetCtx.lineWidth = 1.8;
        targetCtx.beginPath(); targetCtx.moveTo(1.5, headY - 4.8); targetCtx.lineTo(8.5, headY - 5.5); targetCtx.stroke();
        targetCtx.strokeStyle = '#9a3412'; targetCtx.lineWidth = 1.2;
        targetCtx.beginPath(); targetCtx.moveTo(3.5, headY + 5.2); targetCtx.lineTo(7, headY + 5); targetCtx.stroke();

    } else if (role === 'DAOIST') {
        // 峨嵋道士：銀白仙髮、太極蓮花冠、飄逸銀鬚
        targetCtx.fillStyle = '#e2e8f0';
        targetCtx.beginPath(); targetCtx.arc(-1, headY - 4, 11.4, Math.PI * 0.85, Math.PI * 2.1); targetCtx.fill();
        targetCtx.fillStyle = '#38bdf8';
        targetCtx.beginPath(); targetCtx.roundRect(-5, headY - 18, 10, 7, 2); targetCtx.fill();
        targetCtx.fillStyle = '#fde047';
        targetCtx.beginPath(); targetCtx.arc(0, headY - 14.5, 2, 0, Math.PI * 2); targetCtx.fill();
        targetCtx.strokeStyle = '#cbd5e1'; targetCtx.lineWidth = 1.6;
        targetCtx.beginPath(); targetCtx.moveTo(1.5, headY - 4.6); targetCtx.lineTo(8.5, headY - 4.2); targetCtx.stroke();
        // 銀白長鬚
        const wBeard = targetCtx.createLinearGradient(0, headY + 4, 6, headY + 20);
        wBeard.addColorStop(0, '#ffffff'); wBeard.addColorStop(1, '#94a3b8');
        targetCtx.fillStyle = wBeard;
        targetCtx.beginPath();
        targetCtx.moveTo(1, headY + 5); targetCtx.lineTo(8.5, headY + 5); targetCtx.lineTo(5.5, headY + 20); targetCtx.lineTo(2, headY + 17);
        targetCtx.closePath(); targetCtx.fill();

    } else if (role === 'MERCHANT') {
        // 西域藥商：盤繞寶石西域錦帽 + 翹鬍子
        const turbG = targetCtx.createRadialGradient(-2, headY - 10, 2, 0, headY - 8, 14);
        turbG.addColorStop(0, '#fbbf24'); turbG.addColorStop(1, '#b45309');
        targetCtx.fillStyle = turbG;
        targetCtx.beginPath(); targetCtx.ellipse(0, headY - 8.5, 13, 8.5, -0.08, 0, Math.PI * 2); targetCtx.fill();
        targetCtx.fillStyle = '#10b981';
        targetCtx.fillRect(-11.5, headY - 8.5, 23, 3.6);
        targetCtx.fillStyle = '#ef4444';
        targetCtx.beginPath(); targetCtx.arc(4, headY - 12, 2.5, 0, Math.PI * 2); targetCtx.fill();
        // 八字翹鬍
        targetCtx.strokeStyle = '#1c1917'; targetCtx.lineWidth = 1.6;
        targetCtx.beginPath(); targetCtx.moveTo(3, headY + 4.2); targetCtx.quadraticCurveTo(7.5, headY + 6, 10, headY + 3.2); targetCtx.stroke();

    } else if (role === 'THUG') {
        // 惡霸：紅布抹額 + 亂髮 + 臉疤兇相
        targetCtx.fillStyle = '#18181b';
        targetCtx.beginPath(); targetCtx.arc(-1, headY - 4, 11.4, Math.PI * 0.85, Math.PI * 2.1); targetCtx.fill();
        targetCtx.fillStyle = '#dc2626';
        targetCtx.fillRect(-11, headY - 9, 22, 4);
        targetCtx.strokeStyle = '#991b1b'; targetCtx.lineWidth = 1.3;
        targetCtx.beginPath(); targetCtx.moveTo(2, headY + 1); targetCtx.lineTo(6.5, headY + 4); targetCtx.stroke();
        targetCtx.strokeStyle = '#18181b'; targetCtx.lineWidth = 2;
        targetCtx.beginPath(); targetCtx.moveTo(1.5, headY - 4); targetCtx.lineTo(8.5, headY - 6); targetCtx.stroke();

    } else {
        // 隋軍與各關 Boss：立體戰盔兜鍪與專屬羽翎
        const helmG = targetCtx.createRadialGradient(2, headY - 9, 2, 0, headY - 5, 14);
        if (role === 'BOSS_3') {
            helmG.addColorStop(0, '#fef08a'); helmG.addColorStop(0.6, '#d97706'); helmG.addColorStop(1, '#78350f');
        } else if (role === 'BOSS_FINAL') {
            helmG.addColorStop(0, '#bae6fd'); helmG.addColorStop(0.6, '#0284c7'); helmG.addColorStop(1, '#1e3a8a');
        } else {
            helmG.addColorStop(0, '#d4d4d8'); helmG.addColorStop(0.55, '#52525b'); helmG.addColorStop(1, '#18181b');
        }
        targetCtx.fillStyle = helmG;
        targetCtx.beginPath();
        targetCtx.arc(0, headY - 4, 12.6, Math.PI * 0.85, Math.PI * 2.12);
        targetCtx.fill();
        // 護頰鐵片
        targetCtx.fillRect(-10.5, headY - 4, 5, 9);

        // Boss 專屬霸氣羽翎 / 雙角 / 鳳翅
        if (role === 'BOSS_3') {
            // 宇文成都：鳳翅雙雉雞長翎
            targetCtx.strokeStyle = '#ef4444';
            targetCtx.lineWidth = 2.6;
            targetCtx.beginPath();
            targetCtx.moveTo(-2, headY - 16); targetCtx.quadraticCurveTo(-16, headY - 30, -28, headY - 22);
            targetCtx.moveTo(0, headY - 16); targetCtx.quadraticCurveTo(-10, headY - 34, -22, headY - 30);
            targetCtx.stroke();
        } else if (role === 'BOSS_1') {
            // 雷霸：銅牛雙角與烈焰紅纓
            targetCtx.fillStyle = '#fbbf24';
            targetCtx.beginPath(); targetCtx.moveTo(4, headY - 12); targetCtx.lineTo(12, headY - 21); targetCtx.lineTo(8, headY - 10); targetCtx.closePath(); targetCtx.fill();
            targetCtx.fillStyle = '#dc2626';
            targetCtx.beginPath(); targetCtx.ellipse(-2, headY - 18, 6, 4.5, -0.3, 0, Math.PI * 2); targetCtx.fill();
        } else {
            targetCtx.fillStyle = role === 'BOSS_FINAL' ? '#38bdf8' : '#dc2626';
            targetCtx.beginPath(); targetCtx.ellipse(-2, headY - 17, 5, 4, -0.2, 0, Math.PI * 2); targetCtx.fill();
        }
        // 兇悍眉眼
        targetCtx.strokeStyle = '#18181b'; targetCtx.lineWidth = 2;
        targetCtx.beginPath(); targetCtx.moveTo(1.5, headY - 3.8); targetCtx.lineTo(8.5, headY - 6); targetCtx.stroke();
    }

    // ==================== 5. 前臂、護腕、專屬神兵武器與立體刀光 ====================
    targetCtx.save();
    const armAngle = isAttacking ? (-1.35 + atkProgress * 2.8) : Math.sin(globalTick * 0.08 + x * 0.05) * 0.08;
    targetCtx.translate(7.5, -26 + breath);
    targetCtx.rotate(armAngle);

    // 前臂衣袖與護腕
    targetCtx.fillStyle = pal.robeHi;
    targetCtx.beginPath(); targetCtx.roundRect(-3.5, -3.5, 13, 7, 3); targetCtx.fill();
    targetCtx.fillStyle = pal.trim;
    targetCtx.fillRect(6, -3.8, 3.5, 7.6);
    targetCtx.fillStyle = pal.skin;
    targetCtx.beginPath(); targetCtx.arc(10.5, 0, 3.2, 0, Math.PI * 2); targetCtx.fill();

    // 各角色武器繪製 (以握把為基準向右延伸)
    targetCtx.translate(10.5, 0);
    if (role === 'PLAYER') {
        // 虯髯客：崑崙赤龍巨闕劍 (立體雙刃脊線 + 龍翼劍格 + 赤龍銘紋)
        targetCtx.fillStyle = '#b45309'; targetCtx.fillRect(-5, -2, 6, 4);
        targetCtx.fillStyle = '#fbbf24';
        targetCtx.beginPath(); targetCtx.moveTo(0, -7); targetCtx.lineTo(4, 0); targetCtx.lineTo(0, 7); targetCtx.lineTo(-2, 0); targetCtx.closePath(); targetCtx.fill();

        const isUpgraded = player.weaponLv >= 4;
        // 劍身上半受光刃 + 下半暗面刃
        targetCtx.fillStyle = isUpgraded ? '#fef08a' : '#f8fafc';
        targetCtx.beginPath(); targetCtx.moveTo(2, -4.2); targetCtx.lineTo(36, 0); targetCtx.lineTo(2, 0); targetCtx.closePath(); targetCtx.fill();
        targetCtx.fillStyle = isUpgraded ? '#f59e0b' : '#94a3b8';
        targetCtx.beginPath(); targetCtx.moveTo(2, 0); targetCtx.lineTo(36, 0); targetCtx.lineTo(2, 4.2); targetCtx.closePath(); targetCtx.fill();
        // 赤龍血槽光芒
        targetCtx.strokeStyle = '#ef4444';
        targetCtx.lineWidth = 1.6;
        targetCtx.beginPath(); targetCtx.moveTo(4, 0); targetCtx.lineTo(27, 0); targetCtx.stroke();

        // 多層揮砍熾烈半月刀光
        if (isAttacking) {
            targetCtx.save();
            targetCtx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
            targetCtx.lineWidth = 14;
            targetCtx.beginPath(); targetCtx.arc(-4, 0, 44, -1.05, 0.95); targetCtx.stroke();
            targetCtx.strokeStyle = 'rgba(253, 224, 71, 0.92)';
            targetCtx.lineWidth = 5;
            targetCtx.beginPath(); targetCtx.arc(-4, 0, 45, -0.95, 0.9); targetCtx.stroke();
            targetCtx.restore();
        }
    } else if (role === 'HONGFU') {
        // 紅拂女：玉柄紅絲流蘇拂塵
        targetCtx.fillStyle = '#78350f'; targetCtx.fillRect(-2, -1.6, 13, 3.2);
        targetCtx.fillStyle = '#34d399'; targetCtx.fillRect(10, -2.5, 3, 5);
        const wisp = Math.sin(globalTick * 0.22) * 4;
        targetCtx.strokeStyle = '#fb7185'; targetCtx.lineWidth = 2.6;
        targetCtx.beginPath(); targetCtx.moveTo(13, 0); targetCtx.quadraticCurveTo(24, -6 + wisp, 34, 3); targetCtx.stroke();
        targetCtx.strokeStyle = '#ffe4e6'; targetCtx.lineWidth = 1.4;
        targetCtx.beginPath(); targetCtx.moveTo(13, 0); targetCtx.quadraticCurveTo(22, -2 + wisp * 0.7, 31, -2); targetCtx.stroke();
    } else if (role === 'LIJING') {
        // 李靖：松紋七星古劍
        targetCtx.fillStyle = '#e2e8f0'; targetCtx.fillRect(-1, -5, 3, 10);
        targetCtx.fillStyle = '#bae6fd';
        targetCtx.beginPath(); targetCtx.moveTo(2, -2.8); targetCtx.lineTo(30, 0); targetCtx.lineTo(2, 0); targetCtx.closePath(); targetCtx.fill();
        targetCtx.fillStyle = '#38bdf8';
        targetCtx.beginPath(); targetCtx.moveTo(2, 0); targetCtx.lineTo(30, 0); targetCtx.lineTo(2, 2.8); targetCtx.closePath(); targetCtx.fill();
    } else if (role === 'ARCHER') {
        // 隋軍神臂弩
        targetCtx.fillStyle = '#78350f'; targetCtx.fillRect(-3, -2, 18, 4);
        targetCtx.strokeStyle = '#fbbf24'; targetCtx.lineWidth = 2.2;
        targetCtx.beginPath(); targetCtx.arc(12, 0, 10, -1.2, 1.2); targetCtx.stroke();
        targetCtx.strokeStyle = '#e2e8f0'; targetCtx.lineWidth = 1.2;
        targetCtx.beginPath(); targetCtx.moveTo(2, -1); targetCtx.lineTo(18, -1); targetCtx.stroke();
    } else if (role.startsWith('BOSS')) {
        if (role === 'BOSS_1') {
            // 雷霸：雷火甕金大錘
            targetCtx.fillStyle = '#78350f'; targetCtx.fillRect(-5, -2.2, 34, 4.4);
            const maceG = targetCtx.createRadialGradient(29, -3, 2, 32, 0, 12);
            maceG.addColorStop(0, '#fef08a'); maceG.addColorStop(0.6, '#d97706'); maceG.addColorStop(1, '#78350f');
            targetCtx.fillStyle = maceG;
            targetCtx.beginPath(); targetCtx.arc(32, 0, 11.5, 0, Math.PI * 2); targetCtx.fill();
        } else {
            // 宇文成都 / 麻叔謀 / 天罡劍靈：方天畫戟 / 天子聖劍
            targetCtx.fillStyle = role === 'BOSS_FINAL' ? '#0284c7' : '#78350f';
            targetCtx.fillRect(-6, -2, 40, 4);
            targetCtx.fillStyle = role === 'BOSS_FINAL' ? '#e0f2fe' : '#fde047';
            targetCtx.beginPath(); targetCtx.moveTo(32, -5); targetCtx.lineTo(44, 0); targetCtx.lineTo(32, 5); targetCtx.closePath(); targetCtx.fill();
            targetCtx.beginPath(); targetCtx.arc(28, -5, 6, Math.PI, Math.PI * 2); targetCtx.fill();
        }
    } else if (role === 'THUG' || role === 'GUARD') {
        targetCtx.fillStyle = '#57534e'; targetCtx.fillRect(-3, -1.5, 16, 3);
        targetCtx.fillStyle = '#d4d4d8';
        targetCtx.beginPath(); targetCtx.moveTo(12, -4); targetCtx.lineTo(28, -2); targetCtx.lineTo(24, 3); targetCtx.lineTo(12, 2); targetCtx.closePath(); targetCtx.fill();
    } else if (role === 'DAOIST') {
        // 道士竹簡/拂塵
        targetCtx.fillStyle = '#d6d3d1'; targetCtx.fillRect(-1, -2, 16, 4);
        targetCtx.strokeStyle = '#f8fafc'; targetCtx.lineWidth = 2;
        targetCtx.beginPath(); targetCtx.moveTo(14, 0); targetCtx.quadraticCurveTo(22, -4, 27, 4); targetCtx.stroke();
    }

    targetCtx.restore();
    targetCtx.restore();
}

// --- 玩家攻擊與四大技能系統 ---
function triggerAction(action) {
    initAudio();
    if (gameState === 'DIALOGUE') {
        if (action === 'INTERACT') advanceDialogue();
        return;
    }

    if (action === 'INTERACT') {
        tryInteract();
    } else if (action === 'ATTACK') {
        performNormalAttack();
    } else if (action === 'SKILL_K') {
        performDragonSlash();
    } else if (action === 'SKILL_U') {
        performEarthShatter();
    } else if (action === 'SKILL_I') {
        performThreeHeroesUlt();
    } else if (action === 'DASH') {
        performDash();
    } else if (action === 'POTION') {
        useHealingPotion();
    }
}

function performNormalAttack() {
    if (player.atkTimer > 4) return;
    player.atkTimer = 16;
    player.comboStep = (player.comboStep % 3) + 1;
    player.comboResetTimer = 45;
    playSFX('slash');

    const hitRange = 78;
    const dmgMult = player.comboStep === 3 ? 1.45 : 1.0;
    const dmg = Math.round(player.atkPower * dmgMult);

    // 專屬三連斬劍氣弧線特效
    const step = player.comboStep;
    vfxEffects.push({
        type: 'SLASH_ARC',
        layer: 'air',
        x: player.x + player.facing * 18,
        y: player.y - 24,
        facing: player.facing,
        step,
        radius: step === 3 ? 72 : 54,
        timer: 0,
        maxTimer: step === 3 ? 16 : 12
    });
    spawnParticles(player.x + player.facing * 36, player.y - 22, step === 3 ? '#fef08a' : '#fb923c', step === 3 ? 16 : 8, 'spark');

    if (step === 3) {
        screenShake = Math.max(screenShake, 7);
        shockwaves.push({
            x: player.x + player.facing * 34, y: player.y + 4,
            r: 10, maxR: 78, tilt: 0.56,
            color: '#f59e0b', innerColor: '#fef08a', lineWidth: 4, alpha: 0.92
        });
    }

    enemies.forEach(en => {
        const dx = en.x - player.x;
        const dy = en.y - player.y;
        const dist = Math.hypot(dx, dy);
        const inFront = (dx * player.facing >= -18);
        if (dist <= hitRange + en.r && inFront) {
            damageEnemy(en, dmg, 18, player.facing * 7);
            player.sp = Math.min(player.maxSp, player.sp + 7);
        }
    });
}

// [K] 赤龍破空斬 (20 SP)
function notifySkillCooldown(name, cdFrames) {
    if (player.cdNotifyTimer > 0) return;
    player.cdNotifyTimer = 24;
    spawnFloatText(player.x, player.y - 42, `⏳ ${name}冷卻中 (${(cdFrames / 60).toFixed(1)}s)`, '#cbd5e1', 14);
}

function performDragonSlash() {
    if (player.cdK > 0) {
        notifySkillCooldown('赤龍斬', player.cdK);
        return;
    }
    if (player.sp < 20) {
        spawnFloatText(player.x, player.y - 40, '真氣不足 (需 20 SP)！', '#38bdf8', 15);
        return;
    }
    player.sp -= 20;
    player.cdK = SKILL_COOLDOWNS.K;
    player.atkTimer = 20;
    updateSkillCooldownUI();
    playSFX('slash');
    screenShake = 8;

    vfxEffects.push({
        type: 'SLASH_ARC',
        layer: 'air',
        x: player.x + player.facing * 20,
        y: player.y - 24,
        facing: player.facing,
        step: 3,
        radius: 64,
        timer: 0,
        maxTimer: 14
    });

    projectiles.push({
        x: player.x + player.facing * 28,
        y: player.y - 18,
        vx: player.facing * 11.5,
        vy: 0,
        r: 32,
        dmg: Math.round(player.atkPower * 2.1),
        poiseDmg: 35,
        fromPlayer: true,
        style: 'DRAGON_WAVE',
        color: '#f97316',
        life: 55,
        hitSet: new Set()
    });
    spawnParticles(player.x + player.facing * 26, player.y - 18, '#fb923c', 14, 'spark');
    spawnFloatText(player.x, player.y - 48, '🔥 赤龍破空斬！', '#fb923c', 18);
}

// [U] 霸王裂地破 (35 SP - 專門擊碎 Boss 黃色護體罡氣)
function performEarthShatter() {
    if (player.cdU > 0) {
        notifySkillCooldown('裂地破', player.cdU);
        return;
    }
    if (player.sp < 35) {
        spawnFloatText(player.x, player.y - 40, '真氣不足 (需 35 SP)！', '#38bdf8', 15);
        return;
    }
    player.sp -= 35;
    player.cdU = SKILL_COOLDOWNS.U;
    player.atkTimer = 24;
    updateSkillCooldownUI();
    playSFX('quake');
    screenShake = 18;

    // 地面透視地裂紋 + 衝天黃金震氣光柱 + 碎石金晶破片
    vfxEffects.push({
        type: 'GROUND_FISSURE',
        layer: 'ground',
        x: player.x,
        y: player.y + 4,
        maxR: 165,
        cracks: Array.from({ length: 8 }, (_, idx) => {
            const ang = (idx / 8) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
            return { ang, len: 0.72 + Math.random() * 0.28, jag: (Math.random() - 0.5) * 0.35 };
        }),
        timer: 0,
        maxTimer: 36
    });
    vfxEffects.push({
        type: 'PILLAR_BLAST',
        layer: 'air',
        x: player.x,
        y: player.y,
        color: '#fbbf24',
        coreColor: '#fef9c3',
        w: 72,
        h: 195,
        timer: 0,
        maxTimer: 20
    });
    shockwaves.push({
        x: player.x, y: player.y + 4,
        r: 14, maxR: 180, tilt: 0.56,
        color: '#f59e0b', innerColor: '#fef08a', lineWidth: 6, alpha: 1.0
    });
    shockwaves.push({
        x: player.x, y: player.y + 4,
        r: 8, maxR: 120, tilt: 0.56,
        color: '#ef4444', innerColor: '#ffffff', lineWidth: 3, alpha: 0.9
    });
    spawnParticles(player.x, player.y - 4, '#fbbf24', 22, 'shard');
    spawnParticles(player.x, player.y - 12, '#fde047', 18, 'spark');
    spawnFloatText(player.x, player.y - 52, '💥 霸王裂地破（碎罡氣）！', '#fde047', 20);

    enemies.forEach(en => {
        const dist = Math.hypot(en.x - player.x, en.y - player.y);
        if (dist <= 175 + en.r) {
            damageEnemy(en, Math.round(player.atkPower * 2.6), 95, Math.sign(en.x - player.x) * 14);
        }
    });
}

// [I] 風塵三俠合擊 (55 SP - 全螢幕劍陣風暴)
function performThreeHeroesUlt() {
    if (player.cdI > 0) {
        notifySkillCooldown('三俠合擊', player.cdI);
        return;
    }
    if (player.sp < 55) {
        spawnFloatText(player.x, player.y - 40, '真氣不足 (需 55 SP)！', '#c084fc', 15);
        return;
    }
    player.sp -= 55;
    player.cdI = SKILL_COOLDOWNS.I;
    player.invulnTimer = 45;
    updateSkillCooldownUI();
    updateUIHeader();
    playSFX('quake');
    screenShake = 24;
    flashColor = '#fde047';
    flashAlpha = 0.35;

    // 地面巨型天罡八卦劍陣 + 空中三俠幻影流光連斬
    vfxEffects.push({
        type: 'ULT_ARRAY',
        layer: 'ground',
        x: player.x,
        y: player.y + 4,
        maxR: 320,
        timer: 0,
        maxTimer: 48
    });
    vfxEffects.push({
        type: 'THREE_HEROES_SWEEP',
        layer: 'air',
        x: player.x,
        y: player.y - 24,
        timer: 0,
        maxTimer: 32
    });
    shockwaves.push({
        x: player.x, y: player.y + 4,
        r: 20, maxR: 390, tilt: 0.56,
        color: '#c084fc', innerColor: '#fef08a', lineWidth: 6, alpha: 1.0
    });
    spawnFloatText(player.x, player.y - 60, '⚡ 風塵三俠・天罡劍陣合擊！', '#e879f9', 22);

    enemies.forEach(en => {
        // 每名敵人頭頂降下七星御劍 + 紅拂緋櫻 + 虯髯裂空斬光柱
        vfxEffects.push({
            type: 'ULT_STRIKE',
            layer: 'air',
            x: en.x,
            y: en.y,
            timer: 0,
            maxTimer: 28
        });
        damageEnemy(en, Math.round(player.atkPower * 4.2), en.type === 'DUMMY' ? 120 : 130, 0);
        spawnParticles(en.x, en.y - 24, '#e879f9', 14, 'spark');
        spawnParticles(en.x, en.y - 24, '#38bdf8', 10, 'shard');
    });
}

// [L] 疾風步閃避 (支援 Boss 紅區極限閃避回氣)
function performDash() {
    if (player.dashCooldown > 0) {
        notifySkillCooldown('疾風閃避', player.dashCooldown);
        return;
    }
    player.dashTimer = 12;
    player.dashCooldown = SKILL_COOLDOWNS.L;
    player.invulnTimer = 22;
    updateSkillCooldownUI();

    let dx = 0, dy = 0;
    if (keys['KeyA'] || keys['ArrowLeft']) dx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) dx += 1;
    if (keys['KeyW'] || keys['ArrowUp']) dy -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) dy += 1;
    if (dx === 0 && dy === 0) dx = player.facing;

    const len = Math.hypot(dx, dy) || 1;
    player.dashVx = (dx / len) * 11.5;
    player.dashVy = (dy / len) * 9.5;
    playSFX('slash');

    spawnParticles(player.x, player.y - 16, '#38bdf8', 10, 'spark');

    // 檢查是否在 Boss 紅區預警內觸發【極限閃避】
    enemies.forEach(en => {
        if (en.isBoss && en.telegraph && isPointInTelegraph(player.x, player.y, en.telegraph)) {
            player.sp = Math.min(player.maxSp, player.sp + 20);
            shockwaves.push({
                x: player.x, y: player.y + 4,
                r: 6, maxR: 88, tilt: 0.56,
                color: '#38bdf8', innerColor: '#ffffff', lineWidth: 4, alpha: 0.98
            });
            vfxEffects.push({
                type: 'HIT_SPARK',
                layer: 'air',
                x: player.x, y: player.y - 24,
                color: '#38bdf8', size: 42, timer: 0, maxTimer: 16
            });
            spawnFloatText(player.x, player.y - 55, '⚡ 極限閃避！+20 SP', '#38bdf8', 20);
        }
    });
}

// [H] 飲用 100 錢千年回春藥水
function useHealingPotion() {
    if (player.cdH > 0) {
        notifySkillCooldown('回春水', player.cdH);
        return;
    }
    if (player.potions <= 0) {
        spawnFloatText(player.x, player.y - 42, '🧪 藥水已用盡！請找胡萬金(100錢)或按 B 購買', '#f87171', 16);
        return;
    }
    player.potions--;
    player.cdH = SKILL_COOLDOWNS.H;
    const healHp = Math.round(player.maxHp * 0.5);
    player.hp = Math.min(player.maxHp, player.hp + healHp);
    player.sp = Math.min(player.maxSp, player.sp + 35);
    updateSkillCooldownUI();
    playSFX('potion');
    vfxEffects.push({
        type: 'HEAL_AURA',
        layer: 'air',
        x: player.x,
        y: player.y,
        timer: 0,
        maxTimer: 36
    });
    shockwaves.push({
        x: player.x, y: player.y + 4,
        r: 8, maxR: 76, tilt: 0.56,
        color: '#10b981', innerColor: '#a7f3d0', lineWidth: 3.5, alpha: 0.92
    });
    spawnParticles(player.x, player.y - 16, '#4ade80', 16, 'petal');
    spawnFloatText(player.x, player.y - 48, `🧪 飲用千年回春水！+${healHp} HP / +35 SP`, '#4ade80', 18);
    updateUIHeader();
}

// --- 敵人受擊、護體罡氣破防與擊殺獎勵 ---
function damageEnemy(en, dmg, poiseDmg, knockbackX) {
    let finalDmg = dmg;
    if (en.isBoss && en.stunnedTimer > 0) {
        finalDmg = Math.round(dmg * 1.8); // 破防虛弱 1.8 倍傷害
    }

    en.hp -= finalDmg;
    en.hitFlash = 8;
    if (!en.isBoss && en.type !== 'DUMMY') {
        en.x = Math.max(80, Math.min(W - 80, en.x + knockbackX));
    }
    playSFX('hit');
    vfxEffects.push({
        type: 'HIT_SPARK',
        layer: 'air',
        x: en.x + (Math.random() - 0.5) * 14,
        y: en.y - 24 + (Math.random() - 0.5) * 12,
        color: en.stunnedTimer > 0 ? '#fde047' : '#fb923c',
        size: en.stunnedTimer > 0 ? 32 : 22,
        timer: 0,
        maxTimer: 10
    });
    spawnParticles(en.x, en.y - 22, '#fbbf24', 8, 'spark');
    spawnFloatText(
        en.x + (Math.random() - 0.5) * 20,
        en.y - 45,
        en.stunnedTimer > 0 ? `💥 破防暴擊 -${finalDmg}` : `-${finalDmg}`,
        en.stunnedTimer > 0 ? '#fde047' : '#f87171',
        en.stunnedTimer > 0 ? 20 : 16
    );

    // 削減 Boss 黃色護體罡氣條
    if (en.isBoss && en.stunnedTimer <= 0 && en.poise > 0) {
        en.poise = Math.max(0, en.poise - poiseDmg);
        if (en.poise <= 0) {
            en.stunnedTimer = 240; // 4 秒破防虛弱
            en.telegraph = null;    // 打斷正在蓄力的紅區殺招
            screenShake = 18;
            shockwaves.push({ x: en.x, y: en.y, r: 10, maxR: 150, color: '#fde047', alpha: 1 });
            spawnFloatText(en.x, en.y - 72, '⚡ 護體罡氣擊碎！陷入 1.8 倍受傷虛弱！', '#fde047', 21);
        }
    }

    // 木人樁不死回血
    if (en.type === 'DUMMY' && en.hp < 50000) {
        en.hp = 99999;
    }

    // 擊殺判定
    if (en.hp <= 0 && en.type !== 'DUMMY') {
        const rewardCoins = en.isBoss ? 220 : 55;
        player.coins += rewardCoins;
        player.kills++;
        playSFX('coin');
        spawnParticles(en.x, en.y - 15, '#fde047', 26);
        spawnFloatText(en.x, en.y - 35, `💰 擊破敵軍 +${rewardCoins} 五銖錢！`, '#fde047', 18);
        updateUIHeader();
    }

    enemies = enemies.filter(e => e.hp > 0);
}

// --- 互動、對話、100錢藥商與國文選擇題 (答錯天雷扣血 45 HP) ---
let activeDialogueList = [];
let activeDialogueIdx = 0;
let dialoguePartnerRole = 'DAOIST';
let dialoguePartnerName = '說書人・杜光庭';
const portraitStageState = {
    leftRole: 'DAOIST',   // 左側：NPC / 考官 (面向右)
    rightRole: 'PLAYER',  // 右側：主角虯髯客 (面向左)
    activeSide: 'left'
};

const ROLE_DISPLAY_NAMES = {
    PLAYER: '虯髯客・張仲堅',
    HONGFU: '紅拂女・張出塵',
    LIJING: '衛公・李靖',
    LISHIMIN: '太原公子・李世民',
    DAOIST: '說書人・杜光庭',
    MERCHANT: '西域藥商・胡萬金',
    STELE: '汾陽橋・太原奇氣碑'
};

function tryInteract() {
    // 1. 檢查寶箱
    for (let box of chests) {
        if (!box.opened && Math.hypot(player.x - box.x, player.y - box.y) < 75) {
            box.opened = true;
            player.coins += box.coins;
            player.potions += box.potions;
            playSFX('coin');
            spawnParticles(box.x, box.y, '#fde047', 24);
            spawnFloatText(box.x, box.y - 40, `🎁 開啟【${box.name}】+${box.coins}錢 & +${box.potions}瓶藥水！`, '#fde047', 18);
            updateUIHeader();
            return;
        }
    }

    // 2. 檢查 NPC 與藥商
    for (let npc of npcs) {
        if (Math.hypot(player.x - npc.x, player.y - npc.y) < 88) {
            if (npc.isMerchant) {
                openMerchantDialogue(npc);
            } else if (npc.dialogue) {
                const pRole = npc.role === 'STELE' ? 'DAOIST' : npc.role;
                startDialogueSequence(npc.dialogue, pRole, npc.name);
            }
            return;
        }
    }

    spawnFloatText(player.x, player.y - 38, '💡 請走近人物、藥商或寶箱再按 [E]', '#d6d3d1', 14);
}

function openMerchantDialogue(npc) {
    startDialogueSequence([
        {
            type: 'MERCHANT_SHOP',
            speaker: npc.name,
            role: 'MERCHANT',
            text: '「客官吉祥！小老兒自西域萬里行商而來，特備祖傳【🧪 千年回春藥水】，每瓶只收 100 五銖錢！戰場上按 [H] 鍵飲用即可瞬間恢復 50% 氣血與 35 點真氣，要買幾瓶備用嗎？」'
        }
    ], 'MERCHANT', npc.name);
}

function startDialogueSequence(list, partnerRole = null, partnerName = null) {
    thunderCutsceneTimer = 0;
    activeDialogueList = list;
    activeDialogueIdx = 0;
    const detectedStep = list.find(s => s && s.role && s.role !== 'PLAYER');
    dialoguePartnerRole = partnerRole || (detectedStep ? detectedStep.role : 'DAOIST');
    dialoguePartnerName = partnerName || (detectedStep ? detectedStep.speaker : ROLE_DISPLAY_NAMES[dialoguePartnerRole] || '太學考官');
    gameState = 'DIALOGUE';
    document.getElementById('dialogue-overlay').classList.remove('hidden');
    renderCurrentDialogueStep();
}

function applySpeakerSpotlight(activeSide) {
    const leftCard = document.getElementById('portrait-card-left');
    const rightCard = document.getElementById('portrait-card-right');
    const activeClass = 'border-amber-400 shadow-[0_0_32px_rgba(251,191,36,0.45)] opacity-100 scale-[1.02]';
    const dimClass = 'border-amber-800/60 opacity-75 scale-[0.97]';
    const base = 'w-56 sm:w-64 lg:w-60 xl:w-[270px] shrink-0 bg-[#110904] border-2 rounded-2xl overflow-hidden flex flex-col justify-between transition-all duration-200 ';
    if (leftCard) leftCard.className = base + (activeSide === 'left' ? activeClass : dimClass);
    if (rightCard) rightCard.className = base + (activeSide === 'right' ? activeClass : dimClass);
}

function renderCurrentDialogueStep() {
    const step = activeDialogueList[activeDialogueIdx];
    if (!step) {
        closeDialogue();
        return;
    }

    const titleBadge = document.getElementById('dialogue-title-badge');
    const leftTag = document.getElementById('dialogue-speaker-left');
    const rightTag = document.getElementById('dialogue-speaker-right');
    const activeLine = document.getElementById('dialogue-active-speaker-line');
    const textEl = document.getElementById('dialogue-text');
    const optionsEl = document.getElementById('dialogue-options');
    const feedbackEl = document.getElementById('dialogue-feedback');
    const nextHintEl = document.getElementById('dialogue-next-hint');

    optionsEl.innerHTML = '';
    feedbackEl.classList.add('hidden');
    updateDialogueStatusBadge();

    // 主角固定在右側（全身直立面向左），對話對象／考官在左側（全身直立面向右）
    portraitStageState.rightRole = 'PLAYER';
    rightTag.textContent = ROLE_DISPLAY_NAMES.PLAYER;

    if (step.type === 'QA') {
        const qa = QA_DATABASE.find(q => q.id === step.qaId) || QA_DATABASE[0];
        titleBadge.textContent = `⚡ 國文隨堂問答`;
        titleBadge.className = 'bg-rose-900/95 border-2 border-rose-400 text-rose-100 text-sm sm:text-base md:text-lg font-black px-4 py-1 rounded-full shadow';
        portraitStageState.leftRole = 'DAOIST';
        portraitStageState.activeSide = 'left';
        leftTag.textContent = '太學考官・杜光庭';
        activeLine.textContent = '🎓 太學考官出題（答錯將遭天雷反噬）：';

        textEl.textContent = qa.q;
        nextHintEl.classList.add('hidden');

        qa.options.forEach((optStr, idx) => {
            const choiceNum = idx + 1;
            const btn = document.createElement('button');
            btn.className = 'w-full text-left bg-[#29170d] hover:bg-[#4b2814] border-2 border-amber-600/85 hover:border-amber-300 rounded-xl px-4 sm:px-5 py-3 text-base sm:text-xl font-bold text-stone-50 transition flex items-center justify-between gap-3 shadow-md';
            btn.innerHTML = `<span class="leading-snug">${optStr}</span><span class="shrink-0 bg-amber-800/90 border border-amber-400/80 text-amber-200 px-3 py-1 rounded-lg text-xs sm:text-sm font-black">[${choiceNum}]</span>`;
            btn.onclick = () => submitQAAnswer(qa, choiceNum);
            optionsEl.appendChild(btn);
        });

    } else if (step.type === 'MERCHANT_SHOP') {
        titleBadge.textContent = '🧪 西域行腳藥商';
        titleBadge.className = 'bg-emerald-900/95 border-2 border-emerald-400 text-emerald-100 text-sm sm:text-base md:text-lg font-black px-4 py-1 rounded-full shadow';
        portraitStageState.leftRole = 'MERCHANT';
        portraitStageState.activeSide = 'left';
        leftTag.textContent = '西域藥商・胡萬金';
        activeLine.textContent = '🧪 胡萬金：';
        textEl.textContent = step.text;
        nextHintEl.classList.add('hidden');

        const buy1Btn = document.createElement('button');
        buy1Btn.className = 'w-full text-left bg-emerald-950/90 hover:bg-emerald-800 border-2 border-emerald-400 rounded-xl px-4 sm:px-5 py-3 text-base sm:text-lg font-bold text-emerald-100 transition flex justify-between items-center gap-3';
        buy1Btn.innerHTML = `<span>[1] 🧪 購買「千年回春藥水」</span><span class="shrink-0 text-amber-300 font-black">💰 100 錢</span>`;
        buy1Btn.onclick = () => buyPotionFromMerchant(1);

        const openForgeBtn = document.createElement('button');
        openForgeBtn.className = 'w-full text-left bg-amber-950/90 hover:bg-amber-800 border-2 border-amber-500 rounded-xl px-4 sm:px-5 py-3 text-base sm:text-lg font-bold text-amber-100 transition flex justify-between items-center gap-3';
        openForgeBtn.innerHTML = `<span>[2] ⚒️ 神兵鍛造鋪</span><span class="shrink-0 text-amber-300 font-black">前往強化</span>`;
        openForgeBtn.onclick = () => { closeDialogue(); openModal('modal-shop'); };

        const leaveBtn = document.createElement('button');
        leaveBtn.className = 'w-full text-left bg-stone-900 hover:bg-stone-800 border-2 border-stone-600 rounded-xl px-4 sm:px-5 py-2.5 text-sm sm:text-base font-bold text-stone-300 transition';
        leaveBtn.textContent = '[3] 暫時不用';
        leaveBtn.onclick = () => closeDialogue();

        optionsEl.appendChild(buy1Btn);
        optionsEl.appendChild(openForgeBtn);
        optionsEl.appendChild(leaveBtn);

    } else {
        // 一般歷史劇情對話（左：對象，右：主角虯髯客）
        titleBadge.textContent = '📜 劇情演繹';
        titleBadge.className = 'bg-amber-800/90 border-2 border-amber-400 text-amber-100 text-sm sm:text-base md:text-lg font-black px-4 py-1 rounded-full shadow';
        const speakerRole = step.role || 'PLAYER';
        if (speakerRole === 'PLAYER') {
            portraitStageState.activeSide = 'right';
            portraitStageState.leftRole = dialoguePartnerRole || 'DAOIST';
            rightTag.textContent = step.speaker || ROLE_DISPLAY_NAMES.PLAYER;
            leftTag.textContent = dialoguePartnerName || ROLE_DISPLAY_NAMES[portraitStageState.leftRole] || '江湖俠客';
            activeLine.textContent = `🗣️ ${step.speaker || ROLE_DISPLAY_NAMES.PLAYER}：`;
        } else {
            dialoguePartnerRole = speakerRole;
            dialoguePartnerName = step.speaker || ROLE_DISPLAY_NAMES[speakerRole] || '江湖俠客';
            portraitStageState.activeSide = 'left';
            portraitStageState.leftRole = speakerRole;
            leftTag.textContent = dialoguePartnerName;
            activeLine.textContent = `🗣️ ${dialoguePartnerName}：`;
        }
        textEl.textContent = step.text;
        nextHintEl.classList.remove('hidden');
    }

    applySpeakerSpotlight(portraitStageState.activeSide);
    renderDualPortraits();
}

function buyPotionFromMerchant(count) {
    const cost = count * 100;
    const feedbackEl = document.getElementById('dialogue-feedback');
    feedbackEl.classList.remove('hidden');

    if (player.coins < cost) {
        feedbackEl.className = 'p-3.5 sm:p-4 rounded-xl border-2 border-rose-500 bg-rose-950/95 text-rose-100 text-base sm:text-lg font-bold shadow-lg';
        feedbackEl.textContent = `❌ 五銖錢不足（需要 ${cost} 錢，目前持有 ${player.coins} 錢）！可打破木箱或回答考題賺取五銖錢。`;
        return;
    }

    player.coins -= cost;
    player.potions += count;
    playSFX('coin');
    updateUIHeader();
    updateDialogueStatusBadge();

    feedbackEl.className = 'p-3.5 sm:p-4 rounded-xl border-2 border-emerald-400 bg-emerald-950/95 text-emerald-100 text-base sm:text-lg font-bold shadow-lg';
    feedbackEl.textContent = `✅ 購買成功！花費 ${cost} 錢購得 ${count} 瓶【千年回春藥水】（目前持有 ${player.potions} 瓶，戰鬥中按 H 鍵即可飲用）！`;
}

// 處理國文考題作答（答錯觸發天雷扣血 45 HP）
function submitQAAnswer(qa, choiceNum) {
    const feedbackEl = document.getElementById('dialogue-feedback');
    const nextHintEl = document.getElementById('dialogue-next-hint');
    const overlayEl = document.getElementById('dialogue-overlay');
    feedbackEl.classList.remove('hidden');

    if (choiceNum === qa.correct) {
        // 答對獎勵
        playSFX('correct');
        const firstTime = !player.qaSolved.has(qa.id);
        player.qaSolved.add(qa.id);
        const reward = firstTime ? 120 : 40;
        player.coins += reward;
        player.sp = player.maxSp;
        updateUIHeader();
        updateDialogueStatusBadge();

        feedbackEl.className = 'p-4 sm:p-5 rounded-xl border-2 border-emerald-400 bg-emerald-950/95 text-emerald-100 text-base sm:text-xl font-bold leading-relaxed shadow-lg';
        feedbackEl.innerHTML = `⭕ <b>回答正確！獎勵 +${reward} 五銖錢 ＆ 真氣全滿！</b><br><span class="text-emerald-200">${qa.expl}</span>`;
        nextHintEl.classList.remove('hidden');
    } else {
        // 答錯：關閉對話並立即歸還角色控制權，直接在地圖視角觸發天雷轟擊 (-45 HP)
        closeDialogue();
        playSFX('thunder');
        player.thunderCount++;
        player.hp = Math.max(1, player.hp - 45);
        player.invulnTimer = 75;
        thunderCutsceneTimer = 28; // 僅用於電擊閃白視覺特效，不鎖定移動也不再跳回考題
        screenShake = 28;
        flashColor = '#38bdf8';
        flashAlpha = 0.68;
        lightningBolt = { x: player.x, y: player.y, timer: 42 };
        shockwaves.push({
            x: player.x, y: player.y + 4,
            r: 10, maxR: 115, tilt: 0.56,
            color: '#38bdf8', innerColor: '#ffffff', lineWidth: 5, alpha: 1.0
        });
        vfxEffects.push({
            type: 'HIT_SPARK',
            layer: 'air',
            x: player.x, y: player.y - 26,
            color: '#38bdf8', size: 46, timer: 0, maxTimer: 22
        });
        spawnParticles(player.x, player.y - 22, '#38bdf8', 20, 'spark');
        spawnFloatText(player.x, player.y - 68, '⚡ 答錯遭天雷轟頂！-45 HP', '#f87171', 23);

        updateUIHeader();
    }
}

function advanceDialogue() {
    activeDialogueIdx++;
    if (activeDialogueIdx >= activeDialogueList.length) {
        closeDialogue();
    } else {
        renderCurrentDialogueStep();
    }
}

function closeDialogue() {
    thunderCutsceneTimer = 0;
    gameState = 'PLAY';
    document.getElementById('dialogue-overlay').classList.add('hidden');
}

function updateDialogueStatusBadge() {
    const el = document.getElementById('dialogue-player-status');
    if (el) {
        el.textContent = `❤️ ${Math.ceil(player.hp)}/${player.maxHp} ｜ 💰 ${player.coins}錢 ｜ 🧪 ${player.potions}`;
    }
}

// 繪製對話左右雙角色立體舞台 (左：對象面向右，右：主角虯髯客面向左，雙角皆全身直立於 3D 石台)
function renderDualPortraits() {
    drawCharacterStage(pCtxLeft, portraitCanvasLeft, portraitStageState.leftRole, 1, portraitStageState.activeSide === 'left');
    drawCharacterStage(pCtxRight, portraitCanvasRight, portraitStageState.rightRole, -1, portraitStageState.activeSide === 'right');
}

function drawPortrait(role) {
    portraitStageState.leftRole = role;
    renderDualPortraits();
}

function drawCharacterStage(targetCtx, targetCanvas, role, facing, isActive) {
    const pw = targetCanvas.width;
    const ph = targetCanvas.height;
    targetCtx.clearRect(0, 0, pw, ph);

    const accent = role === 'HONGFU' ? '#7e22ce'
        : (role === 'LIJING' ? '#1d4ed8'
        : (role === 'MERCHANT' ? '#047857'
        : (role === 'LISHIMIN' ? '#b45309' : '#92400e')));

    // 背景漸層與舞台聚光
    const bgGrad = targetCtx.createRadialGradient(pw * 0.5, ph * 0.42, 16, pw * 0.5, ph * 0.48, pw * 0.72);
    bgGrad.addColorStop(0, isActive ? accent : '#3b2010');
    bgGrad.addColorStop(0.58, '#1e1008');
    bgGrad.addColorStop(1, '#080402');
    targetCtx.fillStyle = bgGrad;
    targetCtx.fillRect(0, 0, pw, ph);

    // 遠山剪影與古風雙環圓月
    targetCtx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    targetCtx.beginPath();
    targetCtx.moveTo(0, ph); targetCtx.lineTo(0, ph * 0.76); targetCtx.lineTo(pw * 0.25, ph * 0.62);
    targetCtx.lineTo(pw * 0.56, ph * 0.74); targetCtx.lineTo(pw * 0.85, ph * 0.58); targetCtx.lineTo(pw, ph * 0.7); targetCtx.lineTo(pw, ph);
    targetCtx.closePath();
    targetCtx.fill();

    // 頂部聚光燈光錐
    if (isActive) {
        const cone = targetCtx.createLinearGradient(0, 0, 0, ph * 0.9);
        cone.addColorStop(0, 'rgba(254, 240, 138, 0.22)');
        cone.addColorStop(1, 'rgba(254, 240, 138, 0)');
        targetCtx.fillStyle = cone;
        targetCtx.beginPath();
        targetCtx.moveTo(pw * 0.34, 0); targetCtx.lineTo(pw * 0.66, 0);
        targetCtx.lineTo(pw * 0.92, ph * 0.88); targetCtx.lineTo(pw * 0.08, ph * 0.88);
        targetCtx.closePath();
        targetCtx.fill();
    }

    targetCtx.strokeStyle = isActive ? 'rgba(251, 191, 36, 0.52)' : 'rgba(251, 191, 36, 0.2)';
    targetCtx.lineWidth = 2;
    targetCtx.beginPath(); targetCtx.arc(pw * 0.5, ph * 0.4, 92, 0, Math.PI * 2); targetCtx.stroke();

    // 3D 立體圓形演武石台底座
    const pedY = 296;
    targetCtx.fillStyle = 'rgba(0,0,0,0.6)';
    targetCtx.beginPath(); targetCtx.ellipse(pw * 0.5, pedY + 14, 108, 30, 0, 0, Math.PI * 2); targetCtx.fill();

    const sideG = targetCtx.createLinearGradient(pw * 0.5 - 100, 0, pw * 0.5 + 100, 0);
    sideG.addColorStop(0, '#1c1917'); sideG.addColorStop(0.5, '#57534e'); sideG.addColorStop(1, '#1c1917');
    targetCtx.fillStyle = sideG;
    targetCtx.beginPath();
    targetCtx.ellipse(pw * 0.5, pedY + 8, 100, 26, 0, 0, Math.PI);
    targetCtx.lineTo(pw * 0.5 - 100, pedY);
    targetCtx.ellipse(pw * 0.5, pedY, 100, 26, 0, Math.PI, 0, true);
    targetCtx.closePath();
    targetCtx.fill();

    const topG = targetCtx.createRadialGradient(pw * 0.5 - 20, pedY - 8, 8, pw * 0.5, pedY, 100);
    topG.addColorStop(0, isActive ? '#78716c' : '#44403c');
    topG.addColorStop(1, '#292524');
    targetCtx.fillStyle = topG;
    targetCtx.beginPath(); targetCtx.ellipse(pw * 0.5, pedY, 100, 26, 0, 0, Math.PI * 2); targetCtx.fill();
    targetCtx.strokeStyle = isActive ? '#fbbf24' : '#92400e';
    targetCtx.lineWidth = 2;
    targetCtx.stroke();

    // 角色全身直立於石台上
    drawAncientCharacter(targetCtx, pw * 0.5 - facing * 8, 286, role, facing, 0, false, 0, 3.05, false);
}

// --- Boss 四大紅區殺招與二階段狂暴 AI ---
function isPointInTelegraph(px, py, tel) {
    if (!tel) return false;
    if (tel.type === 'CHARGE') {
        // 矩形衝鋒紅區
        const dx = px - tel.x;
        const dy = py - tel.y;
        const cos = Math.cos(-tel.angle);
        const sin = Math.sin(-tel.angle);
        const rx = dx * cos - dy * sin;
        const ry = dx * sin + dy * cos;
        return rx >= 0 && rx <= tel.len && Math.abs(ry) <= tel.w / 2;
    } else if (tel.type === 'THUNDER_CIRCLES') {
        return tel.circles.some(c => Math.hypot(px - c.x, py - c.y) <= c.r);
    } else if (tel.type === 'WHIRLWIND') {
        return Math.hypot(px - tel.x, py - tel.y) <= tel.r;
    } else if (tel.type === 'FAN_WAVE') {
        const dist = Math.hypot(px - tel.x, py - tel.y);
        return dist <= 180;
    }
    return false;
}

function updateEnemiesAndBoss() {
    const dmgScale = DIFFICULTIES[diffIndex].dmgMult;

    enemies.forEach(en => {
        if (en.hitFlash > 0) en.hitFlash--;
        if (en.type === 'DUMMY') return;

        // 破防虛弱暈眩中
        if (en.stunnedTimer > 0) {
            en.stunnedTimer--;
            if (en.stunnedTimer === 0) {
                en.poise = en.maxPoise; // 恢復護體罡氣
            }
            return;
        }

        const dx = player.x - en.x;
        const dy = player.y - en.y;
        const dist = Math.hypot(dx, dy);
        en.facing = dx >= 0 ? 1 : -1;

        if (en.isBoss) {
            // 檢查是否進入 55% 血量二階段【🔥 狂暴覺醒】
            if (!en.enraged && en.hp <= en.maxHp * 0.55) {
                en.enraged = true;
                screenShake = 20;
                flashColor = '#ef4444';
                flashAlpha = 0.35;
                shockwaves.push({ x: en.x, y: en.y, r: 15, maxR: 220, color: '#ef4444', alpha: 1 });
                spawnFloatText(en.x, en.y - 75, `🔥 【${en.name}】二階段・狂暴覺醒！`, '#f87171', 22);
            }

            // 若正在施放紅區預警殺招
            if (en.telegraph) {
                en.telegraph.timer++;
                if (en.telegraph.timer >= en.telegraph.maxTimer) {
                    executeBossTelegraphAttack(en, dmgScale);
                    en.telegraph = null;
                    en.atkCooldown = en.enraged ? 48 : 78;
                }
                return;
            }

            // Boss 移動與發動四大紅區殺招
            const moveSpd = en.enraged ? 2.3 : 1.65;
            if (dist > 70) {
                en.x += (dx / dist) * moveSpd;
                en.y += (dy / dist) * moveSpd * 0.85;
                en.walkCycle += 0.18;
            }

            en.atkCooldown--;
            if (en.atkCooldown <= 0) {
                const roll = Math.random();
                const windup = en.enraged ? 40 : 54;
                if (roll < 0.28) {
                    // 殺招 1：破軍直線衝鋒
                    const ang = Math.atan2(dy, dx);
                    en.telegraph = {
                        type: 'CHARGE',
                        label: '⚠️ 破軍衝鋒（按 L 閃避）',
                        x: en.x, y: en.y,
                        angle: ang, len: 290, w: 68,
                        timer: 0, maxTimer: windup
                    };
                } else if (roll < 0.56) {
                    // 殺招 2：連環天雷轟（多重紅圈）
                    const circles = [
                        { x: player.x, y: player.y, r: 62 },
                        { x: Math.max(90, Math.min(W - 90, player.x + (Math.random() - 0.5) * 180)), y: Math.max(240, Math.min(H - 40, player.y + (Math.random() - 0.5) * 110)), r: 58 },
                        { x: Math.max(90, Math.min(W - 90, player.x + (Math.random() - 0.5) * 180)), y: Math.max(240, Math.min(H - 40, player.y + (Math.random() - 0.5) * 110)), r: 58 }
                    ];
                    en.telegraph = {
                        type: 'THUNDER_CIRCLES',
                        label: '⚠️ 連環天雷轟',
                        circles,
                        timer: 0, maxTimer: windup
                    };
                } else if (roll < 0.80) {
                    // 殺招 3：烈焰弧月劍氣（扇形遠程彈幕）
                    const ang = Math.atan2(dy, dx);
                    en.telegraph = {
                        type: 'FAN_WAVE',
                        label: '⚠️ 烈焰扇形劍氣',
                        x: en.x, y: en.y,
                        angle: ang,
                        timer: 0, maxTimer: windup - 8
                    };
                } else {
                    // 殺招 4：霸王旋風絞殺陣
                    en.telegraph = {
                        type: 'WHIRLWIND',
                        label: '⚠️ 霸王旋風斬',
                        x: en.x, y: en.y,
                        r: 135,
                        timer: 0, maxTimer: windup
                    };
                }
            }

        } else {
            // 一般小怪 (惡霸 / 驍果鐵衛 / 神臂弩手)
            if (en.type === 'ARCHER') {
                if (dist > 260) {
                    en.x += (dx / dist) * 1.4;
                    en.y += (dy / dist) * 1.2;
                } else if (dist < 140) {
                    en.x -= (dx / dist) * 1.2;
                }
                en.atkCooldown--;
                if (en.atkCooldown <= 0) {
                    en.atkCooldown = 105;
                    const ang = Math.atan2(dy, dx);
                    projectiles.push({
                        x: en.x, y: en.y - 16,
                        vx: Math.cos(ang) * 7.2,
                        vy: Math.sin(ang) * 7.2,
                        r: 10,
                        dmg: Math.round(en.atk * dmgScale),
                        fromPlayer: false,
                        style: 'ARROW_BOLT',
                        color: '#f87171',
                        life: 90
                    });
                }
            } else {
                // 近戰小怪
                if (dist > 44) {
                    en.x += (dx / dist) * 1.75;
                    en.y += (dy / dist) * 1.45;
                    en.walkCycle += 0.16;
                } else {
                    en.atkCooldown--;
                    if (en.atkCooldown <= 0) {
                        en.atkCooldown = 55;
                        damagePlayer(Math.round(en.atk * dmgScale));
                    }
                }
            }
        }
    });
}

function executeBossTelegraphAttack(en, dmgScale) {
    const tel = en.telegraph;
    playSFX('quake');
    screenShake = 14;

    if (tel.type === 'CHARGE') {
        if (isPointInTelegraph(player.x, player.y, tel)) {
            damagePlayer(Math.round(en.atk * 1.35 * dmgScale));
        }
        const startX = tel.x;
        const startY = tel.y;
        en.x = Math.max(80, Math.min(W - 80, tel.x + Math.cos(tel.angle) * (tel.len - 30)));
        en.y = Math.max(235, Math.min(H - 35, tel.y + Math.sin(tel.angle) * (tel.len - 30)));
        vfxEffects.push({
            type: 'CHARGE_TRAIL',
            layer: 'air',
            x1: startX, y1: startY - 22,
            x2: en.x, y2: en.y - 22,
            color: '#ef4444',
            timer: 0, maxTimer: 18
        });
        shockwaves.push({
            x: en.x, y: en.y + 4, r: 10, maxR: 105, tilt: 0.56,
            color: '#ef4444', innerColor: '#fde047', lineWidth: 5, alpha: 0.95
        });
        spawnParticles(en.x, en.y - 16, '#f87171', 16, 'spark');

    } else if (tel.type === 'THUNDER_CIRCLES') {
        tel.circles.forEach(c => {
            vfxEffects.push({
                type: 'BRANCH_LIGHTNING',
                layer: 'air',
                x: c.x, y: c.y,
                color: '#facc15',
                glowColor: '#ef4444',
                timer: 0, maxTimer: 22
            });
            shockwaves.push({
                x: c.x, y: c.y, r: 8, maxR: c.r, tilt: 0.56,
                color: '#facc15', innerColor: '#ffffff', lineWidth: 4.5, alpha: 0.98
            });
            spawnParticles(c.x, c.y, '#fde047', 16, 'spark');
            if (Math.hypot(player.x - c.x, player.y - c.y) <= c.r) {
                damagePlayer(Math.round(en.atk * 1.25 * dmgScale));
            }
        });

    } else if (tel.type === 'FAN_WAVE') {
        const count = en.enraged ? 5 : 3;
        const spread = 0.26;
        for (let i = 0; i < count; i++) {
            const a = tel.angle + (i - (count - 1) / 2) * spread;
            projectiles.push({
                x: en.x, y: en.y - 15,
                vx: Math.cos(a) * 8.2,
                vy: Math.sin(a) * 8.2,
                r: 18,
                dmg: Math.round(en.atk * 1.1 * dmgScale),
                fromPlayer: false,
                style: 'BOSS_WAVE',
                color: '#c084fc',
                life: 85
            });
        }

    } else if (tel.type === 'WHIRLWIND') {
        vfxEffects.push({
            type: 'WHIRLWIND_CYCLONE',
            layer: 'air',
            x: en.x, y: en.y - 18,
            maxR: tel.r,
            timer: 0, maxTimer: 24
        });
        shockwaves.push({
            x: en.x, y: en.y + 4, r: 12, maxR: tel.r, tilt: 0.56,
            color: '#ef4444', innerColor: '#fca5a5', lineWidth: 5, alpha: 0.96
        });
        spawnParticles(en.x, en.y - 18, '#f87171', 20, 'spark');
        if (Math.hypot(player.x - en.x, player.y - en.y) <= tel.r) {
            damagePlayer(Math.round(en.atk * 1.3 * dmgScale));
        }
    }
}

function damagePlayer(rawDmg) {
    if (player.invulnTimer > 0) return;
    const dmg = Math.max(1, Math.round(rawDmg * (1 - player.defenseRate)));
    player.hp -= dmg;
    player.invulnTimer = 28;
    screenShake = 10;
    flashColor = '#dc2626';
    flashAlpha = 0.35;
    playSFX('hit');
    spawnFloatText(player.x, player.y - 45, `-${dmg} HP`, '#ef4444', 18);

    if (player.hp <= 0) {
        // 重傷調息保護機制（不卡關，原地調息恢復）
        player.hp = Math.round(player.maxHp * 0.65);
        player.sp = player.maxSp;
        player.invulnTimer = 60;
        spawnFloatText(player.x, player.y - 65, '🛡️ 風塵俠侶護體！重傷調息恢復 65% 氣血', '#fde047', 19);
    }
    updateUIHeader();
}

// --- 助戰夥伴 AI (紅拂女 & 李靖自動協助攻擊敵人) ---
function updateAllies() {
    allies.forEach(al => {
        const target = enemies.find(e => e.type !== 'DUMMY');
        if (!target) {
            // 跟隨玩家
            const dx = (player.x - 55) - al.x;
            const dy = player.y - al.y;
            if (Math.hypot(dx, dy) > 40) {
                al.x += dx * 0.04;
                al.y += dy * 0.04;
            }
            return;
        }
        const dx = target.x - al.x;
        const dy = target.y - al.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 130) {
            al.x += (dx / dist) * 2.1;
            al.y += (dy / dist) * 1.8;
        }
        al.atkTimer++;
        if (al.atkTimer >= 85) {
            al.atkTimer = 0;
            const ang = Math.atan2(dy, dx);
            projectiles.push({
                x: al.x, y: al.y - 16,
                vx: Math.cos(ang) * 9.5,
                vy: Math.sin(ang) * 9.5,
                r: 14,
                dmg: Math.round(player.atkPower * 0.65),
                poiseDmg: 12,
                fromPlayer: true,
                style: al.role === 'HONGFU' ? 'HONGFU_LOTUS' : 'LIJING_SWORD',
                color: al.role === 'HONGFU' ? '#f43f5e' : '#38bdf8',
                life: 55,
                hitSet: new Set()
            });
        }
    });
}

// --- 繪製簡潔遊戲內 HUD 狀態列與 Boss 血條 ---
function drawGameHUD() {
    // 1. 左上角虯髯客狀態面板 (精簡圓角暗金框)
    ctx.save();
    ctx.fillStyle = 'rgba(15, 10, 7, 0.82)';
    ctx.strokeStyle = 'rgba(217, 119, 6, 0.85)';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.roundRect(14, 12, 265, 68, 10); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 12px "Noto Serif TC", serif';
    ctx.textAlign = 'left';
    ctx.fillText(`⚔️ 虯髯客｜${WEAPON_TIERS[player.weaponLv - 1]}`, 24, 29);

    // HP 氣血條
    ctx.fillStyle = '#292524';
    ctx.beginPath(); ctx.roundRect(24, 36, 175, 12, 3); ctx.fill();
    const hpRatio = Math.max(0, player.hp / player.maxHp);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.roundRect(24, 36, 175 * hpRatio, 12, 3); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText(`${Math.ceil(player.hp)} / ${player.maxHp}`, 30, 45);

    // SP 真氣條
    ctx.fillStyle = '#292524';
    ctx.beginPath(); ctx.roundRect(24, 53, 175, 10, 3); ctx.fill();
    const spRatio = Math.max(0, player.sp / player.maxSp);
    ctx.fillStyle = '#0284c7';
    ctx.beginPath(); ctx.roundRect(24, 53, 175 * spRatio, 10, 3); ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 9px sans-serif';
    ctx.fillText(`SP ${Math.floor(player.sp)}`, 30, 61);

    // 右側錢幣與藥水
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(`💰 ${player.coins}`, 208, 46);
    ctx.fillStyle = '#4ade80';
    ctx.fillText(`🧪 ${player.potions}`, 208, 63);
    ctx.restore();

    // 2. 右上角簡潔章節標題
    ctx.save();
    ctx.fillStyle = 'rgba(18, 11, 7, 0.72)';
    ctx.beginPath(); ctx.roundRect(W - 194, 12, 180, 28, 8); ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 13px "Noto Serif TC", serif';
    ctx.textAlign = 'center';
    ctx.fillText(CHAPTER_TITLES[currentChapter], W - 104, 31);
    ctx.restore();

    // 3. 置頂雙層 Boss 血條
    const boss = enemies.find(e => e.isBoss);
    if (boss) {
        ctx.save();
        const bx = W / 2 - 190;
        const by = 12;
        const bw = 380;
        ctx.fillStyle = 'rgba(15, 6, 6, 0.88)';
        ctx.strokeStyle = boss.enraged ? '#ef4444' : '#f59e0b';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(bx, by, bw, 50, 10); ctx.fill(); ctx.stroke();

        ctx.fillStyle = boss.enraged ? '#fca5a5' : '#fde047';
        ctx.font = 'bold 12px "Noto Serif TC", serif';
        ctx.textAlign = 'center';
        const statusLabel = boss.stunnedTimer > 0
            ? '💫 破防虛弱中'
            : (boss.enraged ? '🔥 狂暴' : '👹');
        ctx.fillText(`${statusLabel} ${boss.name}`, W / 2, by + 17);

        ctx.fillStyle = '#292524';
        ctx.fillRect(bx + 14, by + 22, bw - 28, 11);
        ctx.fillStyle = boss.enraged ? '#dc2626' : '#ea580c';
        ctx.fillRect(bx + 14, by + 22, (bw - 28) * Math.max(0, boss.hp / boss.maxHp), 11);

        ctx.fillStyle = '#292524';
        ctx.fillRect(bx + 14, by + 36, bw - 28, 7);
        ctx.fillStyle = boss.stunnedTimer > 0 ? '#ef4444' : '#facc15';
        ctx.fillRect(bx + 14, by + 36, (bw - 28) * Math.max(0, boss.poise / boss.maxPoise), 7);
        ctx.restore();
    }
}

// --- 粒子與浮動文字工具 (支援火花、晶體碎片、花瓣、光球與疊加發光) ---
function spawnParticles(x, y, color, count = 12, shape = 'orb') {
    for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = shape === 'spark' ? (3.0 + Math.random() * 6.5) : (1.5 + Math.random() * 5.0);
        particles.push({
            x, y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - (shape === 'petal' ? 1.8 : 0),
            r: shape === 'shard' ? (2.5 + Math.random() * 3.5) : (2 + Math.random() * 2.8),
            shape,
            rot: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 0.35,
            drag: shape === 'spark' ? 0.91 : 0.95,
            gravity: shape === 'shard' ? 0.16 : (shape === 'petal' ? -0.04 : 0),
            color,
            alpha: 1.0
        });
    }
}

function drawBranchLightning(targetCtx, x1, y1, x2, y2, mainCol, glowCol, width = 5) {
    targetCtx.save();
    targetCtx.lineCap = 'round';
    targetCtx.lineJoin = 'round';
    targetCtx.shadowColor = glowCol;
    targetCtx.shadowBlur = 18;

    const steps = 8;
    const pts = [{ x: x1, y: y1 }];
    for (let i = 1; i < steps; i++) {
        const t = i / steps;
        pts.push({
            x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * 44,
            y: y1 + (y2 - y1) * t
        });
    }
    pts.push({ x: x2, y: y2 });

    // 外層電弧輝光
    targetCtx.strokeStyle = glowCol;
    targetCtx.lineWidth = width * 2.1;
    targetCtx.globalAlpha = 0.55;
    targetCtx.beginPath();
    pts.forEach((p, idx) => idx === 0 ? targetCtx.moveTo(p.x, p.y) : targetCtx.lineTo(p.x, p.y));
    targetCtx.stroke();

    // 主幹閃電亮白核心
    targetCtx.strokeStyle = '#ffffff';
    targetCtx.lineWidth = width * 0.75;
    targetCtx.globalAlpha = 0.98;
    targetCtx.stroke();

    // 隨機分支細電弧
    targetCtx.strokeStyle = mainCol;
    targetCtx.lineWidth = Math.max(1.5, width * 0.45);
    targetCtx.globalAlpha = 0.85;
    for (let i = 1; i < pts.length - 2; i += 2) {
        const p = pts[i];
        const bx = p.x + (Math.random() - 0.5) * 68;
        const by = p.y + 28 + Math.random() * 32;
        targetCtx.beginPath();
        targetCtx.moveTo(p.x, p.y);
        targetCtx.lineTo((p.x + bx) * 0.5 + (Math.random() - 0.5) * 16, (p.y + by) * 0.5);
        targetCtx.lineTo(bx, by);
        targetCtx.stroke();
    }
    targetCtx.restore();
}

function spawnFloatText(x, y, text, color = '#fde047', size = 16) {
    floatTexts.push({ x, y, text, color, size, alpha: 1.0, vy: -1.1 });
}

// --- 彈出視窗與商店/圖鑑/小抄渲染 ---
function openModal(id) {
    thunderCutsceneTimer = 0;
    if (id === 'modal-shop') renderShopModal();
    if (id === 'modal-codex') renderCodexModal();
    if (id === 'modal-qa-cheat') renderQACheatModal();
    if (id === 'modal-custom-img') initCustomImagePanel();
    document.getElementById(id).classList.remove('hidden');
}

function closeModal(id) {
    document.getElementById(id).classList.add('hidden');
}

function updateSingleCooldownSlot(btnId, cd, maxCd) {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    const curtain = btn.querySelector('.cd-curtain');
    const textEl = btn.querySelector('.cd-text');
    if (cd > 0) {
        const pct = Math.min(100, (cd / maxCd) * 100);
        if (curtain) curtain.style.height = `${pct.toFixed(1)}%`;
        if (textEl) {
            textEl.textContent = `${(cd / 60).toFixed(1)}s`;
            textEl.classList.remove('hidden');
        }
        btn.classList.add('skill-on-cd');
    } else {
        if (curtain) curtain.style.height = '0%';
        if (textEl) textEl.classList.add('hidden');
        btn.classList.remove('skill-on-cd');
    }
}

function updateSkillCooldownUI() {
    updateSingleCooldownSlot('btn-skill-k', player.cdK, SKILL_COOLDOWNS.K);
    updateSingleCooldownSlot('btn-skill-u', player.cdU, SKILL_COOLDOWNS.U);
    updateSingleCooldownSlot('btn-skill-ult', player.cdI, SKILL_COOLDOWNS.I);
    updateSingleCooldownSlot('btn-skill-dash', player.dashCooldown, SKILL_COOLDOWNS.L);
    updateSingleCooldownSlot('btn-skill-potion', player.cdH, SKILL_COOLDOWNS.H);
}

function updateUIHeader() {
    document.getElementById('header-coin-badge').textContent = `${player.coins}錢`;
    document.getElementById('footer-potion-count').textContent = `(${player.potions})`;
    const ultBtn = document.getElementById('btn-skill-ult');
    if (player.sp >= 55 && player.cdI <= 0) ultBtn.classList.add('ult-ready-glow');
    else ultBtn.classList.remove('ult-ready-glow');
}

function cycleDifficulty() {
    diffIndex = (diffIndex + 1) % DIFFICULTIES.length;
    const icons = ['🔥', '💀', '🌱'];
    document.getElementById('btn-difficulty').textContent = `${icons[diffIndex]} 難度：${DIFFICULTIES[diffIndex].name}`;
    spawnFloatText(player.x, player.y - 45, `切換難度：【${DIFFICULTIES[diffIndex].name}】`, '#fde047', 18);
}

function healFullForDemo() {
    player.hp = player.maxHp;
    player.sp = player.maxSp;
    player.potions = Math.max(player.potions, 3);
    resetPlayerCooldowns();
    playSFX('potion');
    spawnFloatText(player.x, player.y - 45, '✨ 狀態與冷卻已全滿！', '#34d399', 18);
    updateUIHeader();
}

function addDemoCoins() {
    player.coins += 500;
    playSFX('coin');
    updateUIHeader();
    renderShopModal();
}

function renderShopModal() {
    document.getElementById('shop-coin-text').textContent = `💰 ${player.coins} 五銖錢 ｜ 🧪 藥水 ${player.potions} 瓶`;
    const list = document.getElementById('shop-items-list');
    list.innerHTML = '';

    const items = [
        {
            title: `🧪 千年回春藥水（目前持有：${player.potions} 瓶）`,
            desc: '西域胡萬金特調靈藥，按 [H] 鍵飲用立即恢復 50% 最大氣血與 35 點真氣',
            cost: 100,
            maxed: false,
            action: () => {
                player.coins -= 100;
                player.potions++;
                playSFX('potion');
            }
        },
        {
            title: `⚔️ 神兵鍛造：${WEAPON_TIERS[player.weaponLv - 1]} (Lv.${player.weaponLv}/5)`,
            desc: player.weaponLv < 5 ? `下一階：【${WEAPON_TIERS[player.weaponLv]}】大幅提升普攻與全技能傷害` : '已達太阿天子聖劍最高境界！',
            cost: player.weaponLv * 130,
            maxed: player.weaponLv >= 5,
            action: () => {
                player.coins -= player.weaponLv * 130;
                player.weaponLv++;
                playSFX('coin');
            }
        },
        {
            title: `🛡️ 寶甲強化：${ARMOR_TIERS[player.armorLv - 1]} (Lv.${player.armorLv}/5)`,
            desc: player.armorLv < 5 ? `下一階：【${ARMOR_TIERS[player.armorLv]}】最大氣血 +45、減傷提升並瞬間回滿氣血！` : '已達扶餘國主金甲最高境界！',
            cost: player.armorLv * 120,
            maxed: player.armorLv >= 5,
            action: () => {
                player.coins -= player.armorLv * 120;
                player.armorLv++;
                player.maxHp += 45;
                player.hp = player.maxHp;
                playSFX('coin');
            }
        },
        {
            title: `🔥 武學精進：風塵三俠內功 (Lv.${player.skillLv}/5)`,
            desc: player.skillLv < 5 ? '提升真氣上限 +20 與赤龍斬、霸王裂地破招式威力' : '已達先天無上罡氣最高境界！',
            cost: player.skillLv * 120,
            maxed: player.skillLv >= 5,
            action: () => {
                player.coins -= player.skillLv * 120;
                player.skillLv++;
                player.maxSp += 20;
                player.sp = player.maxSp;
                playSFX('coin');
            }
        }
    ];

    items.forEach(it => {
        const row = document.createElement('div');
        row.className = 'flex items-center justify-between gap-3 bg-black/60 border border-amber-800/80 rounded-xl p-3';
        const left = document.createElement('div');
        left.innerHTML = `<div class="text-amber-300 font-bold text-sm">${it.title}</div><div class="text-stone-400 text-xs mt-0.5">${it.desc}</div>`;
        const btn = document.createElement('button');
        if (it.maxed) {
            btn.className = 'px-4 py-1.5 rounded-lg bg-stone-800 text-stone-500 text-xs font-bold cursor-not-allowed shrink-0';
            btn.textContent = '已滿級';
        } else {
            const canBuy = player.coins >= it.cost;
            btn.className = canBuy
                ? 'btn-ancient px-4 py-1.5 rounded-lg text-xs font-black shrink-0'
                : 'px-4 py-1.5 rounded-lg bg-stone-900 border border-stone-700 text-stone-500 text-xs font-bold cursor-not-allowed shrink-0';
            btn.textContent = `💰 ${it.cost} 錢購買`;
            if (canBuy) {
                btn.onclick = () => {
                    it.action();
                    updateUIHeader();
                    renderShopModal();
                };
            }
        }
        row.appendChild(left);
        row.appendChild(btn);
        list.appendChild(row);
    });
}

function renderCodexModal() {
    const grid = document.getElementById('codex-grid');
    grid.innerHTML = '';
    CODEX_DATA.forEach(item => {
        const card = document.createElement('div');
        card.className = 'bg-black/60 border border-amber-700/80 rounded-xl p-3.5';
        card.innerHTML = `
            <div class="flex items-center justify-between mb-1.5">
                <span class="text-amber-300 font-bold text-sm">${item.title}</span>
                <span class="bg-amber-950 border border-amber-500/60 text-amber-200 px-2 py-0.5 rounded text-[11px] font-bold">${item.badge}</span>
            </div>
            <p class="text-stone-300 text-xs leading-relaxed">${item.content}</p>
        `;
        grid.appendChild(card);
    });
}

function renderQACheatModal() {
    const list = document.getElementById('qa-cheat-list');
    list.innerHTML = '';
    QA_DATABASE.forEach(qa => {
        const card = document.createElement('div');
        card.className = 'bg-black/60 border border-stone-700 rounded-xl p-3 flex flex-col justify-between gap-2';
        card.innerHTML = `
            <div>
                <div class="flex items-center justify-between text-[11px] text-amber-400 font-bold mb-1">
                    <span>📍 ${qa.chap}</span>
                    <span class="bg-emerald-950 border border-emerald-500 text-emerald-300 px-2 py-0.5 rounded">正確答案：選項 [${qa.correct}]</span>
                </div>
                <div class="text-stone-100 font-bold text-xs mb-1">${qa.q}</div>
                <div class="text-stone-400 text-[11px] space-y-0.5">
                    ${qa.options.map((o, idx) => `<div class="${idx + 1 === qa.correct ? 'text-emerald-300 font-bold' : ''}">${o}</div>`).join('')}
                </div>
            </div>
            <button onclick="closeModal('modal-qa-cheat'); startDialogueSequence([{type:'QA', qaId:${qa.id}}]);" class="btn-ancient w-full py-1 rounded text-[11px] font-bold">
                ⚡ 立即在畫面彈出此題考同學
            </button>
        `;
        list.appendChild(card);
    });
}

function showVictoryModal() {
    document.getElementById('vic-qa').textContent = `${player.qaSolved.size} / 12 題`;
    document.getElementById('vic-thunder').textContent = `${player.thunderCount} 次`;
    document.getElementById('vic-kills').textContent = `${player.kills} 名`;
    let rank = '風塵奇俠';
    if (player.qaSolved.size >= 8) rank = '扶餘國主・文武狀元';
    else if (player.qaSolved.size >= 4) rank = '盛唐開國元勳';
    document.getElementById('vic-rank').textContent = rank;
    openModal('modal-victory');
}

// --- 鍵盤與滑鼠事件監聽 ---
window.addEventListener('keydown', e => {
    keys[e.code] = true;

    if (e.code === 'KeyB') {
        const shopEl = document.getElementById('modal-shop');
        if (shopEl.classList.contains('hidden')) openModal('modal-shop');
        else closeModal('modal-shop');
        return;
    }

    if (gameState === 'DIALOGUE') {
        if (e.code === 'Escape') {
            closeDialogue();
            return;
        }
        const step = activeDialogueList[activeDialogueIdx];
        if (step && step.type === 'QA') {
            const qa = QA_DATABASE.find(q => q.id === step.qaId);
            if (qa) {
                if (e.code === 'Digit1' || e.code === 'Numpad1') submitQAAnswer(qa, 1);
                if (e.code === 'Digit2' || e.code === 'Numpad2') submitQAAnswer(qa, 2);
                if (e.code === 'Digit3' || e.code === 'Numpad3') submitQAAnswer(qa, 3);
            }
        } else if (step && step.type === 'MERCHANT_SHOP') {
            if (e.code === 'Digit1' || e.code === 'Numpad1') buyPotionFromMerchant(1);
            if (e.code === 'Digit2' || e.code === 'Numpad2') { closeDialogue(); openModal('modal-shop'); }
            if (e.code === 'Digit3' || e.code === 'Numpad3') closeDialogue();
        } else if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') {
            e.preventDefault();
            advanceDialogue();
        }
        return;
    }

    if (e.code === 'KeyE' || e.code === 'Space') {
        e.preventDefault();
        triggerAction('INTERACT');
    } else if (e.code === 'KeyJ') {
        triggerAction('ATTACK');
    } else if (e.code === 'KeyK') {
        triggerAction('SKILL_K');
    } else if (e.code === 'KeyU') {
        triggerAction('SKILL_U');
    } else if (e.code === 'KeyI') {
        triggerAction('SKILL_I');
    } else if (e.code === 'KeyL') {
        triggerAction('DASH');
    } else if (e.code === 'KeyH') {
        triggerAction('POTION');
    }
});

window.addEventListener('keyup', e => {
    keys[e.code] = false;
});

// 滑鼠點擊畫布支援（直接點擊 NPC 對話、點擊寶箱開啟、點擊地面攻擊）
canvas.addEventListener('mousedown', e => {
    initAudio();
    if (gameState !== 'PLAY') return;
    const rect = canvas.getBoundingClientRect();
    const cx = (e.clientX - rect.left) * (W / rect.width);
    const cy = (e.clientY - rect.top) * (H / rect.height);

    // 檢查是否點擊 NPC
    for (let npc of npcs) {
        if (Math.hypot(cx - npc.x, cy - (npc.y - 25)) < 48) {
            if (npc.isMerchant) openMerchantDialogue(npc);
            else if (npc.dialogue) {
                const pRole = npc.role === 'STELE' ? 'DAOIST' : npc.role;
                startDialogueSequence(npc.dialogue, pRole, npc.name);
            }
            return;
        }
    }
    // 檢查是否點擊寶箱
    for (let box of chests) {
        if (!box.opened && Math.hypot(cx - box.x, cy - box.y) < 45) {
            box.opened = true;
            player.coins += box.coins;
            player.potions += box.potions;
            playSFX('coin');
            spawnFloatText(box.x, box.y - 40, `🎁 開啟【${box.name}】+${box.coins}錢 & +${box.potions}瓶藥水！`, '#fde047', 18);
            updateUIHeader();
            return;
        }
    }
    // 檢查是否點擊傳送門
    if (portal && cx >= portal.x && cx <= portal.x + portal.w && cy >= portal.y && cy <= portal.y + portal.h) {
        if (portal.target === 99) showVictoryModal();
        else jumpToChapter(portal.target);
        return;
    }

    // 否則朝點擊方向揮劍普攻
    player.facing = cx >= player.x ? 1 : -1;
    performNormalAttack();
});

// --- 精細技能複合特效渲染器 (2.5D 劍氣弧、地裂、八卦劍陣、三俠合擊、閃避殘影) ---
function renderVfxEffect(c, fx) {
    const t = fx.timer / fx.maxTimer;
    const inv = 1 - t;
    c.save();

    if (fx.type === 'SLASH_ARC') {
        c.translate(fx.x, fx.y);
        c.scale(fx.facing, fx.step === 2 ? -1 : 1);
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = Math.max(0, inv * 1.15);

        const r = fx.radius * (0.88 + t * 0.18);
        const startA = fx.step === 3 ? -1.45 : -1.15;
        const endA = fx.step === 3 ? 1.25 : 0.95;

        // 外層赤紅/橘金劍氣暈
        c.fillStyle = fx.step === 3 ? 'rgba(239, 68, 68, 0.55)' : 'rgba(249, 115, 22, 0.48)';
        c.beginPath();
        c.arc(0, 0, r * 1.08, startA, endA);
        c.arc(-r * 0.24, 0, r * 0.85, endA, startA, true);
        c.closePath();
        c.fill();

        // 主刃月牙弧
        const slashG = c.createLinearGradient(0, -r, r, r);
        slashG.addColorStop(0, fx.step === 3 ? '#fef08a' : '#fed7aa');
        slashG.addColorStop(0.55, '#fbbf24');
        slashG.addColorStop(1, '#ef4444');
        c.fillStyle = slashG;
        c.beginPath();
        c.arc(0, 0, r, startA, endA);
        c.arc(-r * 0.16, 0, r * 0.82, endA, startA, true);
        c.closePath();
        c.fill();

        // 最外緣白金鋒刃閃光
        c.strokeStyle = '#ffffff';
        c.lineWidth = fx.step === 3 ? 3.2 : 2.2;
        c.beginPath();
        c.arc(0, 0, r, startA * 0.9, endA * 0.9);
        c.stroke();

    } else if (fx.type === 'GROUND_FISSURE') {
        c.translate(fx.x, fx.y);
        c.scale(1, 0.56);
        const grow = Math.min(1, t * 4);
        c.globalAlpha = Math.max(0, inv * 1.2);

        // 中心碎裂焦土光暈
        const coreG = c.createRadialGradient(0, 0, 5, 0, 0, fx.maxR * 0.55);
        coreG.addColorStop(0, 'rgba(254, 240, 138, 0.75)');
        coreG.addColorStop(0.5, 'rgba(245, 158, 11, 0.35)');
        coreG.addColorStop(1, 'rgba(239, 68, 68, 0)');
        c.fillStyle = coreG;
        c.beginPath(); c.arc(0, 0, fx.maxR * 0.55, 0, Math.PI * 2); c.fill();

        fx.cracks.forEach(cr => {
            const len = fx.maxR * cr.len * grow;
            const mx = Math.cos(cr.ang + cr.jag) * (len * 0.52);
            const my = Math.sin(cr.ang + cr.jag) * (len * 0.52);
            const ex = Math.cos(cr.ang) * len;
            const ey = Math.sin(cr.ang) * len;

            c.strokeStyle = '#1c1917';
            c.lineWidth = 6 * inv + 1.5;
            c.lineCap = 'round';
            c.beginPath(); c.moveTo(0, 0); c.lineTo(mx, my); c.lineTo(ex, ey); c.stroke();

            c.strokeStyle = t < 0.35 ? '#fef9c3' : '#f97316';
            c.lineWidth = 2.6 * inv + 0.8;
            c.stroke();
        });

    } else if (fx.type === 'PILLAR_BLAST') {
        c.translate(fx.x, fx.y);
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = Math.max(0, inv * 1.15);
        const w = fx.w * (1 - t * 0.55);
        const h = fx.h * Math.min(1, t * 3.5);
        const pG = c.createLinearGradient(-w / 2, 0, w / 2, 0);
        pG.addColorStop(0, 'rgba(245, 158, 11, 0)');
        pG.addColorStop(0.3, fx.color);
        pG.addColorStop(0.5, fx.coreColor);
        pG.addColorStop(0.7, fx.color);
        pG.addColorStop(1, 'rgba(245, 158, 11, 0)');
        c.fillStyle = pG;
        c.fillRect(-w / 2, -h, w, h + 6);

    } else if (fx.type === 'ULT_ARRAY') {
        c.translate(fx.x, fx.y);
        c.scale(1, 0.56);
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = Math.max(0, Math.sin(t * Math.PI) * 1.15);
        const r = fx.maxR * (0.72 + Math.min(0.28, t * 1.2));

        // 紫金天罡劍陣雙層法輪
        c.save();
        c.rotate(fx.timer * 0.035);
        c.strokeStyle = '#c084fc';
        c.lineWidth = 4;
        c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke();
        c.setLineDash([22, 12]);
        c.strokeStyle = '#fde047';
        c.lineWidth = 3;
        c.beginPath(); c.arc(0, 0, r * 0.84, 0, Math.PI * 2); c.stroke();
        c.setLineDash([]);
        // 八卦八角星芒陣線
        for (let k = 0; k < 8; k++) {
            const a1 = (k / 8) * Math.PI * 2;
            const a2 = ((k + 3) / 8) * Math.PI * 2;
            c.strokeStyle = k % 2 === 0 ? 'rgba(253, 224, 71, 0.65)' : 'rgba(56, 189, 248, 0.6)';
            c.lineWidth = 2;
            c.beginPath();
            c.moveTo(Math.cos(a1) * r * 0.82, Math.sin(a1) * r * 0.82);
            c.lineTo(Math.cos(a2) * r * 0.82, Math.sin(a2) * r * 0.82);
            c.stroke();
        }
        c.restore();

    } else if (fx.type === 'THREE_HEROES_SWEEP') {
        c.translate(fx.x, fx.y);
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = Math.max(0, inv * 1.1);
        // 紅拂緋櫻流蘇弧 + 李靖青藍劍虹 + 虯髯紫金霸斬
        [
            { col: '#f43f5e', r: 125 + t * 90, rot: t * 3.2, span: 2.1, lw: 6 },
            { col: '#38bdf8', r: 145 + t * 110, rot: -t * 3.8 + 2.1, span: 1.9, lw: 5 },
            { col: '#fde047', r: 165 + t * 130, rot: t * 2.6 + 4.2, span: 2.3, lw: 8 }
        ].forEach(arc => {
            c.strokeStyle = arc.col;
            c.lineWidth = arc.lw * inv + 1;
            c.beginPath();
            c.arc(0, 0, arc.r, arc.rot, arc.rot + arc.span);
            c.stroke();
        });

    } else if (fx.type === 'ULT_STRIKE') {
        c.translate(fx.x, fx.y);
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = Math.max(0, inv * 1.2);
        // 天降巨大紫金光劍插地
        const dropY = -190 * Math.max(0, 1 - t * 4.5);
        c.save();
        c.translate(0, dropY);
        const sG = c.createLinearGradient(0, -110, 0, 0);
        sG.addColorStop(0, 'rgba(56, 189, 248, 0)');
        sG.addColorStop(0.5, '#e879f9');
        sG.addColorStop(1, '#ffffff');
        c.fillStyle = sG;
        c.beginPath(); c.moveTo(-10, -110); c.lineTo(10, -110); c.lineTo(0, 8); c.closePath(); c.fill();
        c.fillStyle = '#fde047';
        c.fillRect(-16, -78, 32, 4);
        c.restore();
        // 交錯必殺斬線
        c.strokeStyle = '#ffffff';
        c.lineWidth = 3.5 * inv;
        c.beginPath();
        c.moveTo(-48, -62); c.lineTo(48, 12);
        c.moveTo(48, -62); c.lineTo(-48, 12);
        c.stroke();

    } else if (fx.type === 'DASH_AFTERIMAGE') {
        c.translate(fx.x, fx.y);
        c.scale(fx.facing, 1);
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = Math.max(0, inv * 0.48);
        // 簡潔俠客殘影輪廓 + 疾風速度線
        c.fillStyle = '#38bdf8';
        c.beginPath(); c.arc(0, -50, 11, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.roundRect(-12, -38, 24, 36, 6); c.fill();
        c.strokeStyle = '#bae6fd';
        c.lineWidth = 2;
        for (let l = -38; l <= -10; l += 14) {
            c.beginPath(); c.moveTo(-14, l); c.lineTo(-34 - t * 18, l); c.stroke();
        }

    } else if (fx.type === 'HEAL_AURA') {
        c.translate(fx.x, fx.y);
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = Math.max(0, inv * 1.1);
        // 螺旋雙翡翠靈氣上升
        for (let s = 0; s < 2; s++) {
            c.strokeStyle = s === 0 ? '#34d399' : '#fef08a';
            c.lineWidth = 2.6;
            c.beginPath();
            for (let k = 0; k <= 16; k++) {
                const f = k / 16;
                const ang = f * Math.PI * 2.5 + fx.timer * 0.2 + s * Math.PI;
                const hx = Math.cos(ang) * 24 * (1 - f * 0.35);
                const hy = -f * 78 - t * 18;
                if (k === 0) c.moveTo(hx, hy); else c.lineTo(hx, hy);
            }
            c.stroke();
        }

    } else if (fx.type === 'WHIRLWIND_CYCLONE') {
        c.translate(fx.x, fx.y);
        c.scale(1, 0.62);
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = Math.max(0, inv * 1.1);
        for (let k = 0; k < 4; k++) {
            const rot = fx.timer * 0.45 + k * (Math.PI / 2);
            c.strokeStyle = k % 2 === 0 ? '#ef4444' : '#fde047';
            c.lineWidth = 5 * inv + 1;
            c.beginPath();
            c.arc(0, 0, fx.maxR * (0.45 + t * 0.55), rot, rot + 1.45);
            c.stroke();
        }

    } else if (fx.type === 'CHARGE_TRAIL') {
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = Math.max(0, inv);
        c.strokeStyle = fx.color;
        c.lineWidth = 24 * inv;
        c.lineCap = 'round';
        c.beginPath(); c.moveTo(fx.x1, fx.y1); c.lineTo(fx.x2, fx.y2); c.stroke();
        c.strokeStyle = '#fef08a';
        c.lineWidth = 6 * inv;
        c.stroke();

    } else if (fx.type === 'BRANCH_LIGHTNING') {
        c.globalAlpha = Math.max(0, inv * 1.1);
        drawBranchLightning(c, fx.x + (Math.random() - 0.5) * 26, 0, fx.x, fx.y, fx.color, fx.glowColor, 5 * inv + 1.5);

    } else if (fx.type === 'HIT_SPARK') {
        c.translate(fx.x, fx.y);
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = Math.max(0, inv * 1.2);
        const s = fx.size * (0.7 + t * 0.6);
        c.fillStyle = fx.color;
        c.beginPath();
        c.moveTo(0, -s); c.lineTo(s * 0.16, -s * 0.16);
        c.lineTo(s, 0); c.lineTo(s * 0.16, s * 0.16);
        c.lineTo(0, s); c.lineTo(-s * 0.16, s * 0.16);
        c.lineTo(-s, 0); c.lineTo(-s * 0.16, -s * 0.16);
        c.closePath();
        c.fill();
        c.fillStyle = '#ffffff';
        c.beginPath(); c.arc(0, 0, s * 0.18, 0, Math.PI * 2); c.fill();
    }

    c.restore();
}

// --- 主遊戲更新與渲染迴圈 (60 FPS) ---
function gameLoop() {
    globalTick++;

    if (gameState === 'DIALOGUE' && globalTick % 2 === 0) {
        renderDualPortraits();
    }

    if (gameState === 'PLAY') {
        // 0. 遞減天雷受擊閃白視覺計時（不鎖定操作、也不會再回到答題介面）
        if (thunderCutsceneTimer > 0) thunderCutsceneTimer--;

        // 1. 更新主角移動、閃避與技能冷卻
        if (player.invulnTimer > 0) player.invulnTimer--;
        if (player.atkTimer > 0) player.atkTimer--;
        if (player.dashCooldown > 0) player.dashCooldown--;
        if (player.cdK > 0) player.cdK--;
        if (player.cdU > 0) player.cdU--;
        if (player.cdI > 0) player.cdI--;
        if (player.cdH > 0) player.cdH--;
        if (player.cdNotifyTimer > 0) player.cdNotifyTimer--;
        if (globalTick % 3 === 0) {
            updateSkillCooldownUI();
            updateUIHeader();
        }
        if (player.comboResetTimer > 0) {
            player.comboResetTimer--;
            if (player.comboResetTimer === 0) player.comboStep = 0;
        }
        // 自然回復微量真氣
        if (player.sp < player.maxSp) player.sp = Math.min(player.maxSp, player.sp + 0.08);

        if (player.dashTimer > 0) {
            player.dashTimer--;
            player.x += player.dashVx;
            player.y += player.dashVy;
            if (globalTick % 2 === 0) {
                vfxEffects.push({
                    type: 'DASH_AFTERIMAGE',
                    layer: 'ground',
                    x: player.x,
                    y: player.y,
                    facing: player.facing,
                    vx: player.dashVx,
                    vy: player.dashVy,
                    timer: 0,
                    maxTimer: 12
                });
            }
        } else {
            let mx = 0, my = 0;
            if (keys['KeyA'] || keys['ArrowLeft']) { mx -= 1; player.facing = -1; }
            if (keys['KeyD'] || keys['ArrowRight']) { mx += 1; player.facing = 1; }
            if (keys['KeyW'] || keys['ArrowUp']) my -= 1;
            if (keys['KeyS'] || keys['ArrowDown']) my += 1;

            if (mx !== 0 || my !== 0) {
                const len = Math.hypot(mx, my);
                player.x += (mx / len) * player.speed;
                player.y += (my / len) * (player.speed * 0.82);
                player.walkCycle += 0.24;
                player.isMoving = true;
            } else {
                player.isMoving = false;
            }
        }

        // 限制角色活動邊界
        player.x = Math.max(45, Math.min(W - 45, player.x));
        player.y = Math.max(235, Math.min(H - 28, player.y));

        // 檢查是否踏入右側傳送門
        if (portal && player.x > portal.x && player.x < portal.x + portal.w && player.y > portal.y && player.y < portal.y + portal.h) {
            const activeBoss = enemies.find(e => e.isBoss);
            if (activeBoss) {
                spawnFloatText(player.x - 40, player.y - 45, `🔒 需先擊敗守關首領【${activeBoss.name}】！`, '#f87171', 16);
                player.x = portal.x - 15;
            } else if (portal.target === 99) {
                player.x = portal.x - 25;
                showVictoryModal();
            } else {
                jumpToChapter(portal.target);
            }
        }

        // 2. 更新助戰夥伴與敵人/Boss
        updateAllies();
        updateEnemiesAndBoss();

        // 3. 更新投射物與尾跡火花
        for (let i = projectiles.length - 1; i >= 0; i--) {
            const p = projectiles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.life--;
            if (p.life <= 0 || p.x < 0 || p.x > W || p.y < 150 || p.y > H) {
                projectiles.splice(i, 1);
                continue;
            }
            if (globalTick % 2 === 0 && (p.style === 'DRAGON_WAVE' || p.style === 'BOSS_WAVE' || p.style === 'HONGFU_LOTUS')) {
                particles.push({
                    x: p.x - p.vx * 0.6 + (Math.random() - 0.5) * 14,
                    y: p.y - p.vy * 0.6 + (Math.random() - 0.5) * 18,
                    vx: -p.vx * 0.16 + (Math.random() - 0.5) * 1.2,
                    vy: (Math.random() - 0.5) * 1.4,
                    r: p.style === 'DRAGON_WAVE' ? 3 : 2.2,
                    shape: p.style === 'HONGFU_LOTUS' ? 'petal' : 'spark',
                    rot: Math.random() * Math.PI * 2,
                    vRot: 0.2,
                    drag: 0.92,
                    gravity: 0,
                    color: p.style === 'DRAGON_WAVE' ? '#fde047' : p.color,
                    alpha: 0.9
                });
            }
            if (p.fromPlayer) {
                enemies.forEach(en => {
                    if (!p.hitSet.has(en) && Math.hypot(en.x - p.x, (en.y - 20) - p.y) < p.r + en.r) {
                        p.hitSet.add(en);
                        damageEnemy(en, p.dmg, p.poiseDmg || 20, Math.sign(p.vx) * 8);
                    }
                });
            } else {
                if (Math.hypot(player.x - p.x, (player.y - 20) - p.y) < p.r + player.r - 4) {
                    damagePlayer(p.dmg);
                    projectiles.splice(i, 1);
                }
            }
        }
    }

    // ==================== 畫面渲染開始 ====================
    ctx.clearRect(0, 0, W, H);
    ctx.save();

    // 螢幕震動偏移
    if (screenShake > 0) {
        const sx = (Math.random() - 0.5) * screenShake * 1.4;
        const sy = (Math.random() - 0.5) * screenShake * 1.4;
        ctx.translate(sx, sy);
        screenShake = Math.max(0, screenShake * 0.85 - 0.3);
    }

    // 1. 繪製章節背景地圖
    drawBackgroundScene(currentChapter);

    // 2. 繪製 Boss 紅區預警 (在地面層之上、人物之下)
    enemies.forEach(en => {
        if (en.isBoss && en.telegraph) {
            const tel = en.telegraph;
            const prog = tel.timer / tel.maxTimer;
            const pulse = 0.85 + Math.sin(globalTick * 0.35) * 0.15;
            ctx.save();
            if (tel.type === 'CHARGE') {
                ctx.translate(tel.x, tel.y);
                ctx.rotate(tel.angle);
                ctx.fillStyle = 'rgba(239, 68, 68, 0.2)';
                ctx.fillRect(0, -tel.w / 2, tel.len, tel.w);
                const chG = ctx.createLinearGradient(0, 0, tel.len * prog, 0);
                chG.addColorStop(0, 'rgba(239, 68, 68, 0.15)');
                chG.addColorStop(1, 'rgba(248, 113, 113, 0.65)');
                ctx.fillStyle = chG;
                ctx.fillRect(0, -tel.w / 2, tel.len * prog, tel.w);
                // 方向指示箭頭
                ctx.strokeStyle = 'rgba(254, 202, 202, 0.75)';
                ctx.lineWidth = 2;
                for (let ax = 36; ax < tel.len - 20; ax += 54) {
                    ctx.beginPath();
                    ctx.moveTo(ax - 10, -12); ctx.lineTo(ax + 4, 0); ctx.lineTo(ax - 10, 12);
                    ctx.stroke();
                }
                ctx.strokeStyle = `rgba(239, 68, 68, ${pulse})`;
                ctx.lineWidth = 2.2;
                ctx.strokeRect(0, -tel.w / 2, tel.len, tel.w);
            } else if (tel.type === 'THUNDER_CIRCLES') {
                tel.circles.forEach(c => {
                    ctx.fillStyle = 'rgba(239, 68, 68, 0.2)';
                    ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
                    const tcG = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, Math.max(5, c.r * prog));
                    tcG.addColorStop(0, 'rgba(250, 204, 21, 0.15)');
                    tcG.addColorStop(1, 'rgba(250, 204, 21, 0.62)');
                    ctx.fillStyle = tcG;
                    ctx.beginPath(); ctx.arc(c.x, c.y, c.r * prog, 0, Math.PI * 2); ctx.fill();
                    ctx.strokeStyle = `rgba(248, 113, 113, ${pulse})`;
                    ctx.lineWidth = 2.2;
                    ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.stroke();
                });
            } else if (tel.type === 'WHIRLWIND') {
                ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
                ctx.beginPath(); ctx.arc(tel.x, tel.y, tel.r, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = 'rgba(239, 68, 68, 0.44)';
                ctx.beginPath(); ctx.arc(tel.x, tel.y, tel.r * prog, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = `rgba(248, 113, 113, ${pulse})`;
                ctx.lineWidth = 2.5;
                ctx.beginPath(); ctx.arc(tel.x, tel.y, tel.r, 0, Math.PI * 2); ctx.stroke();
            } else if (tel.type === 'FAN_WAVE') {
                ctx.fillStyle = 'rgba(192, 132, 252, 0.22)';
                ctx.beginPath();
                ctx.moveTo(tel.x, tel.y);
                ctx.arc(tel.x, tel.y, 175, tel.angle - 0.5, tel.angle + 0.5);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = 'rgba(216, 180, 254, 0.45)';
                ctx.beginPath();
                ctx.moveTo(tel.x, tel.y);
                ctx.arc(tel.x, tel.y, 175 * prog, tel.angle - 0.5, tel.angle + 0.5);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = '#c084fc';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(tel.x, tel.y);
                ctx.arc(tel.x, tel.y, 175, tel.angle - 0.5, tel.angle + 0.5);
                ctx.closePath();
                ctx.stroke();
            }
            ctx.restore();
        }
    });

    // 2.5 更新並繪製地面層技能特效 (地裂、八卦劍陣、閃避殘影)
    for (let i = vfxEffects.length - 1; i >= 0; i--) {
        const fx = vfxEffects[i];
        fx.timer++;
        if (fx.timer > fx.maxTimer) {
            vfxEffects.splice(i, 1);
            continue;
        }
        if (fx.layer === 'ground') renderVfxEffect(ctx, fx);
    }

    // 3. 繪製 3D 立體唐風寶箱
    chests.forEach(box => {
        ctx.save();
        ctx.translate(box.x, box.y);
        // 地面接觸陰影
        ctx.fillStyle = 'rgba(0,0,0,0.48)';
        ctx.beginPath(); ctx.ellipse(2, 12, 23, 8, 0, 0, Math.PI * 2); ctx.fill();

        if (!box.opened) {
            const cGlow = ctx.createRadialGradient(0, -4, 4, 0, -4, 34);
            cGlow.addColorStop(0, 'rgba(253, 224, 71, 0.32)');
            cGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
            ctx.fillStyle = cGlow;
            ctx.beginPath(); ctx.arc(0, -4, 34, 0, Math.PI * 2); ctx.fill();
        }

        // 箱體正面與側面立體斜角
        const woodG = ctx.createLinearGradient(-19, -12, 19, 10);
        woodG.addColorStop(0, box.opened ? '#78716c' : '#d97706');
        woodG.addColorStop(0.55, box.opened ? '#57534e' : '#92400e');
        woodG.addColorStop(1, box.opened ? '#292524' : '#451a03');
        ctx.fillStyle = woodG;
        ctx.beginPath(); ctx.roundRect(-19, -8, 38, 19, 3); ctx.fill();
        ctx.strokeStyle = box.opened ? '#a8a29e' : '#fbbf24';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // 拱形箱蓋
        const lidG = ctx.createLinearGradient(0, -21, 0, -7);
        lidG.addColorStop(0, box.opened ? '#a8a29e' : '#fef08a');
        lidG.addColorStop(0.35, box.opened ? '#57534e' : '#b45309');
        lidG.addColorStop(1, box.opened ? '#292524' : '#78350f');
        ctx.fillStyle = lidG;
        ctx.beginPath();
        ctx.moveTo(-20, -7);
        ctx.quadraticCurveTo(0, box.opened ? -14 : -24, 20, -7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 金屬包邊與中央鎖扣
        ctx.fillStyle = box.opened ? '#a8a29e' : '#fde047';
        ctx.fillRect(-13, -12, 3.5, 23);
        ctx.fillRect(9.5, -12, 3.5, 23);
        ctx.beginPath(); ctx.roundRect(-4, -9, 8, 8, 2); ctx.fill();

        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 11px "Noto Serif TC", serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 3;
        ctx.strokeText(box.opened ? '已開啟' : box.name, 0, -24);
        ctx.fillText(box.opened ? '已開啟' : box.name, 0, -24);
        ctx.restore();
    });

    // 4. 依 Y 座標排序繪製所有角色 (NPC、夥伴、敵人、主角)，呈現立體前後遮擋感
    const renderList = [];
    npcs.forEach(n => renderList.push({ kind: 'NPC', y: n.y, obj: n }));
    allies.forEach(a => renderList.push({ kind: 'ALLY', y: a.y, obj: a }));
    enemies.forEach(e => renderList.push({ kind: 'ENEMY', y: e.y, obj: e }));
    renderList.push({ kind: 'PLAYER', y: player.y, obj: player });

    renderList.sort((a, b) => a.y - b.y);

    renderList.forEach(item => {
        if (item.kind === 'NPC') {
            const n = item.obj;
            drawAncientCharacter(ctx, n.x, n.y, n.role, 1, 0, false, 0, 1.05, false);
            // 精簡頭頂名稱，靠近時再浮現 [E] 互動提示
            const near = Math.hypot(player.x - n.x, player.y - n.y) < 88;
            ctx.save();
            ctx.textAlign = 'center';
            ctx.font = 'bold 12px "Noto Serif TC", serif';
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
            ctx.lineWidth = 3;
            ctx.strokeText(n.name, n.x, n.y - 72);
            ctx.fillStyle = n.isMerchant ? '#34d399' : '#fde047';
            ctx.fillText(n.name, n.x, n.y - 72);
            if (near) {
                ctx.fillStyle = 'rgba(18, 11, 7, 0.9)';
                ctx.strokeStyle = '#fbbf24';
                ctx.lineWidth = 1.2;
                ctx.beginPath(); ctx.roundRect(n.x - 28, n.y - 98, 56, 18, 9); ctx.fill(); ctx.stroke();
                ctx.fillStyle = '#fef08a';
                ctx.font = 'bold 10px sans-serif';
                ctx.fillText('[E] 互動', n.x, n.y - 85);
            }
            ctx.restore();

        } else if (item.kind === 'ALLY') {
            const al = item.obj;
            const foe = enemies.find(e => e.type !== 'DUMMY');
            const alFacing = foe ? (foe.x >= al.x ? 1 : -1) : player.facing;
            drawAncientCharacter(ctx, al.x, al.y, al.role, alFacing, globalTick * 0.15, false, 0, 1.0, false);
            ctx.save();
            ctx.textAlign = 'center';
            ctx.fillStyle = '#38bdf8';
            ctx.font = 'bold 11px sans-serif';
            ctx.fillText(al.name, al.x, al.y - 72);
            ctx.restore();

        } else if (item.kind === 'ENEMY') {
            const en = item.obj;
            const sc = en.isBoss ? 1.38 : 1.0;

            // Boss 二階段狂暴紅金氣場
            if (en.isBoss && en.enraged) {
                ctx.save();
                ctx.strokeStyle = 'rgba(239, 68, 68, 0.7)';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(en.x, en.y - 28, 42 + Math.sin(globalTick * 0.2) * 5, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }

            drawAncientCharacter(ctx, en.x, en.y, en.type, en.facing, en.walkCycle, false, 0, sc, false, en.hitFlash > 0);

            // 頭頂小血條與名稱
            ctx.save();
            ctx.textAlign = 'center';
            const topY = en.isBoss ? en.y - 102 : en.y - 74;
            ctx.fillStyle = en.isBoss ? '#fde047' : '#fca5a5';
            ctx.font = 'bold 11px sans-serif';
            ctx.fillText(en.name, en.x, topY - 6);

            if (en.type !== 'DUMMY') {
                ctx.fillStyle = '#1c1917';
                ctx.fillRect(en.x - 28, topY, 56, 6);
                ctx.fillStyle = en.isBoss ? '#f97316' : '#ef4444';
                ctx.fillRect(en.x - 28, topY, 56 * Math.max(0, en.hp / en.maxHp), 6);
            }
            if (en.stunnedTimer > 0) {
                ctx.fillStyle = '#fde047';
                ctx.font = 'bold 12px sans-serif';
                ctx.fillText('💫 破防虛弱 (1.8x傷害)', en.x, topY - 20);
            } else if (en.telegraph) {
                ctx.fillStyle = '#f87171';
                ctx.font = 'bold 12px sans-serif';
                ctx.fillText(en.telegraph.label, en.x, topY - 20);
            }
            ctx.restore();

        } else if (item.kind === 'PLAYER') {
            const isAtk = player.atkTimer > 0;
            const atkProg = isAtk ? (16 - player.atkTimer) / 16 : 0;
            const isThunderFlash = thunderCutsceneTimer > 0 && (thunderCutsceneTimer % 4 < 2);
            drawAncientCharacter(ctx, player.x, player.y, 'PLAYER', player.facing, player.walkCycle, isAtk, atkProg, 1.08, false, isThunderFlash);
        }
    });

    // 5. 繪製精細多層次劍氣與投射物
    projectiles.forEach(p => {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(p.vy, p.vx));

        if (p.style === 'DRAGON_WAVE' || p.style === 'BOSS_WAVE') {
            const isDragon = p.style === 'DRAGON_WAVE';
            const r = p.r;
            ctx.globalCompositeOperation = 'lighter';
            // 外層熾焰光暈
            ctx.fillStyle = isDragon ? 'rgba(239, 68, 68, 0.45)' : 'rgba(168, 85, 247, 0.45)';
            ctx.beginPath();
            ctx.arc(0, 0, r * 1.18, -1.15, 1.15);
            ctx.quadraticCurveTo(r * 0.2, 0, Math.cos(-1.15) * r * 1.18, Math.sin(-1.15) * r * 1.18);
            ctx.fill();

            // 主月牙劍氣漸層
            const wG = ctx.createLinearGradient(-r * 0.3, 0, r, 0);
            wG.addColorStop(0, isDragon ? '#ea580c' : '#9333ea');
            wG.addColorStop(0.65, isDragon ? '#fbbf24' : '#e879f9');
            wG.addColorStop(1, '#ffffff');
            ctx.fillStyle = wG;
            ctx.beginPath();
            ctx.arc(0, 0, r, -1.05, 1.05);
            ctx.quadraticCurveTo(r * 0.45, 0, Math.cos(-1.05) * r, Math.sin(-1.05) * r);
            ctx.closePath();
            ctx.fill();

            // 內核鋒利白金刃緣
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.arc(1.5, 0, r * 0.96, -0.82, 0.82);
            ctx.stroke();

        } else if (p.style === 'LIJING_SWORD') {
            // 李靖青藍七星御劍
            ctx.globalCompositeOperation = 'lighter';
            const tailG = ctx.createLinearGradient(-32, 0, 14, 0);
            tailG.addColorStop(0, 'rgba(56, 189, 248, 0)');
            tailG.addColorStop(1, 'rgba(56, 189, 248, 0.75)');
            ctx.fillStyle = tailG;
            ctx.fillRect(-32, -3, 34, 6);

            ctx.fillStyle = '#e0f2fe';
            ctx.beginPath(); ctx.moveTo(-6, -3.5); ctx.lineTo(18, 0); ctx.lineTo(-6, 3.5); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#fde047';
            ctx.fillRect(-9, -6, 3, 12);

        } else if (p.style === 'HONGFU_LOTUS') {
            // 紅拂女緋紅雙色流蘇花影
            ctx.globalCompositeOperation = 'lighter';
            ctx.rotate(globalTick * 0.25);
            for (let k = 0; k < 4; k++) {
                ctx.rotate(Math.PI / 2);
                ctx.fillStyle = k % 2 === 0 ? 'rgba(244, 63, 94, 0.85)' : 'rgba(253, 224, 71, 0.8)';
                ctx.beginPath(); ctx.ellipse(7, 0, 7, 3, 0, 0, Math.PI * 2); ctx.fill();
            }
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill();

        } else if (p.style === 'ARROW_BOLT') {
            // 隋軍神臂弩箭矢
            ctx.strokeStyle = 'rgba(248, 113, 113, 0.45)';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(-6, 0); ctx.stroke();
            ctx.fillStyle = '#78350f';
            ctx.fillRect(-10, -1.5, 18, 3);
            ctx.fillStyle = '#e2e8f0';
            ctx.beginPath(); ctx.moveTo(8, -3.8); ctx.lineTo(17, 0); ctx.lineTo(8, 3.8); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#ef4444';
            ctx.beginPath(); ctx.moveTo(-10, -1.5); ctx.lineTo(-15, -4.5); ctx.lineTo(-7, -1.5); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.moveTo(-10, 1.5); ctx.lineTo(-15, 4.5); ctx.lineTo(-7, 1.5); ctx.closePath(); ctx.fill();
        } else {
            ctx.fillStyle = p.color;
            ctx.beginPath(); ctx.arc(0, 0, p.r, -0.9, 0.9); ctx.lineTo(-8, 0); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
    });

    // 6. 繪製透視雙層擴散震波圈與各類粒子
    for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.r += (sw.maxR - sw.r) * 0.22;
        sw.alpha -= 0.045;
        if (sw.alpha <= 0) {
            shockwaves.splice(i, 1);
            continue;
        }
        ctx.save();
        ctx.translate(sw.x, sw.y);
        if (sw.tilt) ctx.scale(1, sw.tilt);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.max(0, sw.alpha);
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = (sw.lineWidth || 4) * 1.4;
        ctx.beginPath(); ctx.arc(0, 0, sw.r, 0, Math.PI * 2); ctx.stroke();
        if (sw.innerColor) {
            ctx.strokeStyle = sw.innerColor;
            ctx.lineWidth = Math.max(1.5, (sw.lineWidth || 4) * 0.45);
            ctx.beginPath(); ctx.arc(0, 0, sw.r * 0.94, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
    }

    for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        if (pt.drag) { pt.vx *= pt.drag; pt.vy *= pt.drag; }
        if (pt.gravity) pt.vy += pt.gravity;
        if (pt.vRot) pt.rot += pt.vRot;
        pt.alpha -= 0.038;
        if (pt.alpha <= 0) {
            particles.splice(i, 1);
            continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.alpha);
        if (pt.shape === 'spark') {
            ctx.globalCompositeOperation = 'lighter';
            const ang = Math.atan2(pt.vy, pt.vx);
            const len = Math.max(6, Math.hypot(pt.vx, pt.vy) * 2.4);
            ctx.translate(pt.x, pt.y);
            ctx.rotate(ang);
            ctx.strokeStyle = pt.color;
            ctx.lineWidth = pt.r * 0.85;
            ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(-len, 0); ctx.lineTo(0, 0); ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(0, 0, pt.r * 0.45, 0, Math.PI * 2); ctx.fill();
        } else if (pt.shape === 'shard') {
            ctx.translate(pt.x, pt.y);
            ctx.rotate(pt.rot || 0);
            ctx.fillStyle = pt.color;
            ctx.beginPath();
            ctx.moveTo(0, -pt.r * 1.4); ctx.lineTo(pt.r * 0.9, 0); ctx.lineTo(0, pt.r * 1.4); ctx.lineTo(-pt.r * 0.9, 0);
            ctx.closePath(); ctx.fill();
        } else if (pt.shape === 'petal') {
            ctx.globalCompositeOperation = 'lighter';
            ctx.translate(pt.x, pt.y);
            ctx.rotate(pt.rot || 0);
            ctx.fillStyle = pt.color;
            ctx.beginPath(); ctx.ellipse(0, 0, pt.r * 1.5, pt.r * 0.75, 0, 0, Math.PI * 2); ctx.fill();
        } else {
            ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = pt.color;
            ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
    }

    // 6.5 繪製空中層技能特效 (刀光弧線、震氣光柱、三俠合擊劍雨、雷電、受擊星芒)
    for (let i = 0; i < vfxEffects.length; i++) {
        if (vfxEffects[i].layer === 'air') renderVfxEffect(ctx, vfxEffects[i]);
    }

    // 7. 繪製答錯題多分支天雷閃電特效
    if (lightningBolt) {
        lightningBolt.timer--;
        drawBranchLightning(ctx, lightningBolt.x + (Math.random() - 0.5) * 30, 0, lightningBolt.x, lightningBolt.y - 10, '#38bdf8', '#0284c7', 6);
        if (lightningBolt.timer === 23) {
            shockwaves.push({ x: lightningBolt.x, y: lightningBolt.y, r: 8, maxR: 85, tilt: 0.56, color: '#38bdf8', innerColor: '#ffffff', lineWidth: 5, alpha: 1 });
        }
        if (lightningBolt.timer <= 0) lightningBolt = null;
    }

    // 8. 繪製浮動戰鬥與提示文字
    for (let i = floatTexts.length - 1; i >= 0; i--) {
        const ft = floatTexts[i];
        ft.y += ft.vy;
        ft.alpha -= 0.018;
        if (ft.alpha <= 0) {
            floatTexts.splice(i, 1);
            continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, ft.alpha);
        ctx.font = `bold ${ft.size}px "Noto Serif TC", sans-serif`;
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 3.5;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
    }

    // 9. 繪製 HUD 與置頂雙層 Boss 血條
    drawGameHUD();

    // 10. 全畫面受擊紅光或大招金光閃爍
    if (flashAlpha > 0 && flashColor) {
        ctx.save();
        ctx.fillStyle = flashColor;
        ctx.globalAlpha = flashAlpha;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
        flashAlpha = Math.max(0, flashAlpha - 0.04);
    }

    ctx.restore();
    requestAnimationFrame(gameLoop);
}

// 啟動初始化
initCustomImagePanel();
loadChapter(0);
requestAnimationFrame(gameLoop);
