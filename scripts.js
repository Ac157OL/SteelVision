// 登录功能
function login() {
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    console.log('前端登录:', { username, password });
    if (!username || !password) {
        alert('请输入用户名和密码');
        return;
    }
    fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
    })
    .then(response => {
        console.log('登录响应状态:', response.status);
        return response.json();
    })
    .then(data => {
        console.log('登录返回数据:', data);
        if (data.success) {
            localStorage.setItem('user', username);
            localStorage.removeItem('detectState');
            window.location.href = 'dashboard.html';
        } else {
            alert('登录失败: ' + (data.message || '未知错误'));
        }
    })
    .catch(error => {
        console.error('登录错误:', error);
        alert('登录失败，请检查网络或服务器');
    });
}

// 注册功能
function register() {
    const username = document.getElementById('reg-username').value;
    const password = document.getElementById('reg-password').value;
    console.log('前端注册:', { username, password });
    if (!username || !password) {
        alert('请输入用户名和密码');
        return;
    }
    fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
    })
    .then(response => {
        console.log('注册响应状态:', response.status);
        return response.json();
    })
    .then(data => {
        console.log('注册返回数据:', data);
        if (data.success) {
            alert('注册成功，请登录');
            window.location.href = 'index.html';
        } else {
            alert('注册失败: ' + (data.message || '未知错误'));
        }
    })
    .catch(error => {
        console.error('注册错误:', error);
        alert('注册失败，请检查网络或服务器');
    });
}

// 注销功能
function logout() {
    localStorage.removeItem('user');
    localStorage.removeItem('detectState');
    window.location.href = 'index.html';
}

// 仪表板加载时显示用户名和照片
let photos = [];
let currentIndex = -1;
let currentModel = 'all';

const MODEL_LABELS = {
    all: '全部缺陷',
    model1: '夹杂 / Inclusion',
    model2: '斑块 / Patches',
    model3: '划痕 / Scratches'
};

function formatRatio(value) {
    return value != null ? `${(value * 100).toFixed(2)}%` : '未计算';
}

function resetDetectionDisplay() {
    document.getElementById('original-img').src = '';
    document.getElementById('processed-img').src = '';
    setDetectionStatus('');
}

function selectModel(model) {
    currentModel = model;
    const radioButton = document.querySelector(`input[name="model-option"][value="${model}"]`);
    if (radioButton) radioButton.checked = true;
}

function saveDetectState(state) {
    localStorage.setItem('detectState', JSON.stringify(state));
}

function getProcessedUrl(detectState, model) {
    return detectState.processedUrls?.[model] || (detectState.model === model ? detectState.processedUrl : '');
}

function setDetectionStatus(message) {
    const status = document.getElementById('detection-status');
    if (status) status.textContent = message || '';
}

window.onload = function() {
    if (window.location.pathname.includes('dashboard.html')) {
        const user = localStorage.getItem('user');
        if (!user) {
            alert('请先登录');
            window.location.href = 'index.html';
            return;
        }
        document.getElementById('user-display').textContent = user;
        loadPhotos(user);

        // 恢复检测状态
        const detectState = JSON.parse(localStorage.getItem('detectState') || '{}');
        if (detectState.photoId) {
            document.getElementById('original-img').src = detectState.originalUrl || '';
            selectModel(detectState.model || 'all');
            document.getElementById('processed-img').src = getProcessedUrl(detectState, currentModel) || detectState.processedUrl || '';
        } else {
            resetDetectionDisplay();
            selectModel('all');
        }

        const modelRadios = document.querySelectorAll('input[name="model-option"]');
        modelRadios.forEach(radio => {
            radio.addEventListener('change', function() {
                const previewImg = document.getElementById('preview-img');
                const detectState = JSON.parse(localStorage.getItem('detectState') || '{}');
                if (!detectState.photoId || detectState.photoId !== previewImg.dataset.id) {
                    setDetectionStatus('请先检测当前图片');
                    selectModel(detectState.model || 'all');
                    return;
                }
                switchModel(this.value);
            });
        });
    } else if (window.location.pathname.includes('report.html')) {
        const urlParams = new URLSearchParams(window.location.search);
        const photoId = urlParams.get('photoId');
        if (!photoId) {
            alert('无效的照片 ID');
            window.location.href = 'dashboard.html';
            return;
        }
        loadReport(photoId);
    } else if (window.location.pathname.includes('backup.html')) {
        const user = localStorage.getItem('user');
        if (!user) {
            alert('请先登录');
            window.location.href = 'index.html';
            return;
        }
        loadBackupReports(user);
    }
};

