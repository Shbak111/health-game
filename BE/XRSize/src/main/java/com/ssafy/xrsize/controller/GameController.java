package com.ssafy.xrsize.controller;

import com.ssafy.xrsize.aop.LoggingAspect;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api")
public class GameController {

    private static final Logger logger = LoggerFactory.getLogger(GameController.class);

    // 고유한 방 번호를 생성하는 컨트롤러
    @GetMapping("/room/generate")
    public ResponseEntity<?> generateRoom() {
        String uuid = UUID.randomUUID().toString(); // 고유 난수 생성

        Map<String, Object> response = new HashMap<>();
        response.put("roomId", uuid);

        logger.info("game uuid 생성 완료!");
        return ResponseEntity.ok(response);
    }
}
