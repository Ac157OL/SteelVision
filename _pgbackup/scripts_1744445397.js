// 登录功能
function login() {
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;

    fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            localStorage.setItem('user', username);
            window.location.href = 'dashboard.html';
        } else {
            alert('登录失败');
        }
    });
}

// 注册功能
function register() {
    const username = document.getElementById('reg-username').value;
    const password = document.getElementById('reg-password').value;

    fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            alert('注册成功，请登录');
            window.location.href = 'index.html';
        } else {
            alert('注册失败');
        }
    });
}

// 仪表板加载时显示用户名和照片
let photos = [];
let currentIndex = -1;
let currentModel = 'all'; // 当前模型，默认为'all'

window.onload = function() {
    if (window.location.pathname.includes('dashboard.html')) {
        const user = localStorage.getItem('user');
        document.getElementById('user-display').textContent = user;
        loadPhotos(user);

        // 👇 模型切换事件绑定
        const modelRadios = document.querySelectorAll('input[name="model-option"]');
        modelRadios.forEach(radio => {
            radio.addEventListener('change', function() {
                switchModel(this.value);
            });
        });
    }
};


// 加载用户照片
function loadPhotos(user) {
    fetch(`/api/photos?user=${user}`)
    .then(response => response.json())
    .then(data => {
        photos = data.map(photo => ({
            id: photo.id,
            url: photo.url || `/photos/${photo.id}`
        }));
        currentIndex = photos.length > 0 ? 0 : -1;
        updatePreview();
    });
}

// 更新图片框
function updatePreview() {
    const previewImg = document.getElementById('preview-img');
    if (photos.length > 0 && currentIndex >= 0) {
        previewImg.src = photos[currentIndex].url;
        previewImg.dataset.id = photos[currentIndex].id;
        previewImg.alt = `照片 ${currentIndex + 1}`;
        console.log('展示图片地址:', previewImg.src);  // 👈 打印一下
    } else {
        previewImg.src = '';
        previewImg.dataset.id = '';
        previewImg.alt = '无照片';
    }
}

// 切换到上一张照片
function prevPhoto() {
    if (currentIndex > 0) {
        currentIndex--;
        updatePreview();
    }
}

// 切换到下一张照片
function nextPhoto() {
    if (currentIndex < photos.length - 1) {
        currentIndex++;
        updatePreview();
    }
}

// 上传照片
function uploadPhoto() {
    const file = document.getElementById('photo-upload').files[0];
    const user = localStorage.getItem('user');
    const formData = new FormData();
    formData.append('photo', file);
    formData.append('user', user);

    fetch('/api/upload', {
        method: 'POST',
        body: formData
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            loadPhotos(user);
        }
    });
}

// 删除当前照片
function deletePhoto() {
    const previewImg = document.getElementById('preview-img');
    const id = previewImg.dataset.id;
    if (!id) return alert('请选择一张照片');
    const user = localStorage.getItem('user');

    fetch(`/api/photos/${id}`, { method: 'DELETE' })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            loadPhotos(user);
        }
    });
}

// 检测当前照片
function detectPhoto() {
    const previewImg = document.getElementById('preview-img');
    const id = previewImg.dataset.id;
    if (!id) return alert('请选择一张照片');

    currentModel = 'all'; // 默认显示all模型结果
    fetch(`/api/detect/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: currentModel })
    })
    .then(response => response.json())
    .then(data => {
        document.getElementById('original-img').src = data.originalUrl;
        document.getElementById('processed-img').src = data.processedUrl;
        alert(`显示 ${currentModel} 模型的检测结果`);
    })
    .catch(error => {
        alert('检测失败，请稍后重试');
        console.error('Error:', error);
    });
}

// 切换模型
function switchModel(model) {
    const previewImg = document.getElementById('preview-img');
    const id = previewImg.dataset.id;
    if (!id) return alert('请先选择并检测一张照片');

    currentModel = model;
    fetch(`/api/detect/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: currentModel })
    })
    .then(response => response.json())
    .then(data => {
        document.getElementById('processed-img').src = data.processedUrl;
        alert(`已切换到 ${model} 模型的检测结果`);
    })
    .catch(error => {
        alert('模型切换失败，请稍后重试');
        console.error('Error:', error);
    });
}