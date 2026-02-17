// 根据情绪分类的翻译文案
const catTranslations = {
    hungry: [
        "我饿了，快开罐头！",
        "罐头在哪里？我要吃那个贵的！",
        "为什么不给我倒猫粮？！",
        "快给我打开冰箱，里面有东西！",
        "看到鱼了吗？给我！",
        "我不吃猫粮了，我要吃肉！",
        "你的工资多少？够我吃罐头吗？",
        "我已经饿了...整整5分钟了！",
        "今天我要吃三个罐头，必须的！",
        "别看电视了，快给我倒猫粮！",
        "人类，给我吃的，不然就咬你！"
    ],
    happy: [
        "你今天表现得不错，奖励你摸我一下",
        "啦啦啦，我是快乐的小猫咪~",
        "阳光晒得好舒服，呼噜呼噜...",
        "今天天气真好，想出去抓蝴蝶！",
        "主人你真棒，我也很棒！",
        "今天要睡个懒觉，谁也别打扰我！",
        "要不要一起玩抓老鼠的游戏？",
        "我今天心情超好，让你抱一下！",
        "你看我的毛是不是很漂亮？",
        "我要去探索沙发底下的秘密世界！"
    ],
    angry: [
        "你敢碰我的肚子试试？",
        "我要...抓...沙发！",
        "你的袜子真丑",
        "我讨厌水！别想给我洗澡！",
        "那个红点到底是谁？！我要抓住它！",
        "我要半夜三点跑酷，你忍着点！",
        "这玩具太无聊了，我是高贵的猫！",
        "你为什么上班那么晚才回家？",
        "别靠近我的地盘！",
        "为什么不给我倒猫粮？！",
        "你的袜子真丑，换一双！"
    ],
    playful: [
        "来追我呀，追不到~",
        "我要去抓那个会飞的虫子！",
        "纸箱子是我的城堡，别碰！",
        "那个窗帘看起来很好抓的样子...",
        "我要跳上桌子，你拦不住我！",
        "我要把杯子推下去，哈哈！",
        "激光笔在哪里？我要玩！",
        "那个会动的球是我的！",
        "让我看看你在干嘛...（凑近）",
        "我要从窗户看外面的鸟！"
    ],
    affectionate: [
        "蹭蹭你~ 最喜欢你了",
        "让我在你腿上睡一会儿好不好？",
        "呼噜呼噜...好舒服",
        "今天想让你给我梳梳毛",
        "你走的时候我会想你的",
        "来，到我这里来，我保护你",
        "你的衣服真暖和，我喜欢",
        "跟着你走到哪里都行",
        "让我闻闻你今天去了哪里",
        "你是我最好的朋友！"
    ]
};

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
let allFrequencyValues = []; // 记录所有频率值，用于情绪分析
let recordingDuration = 5; // 录音时长
let lastTranslation = ''; // 上次翻译结果
let isDarkMode = false; // 是否深色模式

// 音效（使用 Web Audio API 生成）
const audioContextForEffects = new (window.AudioContext || window.webkitAudioContext)();

// 生成简单的提示音
function playSound(type) {
    const oscillator = audioContextForEffects.createOscillator();
    const gainNode = audioContextForEffects.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContextForEffects.destination);
    
    if (type === 'click') {
        oscillator.frequency.value = 800;
        oscillator.type = 'sine';
        gainNode.gain.setValueAtTime(0.3, audioContextForEffects.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContextForEffects.currentTime + 0.1);
        oscillator.start();
        oscillator.stop(audioContextForEffects.currentTime + 0.1);
    } else if (type === 'success') {
        oscillator.frequency.value = 523.25;
        oscillator.type = 'sine';
        gainNode.gain.setValueAtTime(0.3, audioContextForEffects.currentTime);
        oscillator.start();
        oscillator.frequency.setValueAtTime(659.25, audioContextForEffects.currentTime + 0.1);
        oscillator.frequency.setValueAtTime(783.99, audioContextForEffects.currentTime + 0.2);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContextForEffects.currentTime + 0.3);
        oscillator.stop(audioContextForEffects.currentTime + 0.3);
    } else if (type === 'error') {
        oscillator.frequency.value = 300;
        oscillator.type = 'sawtooth';
        gainNode.gain.setValueAtTime(0.2, audioContextForEffects.currentTime);
        oscillator.start();
        oscillator.frequency.setValueAtTime(200, audioContextForEffects.currentTime + 0.1);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContextForEffects.currentTime + 0.2);
        oscillator.stop(audioContextForEffects.currentTime + 0.2);
    }
}
const VOLUME_THRESHOLD = 30; // 音量阈值，高于这个值才算有声音

