package com.gcapp;

import java.util.Map;

public record DetectionResult(
        String originalUrl,
        String processedUrl,
        Map<String, String> processedUrls,
        DetectionMetrics metrics) {
}