function loadPhotos(user) {
    fetch(`/api/photos?user=${encodeURIComponent(user)}`)
        .then(response => {
            console.log('加载照片响应状态:', response.status);
            return response.json();
        })
        .then(data => {
            console.log('加载照片数据:', data);
            photos = data.map(photo => ({
                id: photo.id,
                url: photo.path
            }));
            currentIndex = photos.length > 0 ? 0 : -1;

            // 检查检测状态中的 photoId 是否存在
            const detectState = JSON.parse(localStorage.getItem('detectState') || '{}');
            if (detectState.photoId) {
                const photoExists = photos.find(p => p.id === detectState.photoId);
                if (photoExists) {
                    currentIndex = photos.findIndex(p => p.id === detectState.photoId);
                } else {
                    localStorage.removeItem('detectState');
                }
            }
            updatePreview();
        })
        .catch(error => {
            console.error('加载照片失败:', error);
            alert('加载照片失败');
        });
}

function updatePreview() {
    const previewImg = document.getElementById('preview-img');
    if (photos.length > 0 && currentIndex >= 0) {
        previewImg.src = photos[currentIndex].url;
        previewImg.dataset.id = photos[currentIndex].id;
        previewImg.alt = `照片 ${currentIndex + 1}`;
        console.log('设置预览图片:', previewImg.src);

        // 检查检测状态是否匹配当前图片
        const detectState = JSON.parse(localStorage.getItem('detectState') || '{}');
        if (detectState.photoId !== previewImg.dataset.id) {
            resetDetectionDisplay();
            localStorage.removeItem('detectState');
            selectModel('all');
        }
    } else {
        previewImg.src = '';
        previewImg.dataset.id = '';
        previewImg.alt = '无照片';
        resetDetectionDisplay();
        localStorage.removeItem('detectState');
        selectModel('all');
    }
}

function prevPhoto() {
    if (currentIndex > 0) {
        currentIndex--;
        updatePreview();
    }
}

function nextPhoto() {
    if (currentIndex < photos.length - 1) {
        currentIndex++;
        updatePreview();
    }
}

function uploadPhoto() {
    const file = document.getElementById('photo-upload').files[0];
    const user = localStorage.getItem('user');
    
    if (!file) {
        alert('请选择一张图片');
        return;
    }
    if (!user) {
        alert('请先登录');
        return;
    }

    const formData = new FormData();
    formData.append('photo', file);
    formData.append('user', user);

    console.log('上传文件:', file.name);
    fetch('/api/upload', {
        method: 'POST',
        body: formData
    })
    .then(response => {
        console.log('上传响应状态:', response.status);
        return response.json();
    })
    .then(data => {
        console.log('上传返回数据:', data);
        if (data.success) {
            loadPhotos(user);
            alert('上传成功');
        } else {
            alert('上传失败: ' + (data.message || '未知错误'));
        }
    })
    .catch(error => {
        console.error('上传错误:', error);
        alert('上传失败，请检查网络或服务器');
    });
}

function deletePhoto() {
    const previewImg = document.getElementById('preview-img');
    const id = previewImg.dataset.id;
    if (!id) {
        alert('请选择一张照片');
        return;
    }
    const user = localStorage.getItem('user');

    fetch(`/api/photos/${id}`, { method: 'DELETE' })
        .then(response => {
            console.log('删除响应状态:', response.status);
            return response.json();
        })
        .then(data => {
            console.log('删除返回数据:', data);
            if (data.success) {
                const detectState = JSON.parse(localStorage.getItem('detectState') || '{}');
                if (detectState.photoId === id) {
                    localStorage.removeItem('detectState');
                    resetDetectionDisplay();
                    selectModel('all');
                }
                loadPhotos(user);
                alert('删除成功');
            } else {
                alert('删除失败: ' + (data.message || '未知错误'));
            }
        })
        .catch(error => {
            console.error('删除错误:', error);
            alert('删除失败');
        });
}