// 猫叫声特征参数（频率范围）
const CAT_FREQ_MIN = 400;  // 猫叫声最低频率 Hz
const CAT_FREQ_MAX = 2000; // 猫叫声最高频率 Hz
const CAT_FREQ_RATIO = 0.4; // 猫叫声频率占比阈值

// 情绪相关的频率特征
const EMOTION_THRESHOLDS = {
    // 低频率、高音量 = 愤怒/生气
    angry: {
        avgFreq: 600,
        volume: 60,
        freqRange: [400, 900]
    },
    // 高频率、中等音量 = 开心/撒娇
    happy: {
        avgFreq: 1200,
        volume: 45,
        freqRange: [800, 1800]
    },
    // 中等频率、低音量 = 饥饿
    hungry: {
        avgFreq: 800,
        volume: 40,
        freqRange: [500, 1100]
    },
    // 较高频率、变化大 = 调皮/玩耍
    playful: {
        avgFreq: 1500,
        volume: 50,
        freqRange: [900, 2200]
    },
    // 较低频率、柔和 = 亲昵/撒娇
    affectionate: {
        avgFreq: 700,
        volume: 35,
        freqRange: [450, 1000]
    }
};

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
const themeToggle = document.getElementById('themeToggle');
const themeIcon = document.getElementById('themeIcon');
const durationSelect = document.getElementById('durationSelect');
const cancelRecording = document.getElementById('cancelRecording');
const catEmoji = document.getElementById('catEmoji');
const copyBtn = document.getElementById('copyBtn');
const shareBtn = document.getElementById('shareBtn');
const toast = document.getElementById('toast');
const toastMessage = document.getElementById('toastMessage');

// 初始化 Canvas
function initCanvas() {
    waveformCanvas.width = 300;
    waveformCanvas.height = 60;
}

// 显示 Toast 提示
function showToast(message, duration = 2000) {
    toastMessage.textContent = message;
    toast.classList.remove('hidden');
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => {
            toast.classList.add('hidden');
        }, 300);
    }, duration);
}

// 复制功能
function copyTranslation() {
    const text = resultText.textContent;
    navigator.clipboard.writeText(text).then(() => {
        showToast('✓ 已复制到剪贴板');
        playSound('success');
    }).catch(() => {
        showToast('复制失败，请手动复制');
        playSound('error');
    });
}

// 分享功能
function shareTranslation() {
    const text = resultText.textContent;
    const url = window.location.href;
    
    if (navigator.share) {
        navigator.share({
            title: '猫咪翻译器',
            text: text,
            url: url
        }).then(() => {
            showToast('分享成功！');
            playSound('success');
        }).catch(() => {
            // 用户取消分享
        });
    } else {
        // 降级方案：复制到剪贴板
        navigator.clipboard.writeText(`${text}\n\n来自猫咪翻译器：${url}`).then(() => {
            showToast('✓ 已复制分享链接');
            playSound('success');
        }).catch(() => {
            showToast('分享失败，请手动复制');
            playSound('error');
        });
    }
}

// 切换主题
function toggleTheme() {
    isDarkMode = !isDarkMode;
    document.body.classList.toggle('dark-mode');
    themeIcon.textContent = isDarkMode ? '☀️' : '🌙';
    playSound('click');
    
    // 保存主题偏好
    localStorage.setItem('catTranslatorTheme', isDarkMode ? 'dark' : 'light');
}

// 加载保存的主题
function loadTheme() {
    const savedTheme = localStorage.getItem('catTranslatorTheme');
    if (savedTheme === 'dark') {
        isDarkMode = true;
        document.body.classList.add('dark-mode');
        themeIcon.textContent = '☀️';
    }
}

