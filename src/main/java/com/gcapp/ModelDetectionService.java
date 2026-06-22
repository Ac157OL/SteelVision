package com.gcapp;

import java.awt.AlphaComposite;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

import javax.imageio.ImageIO;

import ai.onnxruntime.OnnxTensor;
import ai.onnxruntime.OrtEnvironment;
import ai.onnxruntime.OrtException;
import ai.onnxruntime.OrtSession;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;

@Service
public class ModelDetectionService {
    private static final Color[] DEFECT_COLORS = {
            new Color(0, 0, 0, 0),
            new Color(255, 48, 48, 130),
            new Color(26, 115, 232, 130),
            new Color(38, 166, 91, 130)
    };

    private final Path modelPath;
    private final int inputSize;
    private OrtEnvironment environment;
    private OrtSession session;
    private String inputName;

    public ModelDetectionService(
            @Value("${app.model.path}") String modelPath,
            @Value("${app.model.input-size:200}") int inputSize) {
        this.modelPath = Path.of(modelPath);
        this.inputSize = inputSize;
    }

    @PostConstruct
    public void initialize() throws OrtException {
        if (!Files.exists(modelPath)) {
            throw new IllegalStateException("ONNX model file not found: " + modelPath.toAbsolutePath()
                    + ". Run /home/linzc/GCS_U2net/export_gc_app_onnx.py first.");
        }
        environment = OrtEnvironment.getEnvironment();
        session = environment.createSession(modelPath.toString(), new OrtSession.SessionOptions());
        inputName = session.getInputNames().iterator().next();
    }

    @PreDestroy
    public void close() throws OrtException {
        if (session != null) {
            session.close();
        }
        if (environment != null) {
            environment.close();
        }
    }