function detectPhoto() {
    const previewImg = document.getElementById('preview-img');
    const id = previewImg.dataset.id;
    if (!id) {
        alert('请选择一张照片');
        return;
    }

    selectModel('all');
    setDetectionStatus('检测中...');
    fetch(`/api/detect/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: currentModel })
    })
    .then(response => {
        console.log('检测响应状态:', response.status);
        return response.json();
    })
    .then(data => {
        console.log('检测返回数据:', data);
        if (data.success) {
            const processedUrls = data.processedUrls || { [currentModel]: data.processedUrl };
            document.getElementById('original-img').src = data.originalUrl;
            document.getElementById('processed-img').src = processedUrls[currentModel] || data.processedUrl;
            saveDetectState({
                originalUrl: data.originalUrl,
                processedUrl: processedUrls[currentModel] || data.processedUrl,
                processedUrls,
                metrics: data.metrics || {},
                model: currentModel,
                photoId: id
            });
            setDetectionStatus(`已显示${MODEL_LABELS[currentModel]}结果`);
        } else {
            setDetectionStatus('检测失败: ' + (data.message || '未知错误'));
        }
    })
    .catch(error => {
        console.error('检测错误:', error);
        setDetectionStatus('检测失败，请稍后重试');
    });

    selectModel('all');
}

function switchModel(model) {
    const previewImg = document.getElementById('preview-img');
    const id = previewImg.dataset.id;
    if (!id) {
        alert('请先选择并检测一张照片');
        return;
    }

    const detectState = JSON.parse(localStorage.getItem('detectState') || '{}');
    const processedUrl = getProcessedUrl(detectState, model);
    if (!processedUrl) {
        setDetectionStatus('当前图片缺少缓存结果，请重新点击检测');
        selectModel(detectState.model || 'all');
        return;
    }

    selectModel(model);
    document.getElementById('processed-img').src = processedUrl;
    setDetectionStatus(`已显示${MODEL_LABELS[model]}结果`);
    saveDetectState({
        ...detectState,
        processedUrl,
        model
    });
}

function generateReport() {
    const previewImg = document.getElementById('preview-img');
    const id = previewImg.dataset.id;
    if (!id) {
        alert('请选择一张照片');
        return;
    }
    const detectState = JSON.parse(localStorage.getItem('detectState') || '{}');
    if (!detectState.photoId || detectState.photoId !== id) {
        alert('请先检测当前图片');
        return;
    }
    window.location.href = `report.html?photoId=${id}`;
}

function loadReport(photoId) {
    fetch(`/api/detect/${photoId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'all' })
    })
    .then(response => {
        console.log('报告检测响应状态:', response.status);
        return response.json();
    })
    .then(data => {
        if (!data.success) {
            throw new Error(data.message || '检测失败');
        }
        const metrics = data.metrics || {};
        const processedUrls = data.processedUrls || { all: data.processedUrl };

        document.getElementById('report-original-img').src = data.originalUrl || '';
        document.getElementById('report-processed-all').src = processedUrls['all'] || '';
        document.getElementById('report-processed-model1').src = processedUrls['model1'] || '';
        document.getElementById('report-processed-model2').src = processedUrls['model2'] || '';
        document.getElementById('report-processed-model3').src = processedUrls['model3'] || '';

        const detectionTime = new Date().toLocaleString();
        document.getElementById('report-time').textContent = detectionTime;
        document.getElementById('report-total-defect').textContent = formatRatio(metrics.totalDefectRatio);
        document.getElementById('report-defect1').textContent = formatRatio(metrics.defect1Ratio);
        document.getElementById('report-defect2').textContent = formatRatio(metrics.defect2Ratio);
        document.getElementById('report-defect3').textContent = formatRatio(metrics.defect3Ratio);

        document.getElementById('report-name').value = detectionTime;
    })
    .catch(error => {
        console.error('加载报告错误:', error);
        alert('加载报告失败，请稍后重试');
        window.location.href = 'dashboard.html';
    });
}

