package com.finman.controllers;

import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestTemplate;

import java.util.Map;

@CrossOrigin(origins = "*", maxAge = 3600)
@RestController
@RequestMapping("/api/ai")
public class AiController {

    private final String PYTHON_MICROSERVICE_URL = "http://localhost:8001"; // Port for the Python AI Microservice
    private final RestTemplate restTemplate = new RestTemplate();

    @PostMapping("/chat")
    public ResponseEntity<?> proxyChat(@RequestBody Map<String, Object> req, @RequestHeader(value="Authorization", required=false) String authHeader) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        if (authHeader != null) {
            headers.set("Authorization", authHeader);
        }
        HttpEntity<Map<String, Object>> entity = new HttpEntity<>(req, headers);
        return restTemplate.exchange(PYTHON_MICROSERVICE_URL + "/ai/chat", HttpMethod.POST, entity, String.class);
    }
    
    @GetMapping("/analyze")
    public ResponseEntity<?> proxyAnalyze(@RequestHeader(value="Authorization", required=false) String authHeader) {
        HttpHeaders headers = new HttpHeaders();
        if (authHeader != null) {
            headers.set("Authorization", authHeader);
        }
        HttpEntity<String> entity = new HttpEntity<>("parameters", headers);
        return restTemplate.exchange(PYTHON_MICROSERVICE_URL + "/ai/analyze", HttpMethod.GET, entity, String.class);
    }
}
