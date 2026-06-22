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
            localStorage.setItem('user', username); // 存储用户信息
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

// 仪表板加载时显示用户名和照片列表
window.onload = function() {
    if (window.location.pathname.includes('dashboard.html')) {
        const user = localStorage.getItem('user');
        document.getElementById('user-display').textContent = user;
        loadPhotos(user);
    }
};

// 加载用户照片
function loadPhotos(user) {
    fetch(`/api/photos?user=${user}`)
    .then(response => response.json())
    .then(photos => {
        const list = document.getElementById('photo-list');
        list.innerHTML = '';
        photos.forEach(photo => {
            const li = document.createElement('li');
            li.textContent = photo.name;
            li.dataset.id = photo.id;
            li.onclick = () => li.classList.toggle('selected');
            list.appendChild(li);
        });
    });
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

// 删除照片
function deletePhoto() {
    const selected = document.querySelector('.selected');
    if (!selected) return alert('请选择一张照片');
    const id = selected.dataset.id;
    const user = localStorage.getItem('user');

    fetch(`/api/photos/${id}`, { method: 'DELETE' })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            loadPhotos(user);
        }
    });
}

// 检测照片（模拟模型）
function detectPhoto() {
    const selected = document.querySelector('.selected');
    if (!selected) return alert('请选择一张照片');
    const id = selected.dataset.id;

    fetch(`/api/detect/${id}`, { method: 'POST' })
    .then(response => response.json())
    .then(data => {
        document.getElementById('original-img').src = data.originalUrl;
        document.getElementById('processed-img').src = data.processedUrl; // 假设模型直接返回原图
    });
}