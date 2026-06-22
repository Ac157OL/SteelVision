const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Jimp = require('jimp');
const bodyParser = require('body-parser');
const app = express();

// 中间件
app.use(bodyParser.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname)));

// 配置 Multer
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = path.join(__dirname, 'Uploads');
        fs.mkdirSync(uploadDir, { recursive: true });
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + path.extname(file.originalname));
    }
});
const upload = multer({ 
    storage, 
    limits: { fileSize: 5 * 1024 * 1024 }
});

// 连接数据库
const db = new sqlite3.Database(path.join(__dirname, 'database.sqlite'), (err) => {
    if (err) {
        console.error('数据库连接失败:', err.message);
        process.exit(1);
    } else {
        console.log('成功连接到 SQLite 数据库');
    }
});

// 初始化表
db.serialize(() => {
    db.run('PRAGMA foreign_keys = ON;', (err) => {
        if (err) console.error('启用外键失败:', err.message);
    });
    db.run(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL
        )
    `, (err) => {
        if (err) console.error('创建 users 表失败:', err.message);
        else console.log('users 表已创建或存在');
    });
    db.run(`
        CREATE TABLE IF NOT EXISTS photos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            data BLOB NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
    `, (err) => {
        if (err) console.error('创建 photos 表失败:', err.message);
        else console.log('photos 表已创建或存在');
    });
    db.run(`
        CREATE TABLE IF NOT EXISTS reports (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            detection_time TEXT,
            total_defect_ratio REAL,
            defect1_ratio REAL,
            defect2_ratio REAL,
            defect3_ratio REAL,
            original_image BLOB,
            processed_all BLOB,
            processed_model1 BLOB,
            processed_model2 BLOB,
            processed_model3 BLOB,
            UNIQUE(user_id, name),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
    `, (err) => {
        if (err) console.error('创建 reports 表失败:', err.message);
        else console.log('reports 表已创建或存在');
    });
});

// 注册接口
app.post('/api/register', (req, res) => {
    const { username, password } = req.body;
    console.log('注册请求:', { username, password });
    if (!username || !password) {
        console.error('注册失败: 用户名或密码为空');
        return res.status(400).json({ success: false, message: '用户名和密码不能为空' });
    }
    db.run('INSERT INTO users (username, password) VALUES (?, ?)', [username, password], function(err) {
        if (err) {
            console.error('注册失败:', err.message);
            return res.status(400).json({ 
                success: false, 
                message: err.message.includes('UNIQUE') ? '用户名已存在' : '注册失败，请重试' 
            });
        }
        console.log('注册成功，用户ID:', this.lastID);
        res.json({ success: true });
    });
});

// 登录接口
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    console.log('登录请求:', { username, password });
    if (!username || !password) {
        console.error('登录失败: 用户名或密码为空');
        return res.status(400).json({ success: false, message: '用户名和密码不能为空' });
    }
    db.get('SELECT id FROM users WHERE username = ? AND password = ?', [username, password], (err, row) => {
        if (err) {
            console.error('登录查询失败:', err.message);
            return res.status(500).json({ success: false, message: '服务器错误' });
        }
        if (!row) {
            console.error('登录失败: 用户名或密码错误');
            return res.status(401).json({ success: false, message: '用户名或密码错误' });
        }
        console.log('登录成功，用户ID:', row.id);
        res.json({ success: true, userId: row.id });
    });
});

// 上传接口
app.post('/api/upload', upload.single('photo'), (req, res) => {
    const user = req.body.user;
    const file = req.file;

    console.log('收到上传请求，用户:', user, '文件:', file?.originalname);

    if (!file) {
        console.error('未收到文件');
        return res.status(400).json({ success: false, message: '未选择文件' });
    }
    if (!user) {
        console.error('未提供用户名');
        return res.status(400).json({ success: false, message: '未提供用户名' });
    }

    db.get('SELECT id FROM users WHERE username = ?', [user], (err, row) => {
        if (err) {
            console.error('查询用户失败:', err.message);
            return res.status(500).json({ success: false, message: '服务器错误' });
        }
        if (!row) {
            console.error('用户不存在:', user);
            return res.status(404).json({ success: false, message: '用户不存在' });
        }

        const userId = row.id;

        fs.readFile(file.path, (err, data) => {
            if (err) {
                console.error('读取文件失败:', err.message);
                return res.status(500).json({ success: false, message: '文件读取失败' });
            }

            db.run('INSERT INTO photos (user_id, name, data) VALUES (?, ?, ?)', 
                [userId, file.originalname, data], 
                function(err) {
                    if (err) {
                        console.error('数据库插入失败:', err.message);
                        return res.status(500).json({ success: false, message: '数据库插入失败' });
                    }

                    fs.unlink(file.path, (err) => {
                        if (err) {
                            console.error('删除临时文件失败:', err.message);
                        }
                    });

                    console.log('上传成功，图片ID:', this.lastID);
                    res.json({ success: true, photoId: this.lastID });
                }
            );
        });
    });
});

// 获取照片接口
app.get('/api/photos', (req, res) => {
    const user = req.query.user;
    console.log('获取照片请求，用户:', user);
    if (!user) {
        console.error('未提供用户名');
        return res.status(400).json({ success: false, message: '未提供用户名' });
    }
    db.get('SELECT id FROM users WHERE username = ?', [user], (err, row) => {
        if (err) {
            console.error('查询用户失败:', err.message);
            return res.status(500).json([]);
        }
        if (!row) {
            console.error('用户不存在:', user);
            return res.status(404).json([]);
        }
        db.all('SELECT id, name, data FROM photos WHERE user_id = ?', [row.id], (err, rows) => {
            if (err) {
                console.error('查询照片失败:', err.message);
                return res.status(500).json([]);
            }
            const photos = rows.map(row => ({
                id: row.id,
                name: row.name,
                path: `data:image/jpeg;base64,${Buffer.from(row.data).toString('base64')}`
            }));
            console.log('返回照片数量:', photos.length);
            res.json(photos);
        });
    });
});

// 删除照片接口
app.delete('/api/photos/:id', (req, res) => {
    const photoId = req.params.id;
    console.log('删除照片请求，ID:', photoId);
    db.run('DELETE FROM photos WHERE id = ?', [photoId], function(err) {
        if (err) {
            console.error('删除照片失败:', err.message);
            return res.status(500).json({ success: false, message: '删除失败' });
        }
        console.log('删除结果，受影响行数:', this.changes);
        res.json({ success: this.changes > 0 });
    });
});

// 缺陷面积占比计算接口（预留）
function calculateDefectRatios(imageBuffer, modelName) {
    // TODO: 实现实际的缺陷检测算法
    // 输入: imageBuffer (Buffer 类型，图片数据), modelName (字符串，例如 'all', 'model1', 'model2', 'model3')
    // 输出: 对象包含四个占比，值在 [0, 1] 或 null
    console.log(`调用 calculateDefectRatios，模型: ${modelName}, 图片大小: ${imageBuffer.length} bytes`);
    return {
        totalDefectRatio: null,
        defect1Ratio: null,
        defect2Ratio: null,
        defect3Ratio: null
    };
}

// 检测接口
app.post('/api/detect/:id', async (req, res) => {
    const photoId = req.params.id;
    const { model } = req.body;
    const modelName = model || 'all';

    db.get('SELECT data FROM photos WHERE id = ?', [photoId], async (err, photo) => {
        if (err || !photo) {
            console.error('图片未找到:', photoId);
            return res.status(404).json({ success: false, message: '图片未找到' });
        }

        try {
            const image = await Jimp.read(photo.data);

            // 根据模型处理图片
            const processed = image.clone();
            switch (modelName) {
                case 'model1':
                    processed.grayscale();
                    break;
                case 'model2':
                    processed.invert();
                    break;
                case 'model3':
                    processed.blur(5);
                    break;
                case 'all':
                default:
                    processed.brightness(0.2);
                    break;
            }

            // 获取原始图片和处理后图片的 Buffer
            const originalBuffer = await image.getBufferAsync(Jimp.MIME_JPEG);
            const processedBuffer = await processed.getBufferAsync(Jimp.MIME_JPEG);

            // 转换为 Base64
            const originalBase64 = `data:image/jpeg;base64,${originalBuffer.toString('base64')}`;
            const processedBase64 = `data:image/jpeg;base64,${processedBuffer.toString('base64')}`;

            // 计算缺陷面积占比
            const metrics = calculateDefectRatios(photo.data, modelName);

            res.json({
                success: true,
                originalUrl: originalBase64,
                processedUrl: processedBase64,
                metrics
            });
        } catch (error) {
            console.error('处理图像失败:', error);
            res.status(500).json({ success: false, message: '图像处理失败' });
        }
    });
});

// 备份报告接口
app.post('/api/reports', (req, res) => {
    const {
        username,
        name,
        detection_time,
        total_defect_ratio,
        defect1_ratio,
        defect2_ratio,
        defect3_ratio,
        original_image,
        processed_all,
        processed_model1,
        processed_model2,
        processed_model3
    } = req.body;

    console.log('备份报告请求，用户:', username, '报告名称:', name);
    console.log('请求体大小:', JSON.stringify(req.body).length / 1024, 'KB');

    if (!username || !name) {
        console.error('备份失败: 用户名或报告名称为空');
        return res.status(400).json({ success: false, message: '用户名和报告名称不能为空' });
    }

    db.get('SELECT id FROM users WHERE username = ?', [username], (err, user) => {
        if (err) {
            console.error('查询用户失败:', err.message);
            return res.status(500).json({ success: false, message: '服务器错误' });
        }
        if (!user) {
            console.error('用户不存在:', username);
            return res.status(404).json({ success: false, message: '用户不存在' });
        }

        const userId = user.id;

        // 检查报告名称是否已存在
        db.get('SELECT id FROM reports WHERE user_id = ? AND name = ?', [userId, name], (err, row) => {
            if (err) {
                console.error('检查报告名称失败:', err.message);
                return res.status(500).json({ success: false, message: '检查报告名称失败' });
            }
            if (row) {
                console.error('报告名称已存在:', name);
                return res.status(400).json({ success: false, message: '报告名称已存在，请选择其他名称' });
            }

            // 转换 Base64 图片为 Buffer，处理空值
            const toBuffer = (base64) => {
                if (!base64 || base64 === '' || !base64.startsWith('data:image')) {
                    console.warn('无效的 Base64 数据:', base64 ? base64.substring(0, 50) : '空');
                    return null;
                }
                try {
                    return Buffer.from(base64.split(',')[1], 'base64');
                } catch (e) {
                    console.error('转换 Base64 失败:', e.message);
                    return null;
                }
            };

            const originalBuffer = toBuffer(original_image);
            const allBuffer = toBuffer(processed_all);
            const model1Buffer = toBuffer(processed_model1);
            const model2Buffer = toBuffer(processed_model2);
            const model3Buffer = toBuffer(processed_model3);

            db.run(`
                INSERT INTO reports (
                    user_id, name, detection_time, total_defect_ratio, defect1_ratio, defect2_ratio, defect3_ratio,
                    original_image, processed_all, processed_model1, processed_model2, processed_model3
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                userId,
                name,
                detection_time || null,
                total_defect_ratio !== null ? total_defect_ratio : null,
                defect1_ratio !== null ? defect1_ratio : null,
                defect2_ratio !== null ? defect2_ratio : null,
                defect3_ratio !== null ? defect3_ratio : null,
                originalBuffer,
                allBuffer,
                model1Buffer,
                model2Buffer,
                model3Buffer
            ], function(err) {
                if (err) {
                    console.error('备份报告失败:', err.message);
                    return res.status(500).json({ success: false, message: `备份失败: ${err.message}` });
                }
                console.log('备份报告成功，报告ID:', this.lastID);
                res.json({ success: true });
            });
        });
    });
});

