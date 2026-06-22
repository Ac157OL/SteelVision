package com.gcapp;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

@Repository
public class PhotoRepository {
    private final JdbcTemplate jdbcTemplate;

    public PhotoRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public boolean createUser(String username, String password) {
        return jdbcTemplate.update("INSERT INTO users (username, password) VALUES (?, ?)", username, password) == 1;
    }

    public Optional<Integer> findUserId(String username) {
        try {
            Integer id = jdbcTemplate.queryForObject("SELECT id FROM users WHERE username = ?", Integer.class, username);
            return Optional.ofNullable(id);
        } catch (EmptyResultDataAccessException e) {
            return Optional.empty();
        }
    }

    public Optional<Integer> authenticate(String username, String password) {
        try {
            Integer id = jdbcTemplate.queryForObject(
                    "SELECT id FROM users WHERE username = ? AND password = ?",
                    Integer.class,
                    username,
                    password);
            return Optional.ofNullable(id);
        } catch (EmptyResultDataAccessException e) {
            return Optional.empty();
        }
    }

    public long savePhoto(int userId, String name, byte[] data) {
        KeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcTemplate.update(connection -> {
            var ps = connection.prepareStatement(
                    "INSERT INTO photos (user_id, name, data) VALUES (?, ?, ?)",
                    new String[] {"id"});
            ps.setInt(1, userId);
            ps.setString(2, name);
            ps.setBytes(3, data);
            return ps;
        }, keyHolder);
        Number key = keyHolder.getKey();
        return key == null ? -1 : key.longValue();
    }

    public List<Map<String, Object>> findPhotosByUser(int userId) {
        return jdbcTemplate.queryForList("SELECT id, name, data FROM photos WHERE user_id = ? ORDER BY id", userId);
    }

    public Optional<byte[]> findPhotoData(long photoId) {
        try {
            byte[] data = jdbcTemplate.queryForObject("SELECT data FROM photos WHERE id = ?", byte[].class, photoId);
            return Optional.ofNullable(data);
        } catch (EmptyResultDataAccessException e) {
            return Optional.empty();
        }
    }

    public boolean deletePhoto(long photoId) {
        return jdbcTemplate.update("DELETE FROM photos WHERE id = ?", photoId) > 0;
    }

    public boolean reportExists(int userId, String name) {
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM reports WHERE user_id = ? AND name = ?",
                Integer.class,
                userId,
                name);
        return count != null && count > 0;
    }

    public void saveReport(int userId, Map<String, Object> report) {
        jdbcTemplate.update("""
                INSERT INTO reports (
                    user_id, name, detection_time, total_defect_ratio, defect1_ratio, defect2_ratio, defect3_ratio,
                    original_image, processed_all, processed_model1, processed_model2, processed_model3
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                userId,
                report.get("name"),
                report.get("detection_time"),
                report.get("total_defect_ratio"),
                report.get("defect1_ratio"),
                report.get("defect2_ratio"),
                report.get("defect3_ratio"),
                ImageData.fromDataUrl((String) report.get("original_image")),
                ImageData.fromDataUrl((String) report.get("processed_all")),
                ImageData.fromDataUrl((String) report.get("processed_model1")),
                ImageData.fromDataUrl((String) report.get("processed_model2")),
                ImageData.fromDataUrl((String) report.get("processed_model3")));
    }

    public List<Map<String, Object>> findReportsByUser(int userId) {
        return jdbcTemplate.queryForList("SELECT id, name FROM reports WHERE user_id = ? ORDER BY id DESC", userId);
    }

    public Optional<Map<String, Object>> findReport(long reportId) {
        try {
            Map<String, Object> report = jdbcTemplate.queryForMap("""
                    SELECT name, detection_time, total_defect_ratio, defect1_ratio, defect2_ratio, defect3_ratio,
                           original_image, processed_all, processed_model1, processed_model2, processed_model3
                    FROM reports WHERE id = ?
                    """, reportId);
            return Optional.of(report);
        } catch (EmptyResultDataAccessException e) {
            return Optional.empty();
        }
    }
}