// 改变猫咪表情（根据情绪）
function changeCatEmoji(emotion) {
    const emojis = {
        hungry: '😋',
        happy: '😸',
        angry: '😾',
        playful: '😼',
        affectionate: '😻'
    };
    catEmoji.textContent = emojis[emotion] || '🐱';
}

// 事件监听
recordBtn.addEventListener('click', startRecording);
resetBtn.addEventListener('click', resetApp);
replayBtn.addEventListener('click', replayAudio);
themeToggle.addEventListener('click', toggleTheme);
durationSelect.addEventListener('change', (e) => {
    recordingDuration = parseInt(e.target.value);
    playSound('click');
});
cancelRecording.addEventListener('click', cancelRecordingFunction);
copyBtn.addEventListener('click', copyTranslation);
shareBtn.addEventListener('click', shareTranslation);

// 取消录音
function cancelRecordingFunction() {
    if (isRecording && mediaRecorder) {
        clearInterval(countdownInterval);
        mediaRecorder.stop();
        isRecording = false;
        
        if (animationId) {
            cancelAnimationFrame(animationId);
        }
        
        if (audioContext) {
            audioContext.close();
        }
        
        // 停止所有音频轨道
        if (mediaRecorder.stream) {
            mediaRecorder.stream.getTracks().forEach(track => track.stop());
        }
        
        resetApp();
        showToast('已取消录音');
        playSound('click');
    }
}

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
    allFrequencyValues = []; // 重置频率值

    // 播放音效
    playSound('click');

    // 绘制波形并检测音量
    drawWaveform();

    // 倒计时
    let count = recordingDuration;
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
        playSound('error');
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
        let weightedFreqSum = 0; // 加权频率和，用于计算平均频率
        let weightedCount = 0;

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
                // 记录频率值和对应的音量（加权）
                weightedFreqSum += freq * dataArray[i];
                weightedCount += dataArray[i];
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
            
            // 记录平均频率（用于情绪判断）
            if (weightedCount > 0) {
                const avgFreq = weightedFreqSum / weightedCount;
                allFrequencyValues.push(avgFreq);
            }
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

// 根据频率和音量判断猫咪情绪
function detectEmotion() {
    if (allFrequencyValues.length === 0) {
        return 'happy'; // 默认返回开心
    }

    // 计算平均频率
    const avgFreq = allFrequencyValues.reduce((sum, val) => sum + val, 0) / allFrequencyValues.length;
    
    // 计算情绪得分（根据频率和音量）
    let bestMatch = 'happy';
    let bestScore = -1;

    for (const [emotion, thresholds] of Object.entries(EMOTION_THRESHOLDS)) {
        // 计算频率匹配度
        const freqDiff = Math.abs(avgFreq - thresholds.avgFreq);
        const freqScore = 1 - (freqDiff / 1000); // 频率越接近得分越高
        
        // 计算音量匹配度
        const volDiff = Math.abs(maxVolume - thresholds.volume);
        const volScore = 1 - (volDiff / 100); // 音量越接近得分越高
        
        // 综合得分
        const totalScore = (freqScore * 0.7) + (volScore * 0.3);
        
        if (totalScore > bestScore) {
            bestScore = totalScore;
            bestMatch = emotion;
        }
    }

    console.log('平均频率:', avgFreq.toFixed(0), 'Hz');
    console.log('最大音量:', maxVolume.toFixed(0));
    console.log('判断情绪:', bestMatch, '得分:', bestScore.toFixed(2));

    return bestMatch;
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
    // 检测情绪
    const emotion = detectEmotion();
    
    // 根据情绪选择对应的翻译文案
    const translations = catTranslations[emotion];
    const randomTranslation = translations[Math.floor(Math.random() * translations.length)];
    
    // 保存翻译结果
    lastTranslation = randomTranslation;
    
    // 更新猫咪表情
    changeCatEmoji(emotion);
    
    resultText.textContent = randomTranslation;
    
    // 根据情绪添加表情标签
    const emotionEmojis = {
        hungry: '😋',
        happy: '😸',
        angry: '😾',
        playful: '😼',
        affectionate: '😻'
    };
    
    // 在结果前添加情绪表情
    const emojiSpan = document.createElement('span');
    emojiSpan.textContent = emotionEmojis[emotion] + ' ';
    emojiSpan.style.fontSize = '24px';
    emojiSpan.style.marginRight = '8px';
    
    resultText.innerHTML = '';
    resultText.appendChild(emojiSpan);
    resultText.appendChild(document.createTextNode(randomTranslation));
    
    // 显示情绪标签
    showEmotionTag(emotion);
    
    // 播放成功音效
    playSound('success');
    
    result.classList.remove('hidden');
    initCanvas();
    drawStaticWaveform();
    
    // 添加庆祝动画
    createConfetti();
}

