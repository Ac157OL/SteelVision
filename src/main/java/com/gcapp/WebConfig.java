package com.gcapp;

import java.nio.file.Path;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {
    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        String projectRoot = Path.of("").toAbsolutePath().normalize().toUri().toString();
        registry.addResourceHandler("/scripts.js", "/styles.css", "/backround1.jpg")
                .addResourceLocations(projectRoot);
        registry.addResourceHandler("/css/**")
                .addResourceLocations(Path.of("css").toAbsolutePath().normalize().toUri().toString());
    }
}
