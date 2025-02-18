package com.ssafy.xrsize.controller;

import com.ssafy.xrsize.dto.DamageRankingDTO;
import com.ssafy.xrsize.dto.UserRankingDTO;
import com.ssafy.xrsize.service.RankingService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/ranking")
@RequiredArgsConstructor
public class RankingController {

    private final RankingService rankingService;

    // ✅ 누적 포인트 랭킹 조회 API
    @GetMapping("/multi-win")  // 이거 win을 기준으로 만들다가 포인트로 변경해서 엔드포인트는 그냥 그대로 나둠
    public ResponseEntity<List<UserRankingDTO>> getMultiPointRanking() {
        return ResponseEntity.ok(rankingService.getMultiPointRanking());
    }

    // ✅ 누적 데미지 랭킹 조회 API
    @GetMapping("/damage")
    public ResponseEntity<List<DamageRankingDTO>> getDamageRanking() {
        return ResponseEntity.ok(rankingService.getDamageRanking());
    }
}

//API 요청을 통해 GET /ranking/multi-win, GET /ranking/damage로 랭킹 조회 가능
//✔ 네이티브 쿼리를 사용하여 빠르게 랭킹을 계산하고 응답 반환