// 创建庆祝动画（彩纸效果）
function createConfetti() {
    const colors = ['#FF6B9D', '#FF8EAC', '#FFD700', '#FFA500', '#FF69B4'];
    const confettiCount = 50;
    
    for (let i = 0; i < confettiCount; i++) {
        const confetti = document.createElement('div');
        confetti.className = 'confetti';
        confetti.style.cssText = `
            position: fixed;
            width: 10px;
            height: 10px;
            background: ${colors[Math.floor(Math.random() * colors.length)]};
            left: ${Math.random() * 100}vw;
            top: -10px;
            border-radius: 50%;
            pointer-events: none;
            z-index: 1000;
            animation: fall ${2 + Math.random() * 2}s linear forwards;
        `;
        document.body.appendChild(confetti);
        
        setTimeout(() => {
            confetti.remove();
        }, 4000);
    }
    
    // 添加彩纸动画样式
    if (!document.getElementById('confetti-style')) {
        const style = document.createElement('style');
        style.id = 'confetti-style';
        style.textContent = `
            @keyframes fall {
                to {
                    transform: translateY(100vh) rotate(720deg);
                    opacity: 0;
                }
            }
        `;
        document.head.appendChild(style);
    }
}

// 显示情绪标签
function showEmotionTag(emotion) {
    const emotionLabels = {
        hungry: { text: '饿了', color: '#FF9800' },
        happy: { text: '开心', color: '#4CAF50' },
        angry: { text: '生气', color: '#F44336' },
        playful: { text: '调皮', color: '#2196F3' },
        affectionate: { text: '撒娇', color: '#E91E63' }
    };
    
    const tag = emotionLabels[emotion];
    
    // 检查是否已有情绪标签
    let existingTag = document.querySelector('.emotion-tag');
    if (existingTag) {
        existingTag.remove();
    }
    
    // 创建情绪标签
    const tagElement = document.createElement('div');
    tagElement.className = 'emotion-tag';
    tagElement.textContent = tag.text;
    tagElement.style.cssText = `
        display: inline-block;
        background: ${tag.color};
        color: white;
        padding: 4px 12px;
        border-radius: 15px;
        font-size: 12px;
        font-weight: bold;
        margin-top: 10px;
    `;
    
    document.querySelector('.result-bubble').appendChild(tagElement);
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
    allFrequencyValues = []; // 重置频率值

    // 重置界面
    recordBtn.disabled = false;
    btnText.textContent = '开始录音';
    result.classList.add('hidden');
    translating.classList.add('hidden');
    recordingStatus.classList.add('hidden');
    audioStatus.classList.add('hidden');
    countdown.textContent = recordingDuration;
    
    // 移除情绪标签
    const emotionTag = document.querySelector('.emotion-tag');
    if (emotionTag) {
        emotionTag.remove();
    }
    
    // 重置猫咪表情
    catEmoji.textContent = '🐱';
    
    playSound('click');
}

// 页面卸载时清理音频 URL
window.addEventListener('beforeunload', () => {
    if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
    }
});

// 页面加载时初始化
initCanvas();
loadTheme();

// 注册 Service Worker（用于 PWA 支持）
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        // 这里可以注册 Service Worker，暂时跳过
        console.log('Service Worker ready for PWA support');
    });
}

// 添加触摸支持（移动端震动）
if ('vibrate' in navigator) {
    document.querySelector('button').addEventListener('click', () => {
        navigator.vibrate(50);
    });
}
