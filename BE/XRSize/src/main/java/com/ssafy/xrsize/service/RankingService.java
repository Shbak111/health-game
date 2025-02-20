package com.ssafy.xrsize.service;

import com.ssafy.xrsize.dto.DamageRankingDTO;
import com.ssafy.xrsize.dto.UserRankingDTO;
import com.ssafy.xrsize.entity.User;
import com.ssafy.xrsize.exception.XRSizeCustomException;
import com.ssafy.xrsize.exception.XRSizeErrorCode;
import com.ssafy.xrsize.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.HashMap;

@Service
@RequiredArgsConstructor
public class RankingService {

    private static final Logger logger = LoggerFactory.getLogger(RankingService.class);
    private final UserRepository userRepository;

    private String determineTier(int multiPoint) {
        if (multiPoint >= 1000) return "/tier/tierDiamond.png";
        if (multiPoint >= 600) return "/tier/tierGold.png";
        if (multiPoint >= 300) return "/tier/tierSilver.png";
        if (multiPoint >= 0) return "/tier/tierBronze.png";
        return "/tier/tierBronze.png";
    }

    // ✅ 누적 포인트 랭킹 조회 (네이티브 쿼리 적용)
    public List<UserRankingDTO> getMultiPointRanking() {
        List<Object[]> results = userRepository.findAllOrderByMultiPoint();

        logger.info("✅ getMultiPointRanking() 호출됨, 조회된 데이터 개수: {}", results.size());

        if (results.isEmpty()) {
            logger.warn("⚠️ multi_point 랭킹 데이터가 없습니다!");
        }

        List<UserRankingDTO> rankings = new ArrayList<>();
        int rank = 1;

        for (Object[] row : results) {
            logger.info("📝 multi_point 데이터 → user_id: {}, nickname: {}, multi_point: {}",
                    row[0], row[1], row[2]);



            rankings.add(new UserRankingDTO(
                    ((Number) row[0]).intValue(), // user_id
                    (String) row[1], // nickname
                    ((Number) row[2]).intValue(), // multi_point
                    determineTier(((Number) row[2]).intValue()), // tier
                    rank++
            ));
        }

        return rankings;
    }

    // ✅ 누적 데미지 랭킹 조회 (네이티브 쿼리 적용)
    public List<DamageRankingDTO> getDamageRanking() {
        List<Object[]> results = userRepository.findAllOrderByDamageSum();

        logger.info("✅ getDamageRanking() 호출됨, 조회된 데이터 개수: {}", results.size());

        if (results.isEmpty()) {
            logger.warn("⚠️ damage_sum 랭킹 데이터가 없습니다!");
        }

        List<DamageRankingDTO> rankingList = new ArrayList<>();
        int rank = 1;

        for (Object[] row : results) {
            logger.info("📝 damage_sum 데이터 → user_id: {}, nickname: {}, damage_sum: {}, characterImg: {}",
                    row[0], row[1], row[2], row[3]);

            rankingList.add(new DamageRankingDTO(
                    ((Number) row[0]).intValue(), // user_id
                    (String) row[1], // nickname
                    ((Number) row[2]).floatValue(), // damage_sum
                    ((Number) row[3]).intValue(), // characterImg
                    rank++
            ));
        }

        return rankingList;
    }

    public Map<String, Integer> getMyRanking(String loginId) {
        Map<String, Integer> rankings = new HashMap<>();
        
        // loginId로 user 조회
        User user = userRepository.findByLoginId(loginId)
            .orElseThrow(() -> new XRSizeCustomException(XRSizeErrorCode.USER_NOT_FOUND));
        
        // 멀티 승리 랭킹 조회
        Integer multiWinRank = userRepository.findMultiWinRankByUserId(user.getId());
        // 데미지 랭킹 조회
        Integer damageRank = userRepository.findDamageRankByUserId(user.getId());
        
        rankings.put("multiWinRank", multiWinRank);
        rankings.put("damageRank", damageRank);
        
        return rankings;
    }
}