    public DetectionResult detect(byte[] imageBytes, String modelName) throws Exception {
        BufferedImage original = ImageIO.read(new ByteArrayInputStream(imageBytes));
        if (original == null) {
            throw new IllegalArgumentException("Unsupported image format");
        }

        BufferedImage rgb = toRgb(original);
        BufferedImage inputImage = resize(rgb, inputSize, inputSize, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
        int[][] mask = run(inputImage);
        DetectionMetrics metrics = calculateMetrics(mask);
        Map<String, String> processedUrls = renderAllMasks(rgb, mask);
        String selectedModel = normalizeModelName(modelName);

        return new DetectionResult(
                ImageData.jpegDataUrl(toJpeg(rgb)),
                processedUrls.get(selectedModel),
                processedUrls,
                metrics);
    }

    private Map<String, String> renderAllMasks(BufferedImage rgb, int[][] mask) throws Exception {
        Map<String, String> urls = new LinkedHashMap<>();
        urls.put("all", ImageData.jpegDataUrl(toJpeg(renderMask(rgb, mask, "all"))));
        urls.put("model1", ImageData.jpegDataUrl(toJpeg(renderMask(rgb, mask, "model1"))));
        urls.put("model2", ImageData.jpegDataUrl(toJpeg(renderMask(rgb, mask, "model2"))));
        urls.put("model3", ImageData.jpegDataUrl(toJpeg(renderMask(rgb, mask, "model3"))));
        return urls;
    }

    private int[][] run(BufferedImage inputImage) throws OrtException {
        float[][][][] input = new float[1][3][inputSize][inputSize];
        for (int y = 0; y < inputSize; y++) {
            for (int x = 0; x < inputSize; x++) {
                int rgb = inputImage.getRGB(x, y);
                input[0][0][y][x] = ((rgb >> 16) & 0xff) / 255.0f;
                input[0][1][y][x] = ((rgb >> 8) & 0xff) / 255.0f;
                input[0][2][y][x] = (rgb & 0xff) / 255.0f;
            }
        }

        try (OnnxTensor tensor = OnnxTensor.createTensor(environment, input);
             OrtSession.Result result = session.run(Collections.singletonMap(inputName, tensor))) {
            Object value = result.get(0).getValue();
            if (!(value instanceof float[][][][] scores)) {
                throw new IllegalStateException("Unexpected ONNX output type: " + value.getClass().getName());
            }
            return argmax(scores[0]);
        }
    }

    private int[][] argmax(float[][][] scores) {
        int classes = scores.length;
        int height = scores[0].length;
        int width = scores[0][0].length;
        int[][] mask = new int[height][width];
        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                int bestClass = 0;
                float bestScore = scores[0][y][x];
                for (int c = 1; c < classes; c++) {
                    if (scores[c][y][x] > bestScore) {
                        bestScore = scores[c][y][x];
                        bestClass = c;
                    }
                }
                mask[y][x] = bestClass;
            }
        }
        return mask;
    }

    private DetectionMetrics calculateMetrics(int[][] mask) {
        int height = mask.length;
        int width = mask[0].length;
        int total = height * width;
        int[] counts = new int[4];
        for (int[] row : mask) {
            for (int value : row) {
                if (value >= 0 && value < counts.length) {
                    counts[value]++;
                }
            }
        }
        int defects = counts[1] + counts[2] + counts[3];
        return new DetectionMetrics(
                defects / (double) total,
                counts[1] / (double) total,
                counts[2] / (double) total,
                counts[3] / (double) total);
    }

    private BufferedImage renderMask(BufferedImage original, int[][] mask, String modelName) {
        BufferedImage output = copy(original);
        Graphics2D g = output.createGraphics();
        g.setComposite(AlphaComposite.SrcOver);

        double scaleX = mask[0].length / (double) original.getWidth();
        double scaleY = mask.length / (double) original.getHeight();
        for (int y = 0; y < original.getHeight(); y++) {
            int maskY = Math.min(mask.length - 1, (int) Math.floor(y * scaleY));
            for (int x = 0; x < original.getWidth(); x++) {
                int maskX = Math.min(mask[0].length - 1, (int) Math.floor(x * scaleX));
                int cls = mask[maskY][maskX];
                if (shouldDrawClass(modelName, cls)) {
                    output.setRGB(x, y, blend(output.getRGB(x, y), DEFECT_COLORS[cls]));
                }
            }
        }
        g.dispose();
        return output;
    }

    private boolean shouldDrawClass(String modelName, int cls) {
        return switch (modelName) {
            case "model1" -> cls == 1;
            case "model2" -> cls == 2;
            case "model3" -> cls == 3;
            default -> cls >= 1 && cls <= 3;
        };
    }

    private int blend(int baseRgb, Color overlay) {
        double alpha = overlay.getAlpha() / 255.0;
        int r = (int) ((((baseRgb >> 16) & 0xff) * (1 - alpha)) + overlay.getRed() * alpha);
        int g = (int) ((((baseRgb >> 8) & 0xff) * (1 - alpha)) + overlay.getGreen() * alpha);
        int b = (int) (((baseRgb & 0xff) * (1 - alpha)) + overlay.getBlue() * alpha);
        return (r << 16) | (g << 8) | b;
    }

    private String normalizeModelName(String modelName) {
        if ("model1".equals(modelName) || "model2".equals(modelName) || "model3".equals(modelName)) {
            return modelName;
        }
        return "all";
    }

    private BufferedImage toRgb(BufferedImage image) {
        if (image.getType() == BufferedImage.TYPE_INT_RGB) {
            return image;
        }
        BufferedImage rgb = new BufferedImage(image.getWidth(), image.getHeight(), BufferedImage.TYPE_INT_RGB);
        Graphics2D g = rgb.createGraphics();
        g.drawImage(image, 0, 0, Color.WHITE, null);
        g.dispose();
        return rgb;
    }

    private BufferedImage resize(BufferedImage image, int width, int height, Object interpolationHint) {
        BufferedImage resized = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = resized.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, interpolationHint);
        g.drawImage(image, 0, 0, width, height, null);
        g.dispose();
        return resized;
    }

    private BufferedImage copy(BufferedImage image) {
        BufferedImage copy = new BufferedImage(image.getWidth(), image.getHeight(), BufferedImage.TYPE_INT_RGB);
        Graphics2D g = copy.createGraphics();
        g.drawImage(image, 0, 0, null);
        g.dispose();
        return copy;
    }

    private byte[] toJpeg(BufferedImage image) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "jpg", out);
        return out.toByteArray();
    }
}