function backupReport() {
    const reportName = document.getElementById('report-name').value.trim();
    if (!reportName) {
        alert('请输入报告名称');
        return;
    }

    const user = localStorage.getItem('user');
    if (!user) {
        alert('请先登录');
        window.location.href = 'index.html';
        return;
    }

    const parseRatio = (text) => {
        if (!text || text === '' || text === '未计算') return null;
        const value = parseFloat(text.replace('%', ''));
        return isNaN(value) ? null : value / 100;
    };

    // 检查图片是否有效
    const validateImage = (src) => {
        if (!src || src === '' || !src.startsWith('data:image')) {
            console.warn('跳过无效图片:', src ? src.substring(0, 50) : '空');
            return '';
        }
        return src;
    };

    const reportData = {
        username: user,
        name: reportName,
        detection_time: document.getElementById('report-time').textContent || null,
        total_defect_ratio: parseRatio(document.getElementById('report-total-defect').textContent),
        defect1_ratio: parseRatio(document.getElementById('report-defect1').textContent),
        defect2_ratio: parseRatio(document.getElementById('report-defect2').textContent),
        defect3_ratio: parseRatio(document.getElementById('report-defect3').textContent),
        original_image: validateImage(document.getElementById('report-original-img').src),
        processed_all: validateImage(document.getElementById('report-processed-all').src),
        processed_model1: validateImage(document.getElementById('report-processed-model1').src),
        processed_model2: validateImage(document.getElementById('report-processed-model2').src),
        processed_model3: validateImage(document.getElementById('report-processed-model3').src)
    };

    // 计算数据大小
    const dataSize = JSON.stringify(reportData).length / 1024;
    console.log('备份报告数据:', reportData);
    console.log('请求数据大小:', dataSize, 'KB');

    fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reportData)
    })
    .then(response => {
        console.log('备份报告响应状态:', response.status);
        return response.json();
    })
    .then(data => {
        console.log('备份报告返回数据:', data);
        if (data.success) {
            alert('报告备份成功');
        } else {
            alert('备份失败: ' + (data.message || '未知错误'));
        }
    })
    .catch(error => {
        console.error('备份报告错误:', error);
        alert('备份报告失败，请检查网络或稍后重试');
    });
}

function loadBackupReports(user) {
    fetch(`/api/reports?user=${encodeURIComponent(user)}`)
        .then(response => {
            console.log('加载报告列表响应状态:', response.status);
            return response.json();
        })
        .then(reports => {
            console.log('加载报告列表数据:', reports);
            const reportList = document.getElementById('report-list');
            reportList.innerHTML = '';
            if (reports.length === 0) {
                reportList.innerHTML = '<li>暂无备份报告</li>';
                return;
            }
            reports.forEach(report => {
                const li = document.createElement('li');
                li.textContent = report.name;
                li.dataset.reportId = report.id;
                li.addEventListener('click', () => loadBackupReport(report.id));
                reportList.appendChild(li);
            });
        })
        .catch(error => {
            console.error('加载报告列表失败:', error);
            alert('加载报告列表失败');
        });
}

function loadBackupReport(reportId) {
    fetch(`/api/reports/${reportId}`)
        .then(response => {
            console.log('加载报告响应状态:', response.status);
            return response.json();
        })
        .then(data => {
            console.log('加载报告返回数据:', data);
            if (data.success) {
                const report = data.report;
                document.getElementById('report-time').textContent = report.detection_time || '';
                document.getElementById('report-total-defect').textContent = formatRatio(report.total_defect_ratio);
                document.getElementById('report-defect1').textContent = formatRatio(report.defect1_ratio);
                document.getElementById('report-defect2').textContent = formatRatio(report.defect2_ratio);
                document.getElementById('report-defect3').textContent = formatRatio(report.defect3_ratio);
                document.getElementById('report-original-img').src = report.original_image || '';
                document.getElementById('report-processed-all').src = report.processed_all || '';
                document.getElementById('report-processed-model1').src = report.processed_model1 || '';
                document.getElementById('report-processed-model2').src = report.processed_model2 || '';
                document.getElementById('report-processed-model3').src = report.processed_model3 || '';
            } else {
                alert('加载报告失败: ' + (data.message || '未知错误'));
            }
        })
        .catch(error => {
            console.error('加载报告错误:', error);
            alert('加载报告失败，请稍后重试');
        });
}
