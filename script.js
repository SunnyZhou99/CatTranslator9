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

// 全局变量
let mediaRecorder = null;
let audioChunks = [];
let audioBlob = null;
let audioUrl = null;
let audioContext = null;
let analyser = null;
let microphone = null;
let isRecording = false;
let countdownInterval = null;
let animationId = null;
let maxVolume = 0; // 记录录音过程中的最大音量
let frequencyData = []; // 记录频率数据
const VOLUME_THRESHOLD = 30; // 音量阈值，高于这个值才算有声音

// 猫叫声特征参数（频率范围）
const CAT_FREQ_MIN = 400;  // 猫叫声最低频率 Hz
const CAT_FREQ_MAX = 2000; // 猫叫声最高频率 Hz
const CAT_FREQ_RATIO = 0.4; // 猫叫声频率占比阈值

// DOM 元素
const recordBtn = document.getElementById('recordBtn');
const btnText = document.getElementById('btnText');
const recordingStatus = document.getElementById('recordingStatus');
const countdown = document.getElementById('countdown');
const translating = document.getElementById('translating');
const result = document.getElementById('result');
const resultText = document.getElementById('resultText');
const resetBtn = document.getElementById('resetBtn');
const replayBtn = document.getElementById('replayBtn');
const audioStatus = document.getElementById('audioStatus');
const waveformCanvas = document.getElementById('waveformCanvas');
const canvasCtx = waveformCanvas.getContext('2d');

// 初始化 Canvas
function initCanvas() {
    waveformCanvas.width = 300;
    waveformCanvas.height = 60;
}

// 事件监听
recordBtn.addEventListener('click', startRecording);
resetBtn.addEventListener('click', resetApp);
replayBtn.addEventListener('click', replayAudio);

// 开始录音
async function startRecording() {
    if (isRecording) {
        return;
    }

    try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
            audio: {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true
            }
        });

        // 设置音频分析
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        analyser = audioContext.createAnalyser();
        microphone = audioContext.createMediaStreamSource(stream);
        microphone.connect(analyser);
        analyser.fftSize = 256;

        // 开始录音
        mediaRecorder = new MediaRecorder(stream);
        audioChunks = [];

        mediaRecorder.ondataavailable = (event) => {
            audioChunks.push(event.data);
        };

        mediaRecorder.onstop = () => {
            audioBlob = new Blob(audioChunks, { type: 'audio/wav' });
            audioUrl = URL.createObjectURL(audioBlob);
            
            // 停止所有音频轨道
            stream.getTracks().forEach(track => track.stop());
        };

        mediaRecorder.start();
        isRecording = true;

    // 更新界面
    recordBtn.disabled = true;
    btnText.textContent = '录音中...';
    recordingStatus.classList.remove('hidden');
    audioStatus.classList.add('hidden');
    maxVolume = 0; // 重置最大音量
    frequencyData = []; // 重置频率数据

    // 绘制波形并检测音量
    drawWaveform();

    // 倒计时
    let count = 5;
    countdown.textContent = count;
    
    countdownInterval = setInterval(() => {
        count--;
        countdown.textContent = count;
        
        if (count <= 0) {
            clearInterval(countdownInterval);
            stopRecording();
        }
    }, 1000);

    } catch (error) {
        console.error('无法访问麦克风:', error);
        audioStatus.classList.remove('hidden');
        audioStatus.querySelector('.audio-message').textContent = '无法访问麦克风，请检查权限设置';
    }
}

// 停止录音
function stopRecording() {
    if (mediaRecorder && isRecording) {
        mediaRecorder.stop();
        isRecording = false;
        
        if (animationId) {
            cancelAnimationFrame(animationId);
        }

        if (audioContext) {
            audioContext.close();
        }

        // 检测是否听到声音
        recordingStatus.classList.add('hidden');
        
        if (maxVolume < VOLUME_THRESHOLD) {
            // 没有听到声音，显示提示
            showNoSoundAlert();
        } else {
            // 有声音，继续翻译
            showTranslating();
        }
    }
}

// 绘制波形并检测音量
function drawWaveform() {
    if (!isRecording) return;

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    const nyquist = audioContext.sampleRate / 2; // 奈奎斯特频率

    function draw() {
        animationId = requestAnimationFrame(draw);
        analyser.getByteFrequencyData(dataArray);

        canvasCtx.fillStyle = 'rgba(255, 255, 255, 0.95)';
        canvasCtx.fillRect(0, 0, waveformCanvas.width, waveformCanvas.height);

        const barWidth = (waveformCanvas.width / bufferLength) * 2.5;
        let x = 0;

        // 计算平均音量和猫叫声频率范围
        let sum = 0;
        let catFreqSum = 0;
        let catFreqCount = 0;

        for (let i = 0; i < bufferLength; i++) {
            sum += dataArray[i];
            const barHeight = (dataArray[i] / 255) * waveformCanvas.height;

            // 计算当前频率
            const freq = (i / bufferLength) * nyquist;

            // 判断是否在猫叫声频率范围内
            const isCatFreq = freq >= CAT_FREQ_MIN && freq <= CAT_FREQ_MAX;

            if (isCatFreq && dataArray[i] > 10) {
                catFreqSum += dataArray[i];
                catFreqCount++;
            }

            // 根据频率显示不同颜色
            let color1, color2;
            if (isCatFreq) {
                color1 = '#FF6B9D';
                color2 = '#FF8EAC';
            } else {
                color1 = '#B0C4DE';
                color2 = '#ADD8E6';
            }

            const gradient = canvasCtx.createLinearGradient(0, 0, 0, waveformCanvas.height);
            gradient.addColorStop(0, color1);
            gradient.addColorStop(1, color2);

            canvasCtx.fillStyle = gradient;
            canvasCtx.fillRect(x, waveformCanvas.height - barHeight, barWidth, barHeight);

            x += barWidth + 1;
        }

        // 更新最大音量
        const averageVolume = sum / bufferLength;
        if (averageVolume > maxVolume) {
            maxVolume = averageVolume;
        }

        // 保存猫叫声频率占比
        if (catFreqCount > 0 && sum > 0) {
            const avgCatFreq = catFreqSum / catFreqCount;
            const avgAllFreq = sum / bufferLength;
            const ratio = avgCatFreq / avgAllFreq;
            frequencyData.push(ratio);
        }
    }

    draw();
}

