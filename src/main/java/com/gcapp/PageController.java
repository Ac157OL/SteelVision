package com.gcapp;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class PageController {
    @GetMapping({"/", "/index.html"})
    public String index() {
        return "index";
    }

    @GetMapping("/register.html")
    public String register() {
        return "register";
    }

    @GetMapping("/dashboard.html")
    public String dashboard() {
        return "dashboard";
    }

    @GetMapping("/report.html")
    public String report() {
        return "report";
    }

    @GetMapping("/backup.html")
    public String backup() {
        return "backup";
    }
}
