const catTranslations = [
    "我饿了，快开罐头！",
    "你工资多少？够我吃罐头吗？",
    "你今天表现得不错，奖励你摸我一下",
    "啦啦啦，我是快乐的小猫咪~",
    "你敢碰我的肚子试试？",
    "罐头在哪里？我要吃那个贵的！",
    "我要...抓...沙发！",
    "阳光晒得好舒服，呼噜呼噜...",
    "为什么不给我倒猫粮？！",
    "我要半夜三点跑酷，你忍着点！",
    "今天要睡个懒觉，谁也别打扰我！",
    "你的袜子真丑",
    "我要去探索沙发底下的秘密世界！",
    "我讨厌水！别想给我洗澡！",
    "那个红点到底是谁？！我要抓住它！"
];

const recordBtn = document.getElementById('recordBtn');
const recordingStatus = document.getElementById('recordingStatus');
const countdown = document.getElementById('countdown');
const translating = document.getElementById('translating');
const result = document.getElementById('result');
const resultText = document.getElementById('resultText');
const resetBtn = document.getElementById('resetBtn');

let countdownInterval;

recordBtn.addEventListener('click', startRecording);
resetBtn.addEventListener('click', resetApp);

function startRecording() {
    recordBtn.disabled = true;
    recordingStatus.classList.remove('hidden');
    
    let count = 3;
    countdown.textContent = count;
    
    countdownInterval = setInterval(() => {
        count--;
        countdown.textContent = count;
        
        if (count <= 0) {
            clearInterval(countdownInterval);
            recordingStatus.classList.add('hidden');
            showTranslating();
        }
    }, 1000);
}

function showTranslating() {
    translating.classList.remove('hidden');
    
    setTimeout(() => {
        translating.classList.add('hidden');
        showResult();
    }, 2000);
}

function showResult() {
    const randomTranslation = catTranslations[Math.floor(Math.random() * catTranslations.length)];
    
    resultText.textContent = randomTranslation;
    result.classList.remove('hidden');
}

function resetApp() {
    recordBtn.disabled = false;
    result.classList.add('hidden');
    countdown.textContent = '3';
}
