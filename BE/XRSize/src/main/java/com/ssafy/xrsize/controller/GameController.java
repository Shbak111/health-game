package com.ssafy.xrsize.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@RestController
public class GameController {

    // 고유한 방 번호를 생성하는 컨트롤러
    @GetMapping("/room/generate")
    public ResponseEntity<?> generateRoom() {
        int uniqueNumber = Math.abs(UUID.randomUUID().hashCode()); // 고유 난수 생성

        Map<String, Object> response = new HashMap<>();
        response.put("roomId", uniqueNumber);
        
        return ResponseEntity.ok(response);
    }

    @PostMapping("/room/")

}