// 获取用户报告列表接口
app.get('/api/reports', (req, res) => {
    const user = req.query.user;
    console.log('获取报告列表请求，用户:', user);
    if (!user) {
        console.error('未提供用户名');
        return res.status(400).json({ success: false, message: '未提供用户名' });
    }
    db.get('SELECT id FROM users WHERE username = ?', [user], (err, row) => {
        if (err) {
            console.error('查询用户失败:', err.message);
            return res.status(500).json([]);
        }
        if (!row) {
            console.error('用户不存在:', user);
            return res.status(404).json([]);
        }
        db.all('SELECT id, name FROM reports WHERE user_id = ?', [row.id], (err, rows) => {
            if (err) {
                console.error('查询报告失败:', err.message);
                return res.status(500).json([]);
            }
            console.log('返回报告数量:', rows.length);
            res.json(rows);
        });
    });
});

// 获取单个报告接口
app.get('/api/reports/:id', (req, res) => {
    const reportId = req.params.id;
    console.log('获取报告请求，ID:', reportId);
    db.get(`
        SELECT name, detection_time, total_defect_ratio, defect1_ratio, defect2_ratio, defect3_ratio,
               original_image, processed_all, processed_model1, processed_model2, processed_model3
        FROM reports WHERE id = ?
    `, [reportId], (err, row) => {
        if (err) {
            console.error('查询报告失败:', err.message);
            return res.status(500).json({ success: false, message: '服务器错误' });
        }
        if (!row) {
            console.error('报告不存在:', reportId);
            return res.status(404).json({ success: false, message: '报告不存在' });
        }
        const report = {
            name: row.name,
            detection_time: row.detection_time,
            total_defect_ratio: row.total_defect_ratio,
            defect1_ratio: row.defect1_ratio,
            defect2_ratio: row.defect2_ratio,
            defect3_ratio: row.defect3_ratio,
            original_image: row.original_image ? `data:image/jpeg;base64,${Buffer.from(row.original_image).toString('base64')}` : '',
            processed_all: row.processed_all ? `data:image/jpeg;base64,${Buffer.from(row.processed_all).toString('base64')}` : '',
            processed_model1: row.processed_model1 ? `data:image/jpeg;base64,${Buffer.from(row.processed_model1).toString('base64')}` : '',
            processed_model2: row.processed_model2 ? `data:image/jpeg;base64,${Buffer.from(row.processed_model2).toString('base64')}` : '',
            processed_model3: row.processed_model3 ? `data:image/jpeg;base64,${Buffer.from(row.processed_model3).toString('base64')}` : ''
        };
        console.log('返回报告:', report.name);
        res.json({ success: true, report });
    });
});

// 启动服务器
const PORT = 3000;
app.listen(PORT, () => {
    console.log(`服务器运行在 http://localhost:${PORT}`);
});