// 分析是否像猫叫声
function analyzeCatSound() {
    if (frequencyData.length === 0) {
        return false;
    }

    // 计算猫叫声频率占比的平均值
    const avgRatio = frequencyData.reduce((sum, val) => sum + val, 0) / frequencyData.length;

    // 判断是否像猫叫声（猫叫声特征：频率占比高于阈值）
    const isCatSound = avgRatio > CAT_FREQ_RATIO;

    console.log('音量检测:', maxVolume, '阈值:', VOLUME_THRESHOLD);
    console.log('猫叫声频率占比:', avgRatio.toFixed(2), '阈值:', CAT_FREQ_RATIO);
    console.log('判断结果:', isCatSound ? '像猫叫声' : '不像猫叫声');

    return isCatSound;
}

// 显示没有声音的提示
function showNoSoundAlert() {
    audioStatus.classList.remove('hidden');
    audioStatus.innerHTML = `
        <p class="audio-message">😿 没有听到小猫叫哦，再试一下吧</p>
        <p style="font-size: 12px; color: #FF9BB5; margin-top: 10px;">请确保麦克风正常工作，并让猫咪靠近一点</p>
    `;
    
    // 3秒后重置
    setTimeout(() => {
        resetApp();
    }, 3000);
}

// 显示不像猫叫声的提示
function showNotCatSoundAlert() {
    audioStatus.classList.remove('hidden');
    audioStatus.innerHTML = `
        <p class="audio-message">🤔 这听起来不像猫叫声哦</p>
        <p style="font-size: 12px; color: #FF9BB5; margin-top: 10px;">请让猫咪靠近麦克风，再试一次吧~</p>
    `;
    
    // 3秒后重置
    setTimeout(() => {
        resetApp();
    }, 3000);
}

// 显示不像猫叫声的提示
function showNotCatSoundAlert() {
    audioStatus.classList.remove('hidden');
    audioStatus.innerHTML = `
        <p class="audio-message">🤔 这听起来不像猫叫声哦</p>
        <p style="font-size: 12px; color: #FF9BB5; margin-top: 10px;">请让猫咪靠近麦克风，再试一次吧~</p>
    `;
    
    // 3秒后重置
    setTimeout(() => {
        resetApp();
    }, 3000);
}

// 显示翻译中
function showTranslating() {
    translating.classList.remove('hidden');
    
    setTimeout(() => {
        translating.classList.add('hidden');
        showResult();
    }, 1500);
}

// 显示结果
function showResult() {
    const randomTranslation = catTranslations[Math.floor(Math.random() * catTranslations.length)];
    
    resultText.textContent = randomTranslation;
    result.classList.remove('hidden');
    initCanvas();
    drawStaticWaveform();
}

// 绘制静态波形（用于结果显示）
function drawStaticWaveform() {
    const barWidth = 4;
    const gap = 2;
    const numBars = Math.floor(waveformCanvas.width / (barWidth + gap));
    
    canvasCtx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    canvasCtx.fillRect(0, 0, waveformCanvas.width, waveformCanvas.height);

    for (let i = 0; i < numBars; i++) {
        const barHeight = Math.random() * 40 + 10;
        const y = (waveformCanvas.height - barHeight) / 2;
        
        const gradient = canvasCtx.createLinearGradient(0, y, 0, y + barHeight);
        gradient.addColorStop(0, '#FF6B9D');
        gradient.addColorStop(0.5, '#FF8EAC');
        gradient.addColorStop(1, '#FF6B9D');

        canvasCtx.fillStyle = gradient;
        canvasCtx.fillRect(i * (barWidth + gap), y, barWidth, barHeight);
    }
}

// 重播录音
function replayAudio() {
    if (audioUrl) {
        const audio = new Audio(audioUrl);
        audio.play();
    }
}

// 重置应用
function resetApp() {
    // 停止录音
    if (isRecording && mediaRecorder) {
        mediaRecorder.stop();
        isRecording = false;
    }

    // 清理定时器
    if (countdownInterval) {
        clearInterval(countdownInterval);
    }

    // 清理动画
    if (animationId) {
        cancelAnimationFrame(animationId);
    }

    // 清理音频上下文
    if (audioContext) {
        audioContext.close();
    }

    // 重置变量（不清理 audioUrl，因为用户可能还想重播）
    mediaRecorder = null;
    audioChunks = [];
    audioBlob = null;
    isRecording = false;

    // 重置界面
    recordBtn.disabled = false;
    btnText.textContent = '开始录音';
    result.classList.add('hidden');
    translating.classList.add('hidden');
    recordingStatus.classList.add('hidden');
    audioStatus.classList.add('hidden');
    countdown.textContent = '5';
}

// 页面卸载时清理音频 URL
window.addEventListener('beforeunload', () => {
    if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
    }
});

// 页面加载时初始化
initCanvas();
