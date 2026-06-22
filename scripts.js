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
            document.getElementById('processed-img').src = detectState.processedUrl || '';
            currentModel = detectState.model || 'all';
            const radioButton = document.querySelector(`input[name="model-option"][value="${currentModel}"]`);
            if (radioButton) radioButton.checked = true;
        } else {
            document.getElementById('original-img').src = '';
            document.getElementById('processed-img').src = '';
            currentModel = 'all';
            const allRadio = document.querySelector('input[name="model-option"][value="all"]');
            if (allRadio) allRadio.checked = true;
        }

        const modelRadios = document.querySelectorAll('input[name="model-option"]');
        modelRadios.forEach(radio => {
            radio.addEventListener('change', function() {
                const previewImg = document.getElementById('preview-img');
                const detectState = JSON.parse(localStorage.getItem('detectState') || '{}');
                if (!detectState.photoId || detectState.photoId !== previewImg.dataset.id) {
                    alert('请先检测当前图片');
                    const allRadio = document.querySelector('input[name="model-option"][value="all"]');
                    if (allRadio) allRadio.checked = true;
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
            document.getElementById('original-img').src = '';
            document.getElementById('processed-img').src = '';
            localStorage.removeItem('detectState');
            currentModel = 'all';
            const allRadio = document.querySelector('input[name="model-option"][value="all"]');
            if (allRadio) allRadio.checked = true;
        }
    } else {
        previewImg.src = '';
        previewImg.dataset.id = '';
        previewImg.alt = '无照片';
        document.getElementById('original-img').src = '';
        document.getElementById('processed-img').src = '';
        localStorage.removeItem('detectState');
        currentModel = 'all';
        const allRadio = document.querySelector('input[name="model-option"][value="all"]');
        if (allRadio) allRadio.checked = true;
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
                    document.getElementById('original-img').src = '';
                    document.getElementById('processed-img').src = '';
                    currentModel = 'all';
                    const allRadioButton = document.querySelector('input[name="model-option"][value="all"]');
                    if (allRadioButton) allRadioButton.checked = true;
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

    currentModel = 'all';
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
            document.getElementById('original-img').src = data.originalUrl;
            document.getElementById('processed-img').src = data.processedUrl;
            localStorage.setItem('detectState', JSON.stringify({
                originalUrl: data.originalUrl,
                processedUrl: data.processedUrl,
                model: currentModel,
                photoId: id
            }));
            alert(`显示 ${currentModel} 模型的检测结果`);
        } else {
            alert('检测失败: ' + (data.message || '未知错误'));
        }
    })
    .catch(error => {
        console.error('检测错误:', error);
        alert('检测失败，请稍后重试');
    });

    const allRadioButton = document.querySelector('input[name="model-option"][value="all"]');
    if (allRadioButton) {
        allRadioButton.checked = true;
    }
}

function switchModel(model) {
    const previewImg = document.getElementById('preview-img');
    const id = previewImg.dataset.id;
    if (!id) {
        alert('请先选择并检测一张照片');
        return;
    }

    currentModel = model;
    fetch(`/api/detect/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: currentModel })
    })
    .then(response => {
        console.log('模型切换响应状态:', response.status);
        return response.json();
    })
    .then(data => {
        console.log('模型切换返回数据:', data);
        if (data.success) {
            document.getElementById('processed-img').src = data.processedUrl;
            localStorage.setItem('detectState', JSON.stringify({
                originalUrl: document.getElementById('original-img').src,
                processedUrl: data.processedUrl,
                model: currentModel,
                photoId: id
            }));
            alert(`已切换到 ${model} 模型的检测结果`);
        } else {
            alert('模型切换失败: ' + (data.message || '未知错误'));
        }
    })
    .catch(error => {
        console.error('模型切换错误:', error);
        alert('模型切换失败，请稍后重试');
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
    const models = ['all', 'model1', 'model2', 'model3'];
    let originalUrl = '';
    const processedUrls = {};
    let metrics = {};

    Promise.all(models.map(model => 
        fetch(`/api/detect/${photoId}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ model })
        })
        .then(response => {
            console.log(`模型 ${model} 检测响应状态:`, response.status);
            return response.json();
        })
        .then(data => {
            if (data.success) {
                if (model === 'all') {
                    originalUrl = data.originalUrl;
                    metrics = data.metrics || {};
                }
                processedUrls[model] = data.processedUrl;
            } else {
                console.error(`模型 ${model} 检测失败:`, data.message);
                processedUrls[model] = '';
            }
        })
        .catch(error => {
            console.error(`模型 ${model} 检测错误:`, error);
            processedUrls[model] = '';
        })
    ))
    .then(() => {
        document.getElementById('report-original-img').src = originalUrl || '';
        document.getElementById('report-processed-all').src = processedUrls['all'] || '';
        document.getElementById('report-processed-model1').src = processedUrls['model1'] || '';
        document.getElementById('report-processed-model2').src = processedUrls['model2'] || '';
        document.getElementById('report-processed-model3').src = processedUrls['model3'] || '';

        const detectionTime = new Date().toLocaleString();
        document.getElementById('report-time').textContent = detectionTime;
        document.getElementById('report-total-defect').textContent = metrics.totalDefectRatio != null ? 
            `${(metrics.totalDefectRatio * 100).toFixed(2)}%` : '未计算';
        document.getElementById('report-defect1').textContent = metrics.defect1Ratio != null ? 
            `${(metrics.defect1Ratio * 100).toFixed(2)}%` : '未计算';
        document.getElementById('report-defect2').textContent = metrics.defect2Ratio != null ? 
            `${(metrics.defect2Ratio * 100).toFixed(2)}%` : '未计算';
        document.getElementById('report-defect3').textContent = metrics.defect3Ratio != null ? 
            `${(metrics.defect3Ratio * 100).toFixed(2)}%` : '未计算';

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
                document.getElementById('report-total-defect').textContent = report.total_defect_ratio != null ? 
                    `${(report.total_defect_ratio * 100).toFixed(2)}%` : '未计算';
                document.getElementById('report-defect1').textContent = report.defect1_ratio != null ? 
                    `${(report.defect1_ratio * 100).toFixed(2)}%` : '未计算';
                document.getElementById('report-defect2').textContent = report.defect2_ratio != null ? 
                    `${(report.defect2_ratio * 100).toFixed(2)}%` : '未计算';
                document.getElementById('report-defect3').textContent = report.defect3_ratio != null ? 
                    `${(report.defect3_ratio * 100).toFixed(2)}%` : '未计算';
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