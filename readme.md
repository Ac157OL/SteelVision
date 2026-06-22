# GC_app

GC_app 是一个面向表面缺陷检测的 Web 应用。用户可以注册、登录、上传图片、调用 U2Net 模型进行缺陷分割、查看不同缺陷类别的可视化结果，并保存检测报告。

## 技术栈

- 后端：Java 17、Spring Boot、Spring MVC、Spring JDBC
- 页面：Thymeleaf 模板，复用原有 HTML/CSS/JavaScript 交互
- 数据库：SQLite，默认文件为 `database.sqlite`
- 模型推理：ONNX Runtime Java
- 模型来源：`/home/linzc/GC_app/model/Bdata.pth` 导出为 `model/Bdata.onnx`

## 目录结构

- `src/main/java/com/gcapp`：Spring Boot 后端代码
- `src/main/resources/templates`：Thymeleaf 页面模板
- `src/main/resources/application.properties`：端口、SQLite、模型路径等配置
- `model/Bdata.pth`：训练得到的 PyTorch checkpoint
- `model/Bdata.onnx`：Java 推理使用的 ONNX 模型
- `database.sqlite`：沿用的 SQLite 数据库
- `scripts.js`、`styles.css`、`css/`：前端脚本与样式资源

## 模型导出

Java 端不直接加载 `.pth` checkpoint，需要先导出 ONNX：

```bash
cd /home/linzc/GCS_U2net
python export_gc_app_onnx.py
```

默认输入为 `/home/linzc/GC_app/model/Bdata.pth`，输出为 `/home/linzc/GC_app/model/Bdata.onnx`。预处理与训练入口 `data.py` 保持一致：RGB、resize 到 `200x200`、像素转 `0..1`，不做归一化。

## 启动

当前机器需要先安装 JDK 17 和 Maven。安装完成后：

```bash
cd /home/linzc/GC_app
mvn spring-boot:run
```

应用默认运行在：

```text
http://localhost:3000
```

## 主要接口

- `POST /api/register`：注册用户
- `POST /api/login`：登录用户
- `POST /api/upload`：上传图片
- `GET /api/photos?user=用户名`：获取用户图片列表
- `DELETE /api/photos/{id}`：删除图片
- `POST /api/detect/{id}`：执行 U2Net ONNX 推理
- `POST /api/reports`：保存报告
- `GET /api/reports?user=用户名`：获取报告列表
- `GET /api/reports/{id}`：获取单个报告

## 检测结果说明

模型输出经过 `argmax(channel)` 得到 4 类分割结果：

- `0`：背景
- `1`：夹杂 / Inclusion
- `2`：斑块 / Patches
- `3`：划痕 / Scratches

前端可选择 `全部缺陷`、`夹杂 / Inclusion`、`斑块 / Patches`、`划痕 / Scratches`。检测接口一次 ONNX 推理会返回四种可视化结果，前端切换类别时直接使用缓存图片，避免重复推理造成卡顿。报告中的面积占比基于 `200x200` 分割 mask 统计。
