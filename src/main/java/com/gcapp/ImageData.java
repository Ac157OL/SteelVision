package com.gcapp;

import java.util.Base64;

final class ImageData {
    private ImageData() {
    }

    static String jpegDataUrl(byte[] bytes) {
        if (bytes == null || bytes.length == 0) {
            return "";
        }
        return "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(bytes);
    }

    static byte[] fromDataUrl(String value) {
        if (value == null || value.isBlank() || !value.startsWith("data:image")) {
            return null;
        }
        int comma = value.indexOf(',');
        if (comma < 0 || comma == value.length() - 1) {
            return null;
        }
        return Base64.getDecoder().decode(value.substring(comma + 1));
    }
}
