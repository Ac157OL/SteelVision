package com.gcapp;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
public class ApiController {
    private final PhotoRepository repository;
    private final ModelDetectionService detectionService;

    public ApiController(PhotoRepository repository, ModelDetectionService detectionService) {
        this.repository = repository;
        this.detectionService = detectionService;
    }

    @PostMapping("/api/register")
    public ResponseEntity<Map<String, Object>> register(@RequestBody Map<String, String> body) {
        String username = trim(body.get("username"));
        String password = trim(body.get("password"));
        if (username == null || password == null) {
            return badRequest("用户名和密码不能为空");
        }
        try {
            repository.createUser(username, password);
            return ResponseEntity.ok(success());
        } catch (DataAccessException e) {
            String message = e.getMessage() != null && e.getMessage().contains("UNIQUE")
                    ? "用户名已存在"
                    : "注册失败，请重试";
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(error(message));
        }
    }

    @PostMapping("/api/login")
    public ResponseEntity<Map<String, Object>> login(@RequestBody Map<String, String> body) {
        String username = trim(body.get("username"));
        String password = trim(body.get("password"));
        if (username == null || password == null) {
            return badRequest("用户名和密码不能为空");
        }
        return repository.authenticate(username, password)
                .<ResponseEntity<Map<String, Object>>>map(userId -> ResponseEntity.ok(success("userId", userId)))
                .orElseGet(() -> ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(error("用户名或密码错误")));
    }

    @PostMapping("/api/upload")
    public ResponseEntity<Map<String, Object>> upload(
            @RequestParam("photo") MultipartFile photo,
            @RequestParam("user") String username) throws Exception {
        String user = trim(username);
        if (photo == null || photo.isEmpty()) {
            return badRequest("未选择文件");
        }
        if (user == null) {
            return badRequest("未提供用户名");
        }
        return repository.findUserId(user)
                .<ResponseEntity<Map<String, Object>>>map(userId -> {
                    try {
                        String name = photo.getOriginalFilename() == null ? "photo" : photo.getOriginalFilename();
                        long photoId = repository.savePhoto(userId, name, photo.getBytes());
                        return ResponseEntity.ok(success("photoId", photoId));
                    } catch (Exception e) {
                        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(error("文件上传失败"));
                    }
                })
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND).body(error("用户不存在")));
    }

    @GetMapping("/api/photos")
    public ResponseEntity<?> photos(@RequestParam("user") String username) {
        String user = trim(username);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(error("未提供用户名"));
        }
        return repository.findUserId(user)
                .<ResponseEntity<?>>map(userId -> ResponseEntity.ok(repository.findPhotosByUser(userId).stream()
                        .map(row -> {
                            Map<String, Object> item = new LinkedHashMap<>();
                            item.put("id", row.get("id"));
                            item.put("name", row.get("name"));
                            item.put("path", ImageData.jpegDataUrl((byte[]) row.get("data")));
                            return item;
                        })
                        .toList()))
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND).body(List.of()));
    }

    @DeleteMapping("/api/photos/{id}")
    public Map<String, Object> deletePhoto(@PathVariable("id") long id) {
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("success", repository.deletePhoto(id));
        return response;
    }

    @PostMapping("/api/detect/{id}")
    public ResponseEntity<Map<String, Object>> detect(
            @PathVariable("id") long id,
            @RequestBody(required = false) Map<String, String> body) {
        String model = body == null ? "all" : body.getOrDefault("model", "all");
        return repository.findPhotoData(id)
                .<ResponseEntity<Map<String, Object>>>map(data -> {
                    try {
                        DetectionResult result = detectionService.detect(data, model);
                        Map<String, Object> response = success();
                        response.put("originalUrl", result.originalUrl());
                        response.put("processedUrl", result.processedUrl());
                        response.put("processedUrls", result.processedUrls());
                        response.put("metrics", Map.of(
                                "totalDefectRatio", result.metrics().totalDefectRatio(),
                                "defect1Ratio", result.metrics().defect1Ratio(),
                                "defect2Ratio", result.metrics().defect2Ratio(),
                                "defect3Ratio", result.metrics().defect3Ratio()));
                        return ResponseEntity.ok(response);
                    } catch (Exception e) {
                        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(error("图像处理失败: " + e.getMessage()));
                    }
                })
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND).body(error("图片未找到")));
    }

    @PostMapping("/api/reports")
    public ResponseEntity<Map<String, Object>> saveReport(@RequestBody Map<String, Object> report) {
        String username = trim((String) report.get("username"));
        String name = trim((String) report.get("name"));
        if (username == null || name == null) {
            return badRequest("用户名和报告名称不能为空");
        }
        return repository.findUserId(username)
                .<ResponseEntity<Map<String, Object>>>map(userId -> {
                    if (repository.reportExists(userId, name)) {
                        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(error("报告名称已存在，请选择其他名称"));
                    }
                    Map<String, Object> normalized = new LinkedHashMap<>(report);
                    normalized.put("name", name);
                    repository.saveReport(userId, normalized);
                    return ResponseEntity.ok(success());
                })
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND).body(error("用户不存在")));
    }

    @GetMapping("/api/reports")
    public ResponseEntity<?> reports(@RequestParam("user") String username) {
        String user = trim(username);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(error("未提供用户名"));
        }
        return repository.findUserId(user)
                .<ResponseEntity<?>>map(userId -> ResponseEntity.ok(repository.findReportsByUser(userId)))
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND).body(List.of()));
    }

    @GetMapping("/api/reports/{id}")
    public ResponseEntity<Map<String, Object>> report(@PathVariable("id") long id) {
        return repository.findReport(id)
                .<ResponseEntity<Map<String, Object>>>map(row -> {
                    Map<String, Object> report = new LinkedHashMap<>();
                    report.put("name", row.get("name"));
                    report.put("detection_time", row.get("detection_time"));
                    report.put("total_defect_ratio", row.get("total_defect_ratio"));
                    report.put("defect1_ratio", row.get("defect1_ratio"));
                    report.put("defect2_ratio", row.get("defect2_ratio"));
                    report.put("defect3_ratio", row.get("defect3_ratio"));
                    report.put("original_image", ImageData.jpegDataUrl((byte[]) row.get("original_image")));
                    report.put("processed_all", ImageData.jpegDataUrl((byte[]) row.get("processed_all")));
                    report.put("processed_model1", ImageData.jpegDataUrl((byte[]) row.get("processed_model1")));
                    report.put("processed_model2", ImageData.jpegDataUrl((byte[]) row.get("processed_model2")));
                    report.put("processed_model3", ImageData.jpegDataUrl((byte[]) row.get("processed_model3")));

                    Map<String, Object> response = success();
                    response.put("report", report);
                    return ResponseEntity.ok(response);
                })
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND).body(error("报告不存在")));
    }

    private String trim(String value) {
        if (value == null || value.trim().isEmpty()) {
            return null;
        }
        return value.trim();
    }

    private ResponseEntity<Map<String, Object>> badRequest(String message) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(error(message));
    }

    private Map<String, Object> success() {
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("success", true);
        return response;
    }

    private Map<String, Object> success(String key, Object value) {
        Map<String, Object> response = success();
        response.put(key, value);
        return response;
    }

    private Map<String, Object> error(String message) {
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("success", false);
        response.put("message", message);
        return response;
    }
}
