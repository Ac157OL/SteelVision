package com.gcapp;

public record DetectionResult(
        String originalUrl,
        String processedUrl,
        DetectionMetrics metrics) {
}
