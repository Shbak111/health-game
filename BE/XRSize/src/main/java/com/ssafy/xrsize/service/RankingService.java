package com.ssafy.xrsize.service;

import com.ssafy.xrsize.dto.DamageRankingDTO;
import com.ssafy.xrsize.dto.UserRankingDTO;
import com.ssafy.xrsize.repository.MultiWinRankingRepository;
import com.ssafy.xrsize.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class RankingService {


    private final UserRepository userRepository;

    // ✅ 누적 승리 랭킹 조회 (네이티브 쿼리 적용)
    public List<UserRankingDTO> getMultiWinRanking() {
        List<Object[]> results = userRepository.findAllOrderByMultiWin();
        List<UserRankingDTO> rankings = new ArrayList<>();
        int rank = 1;

        for (Object[] row : results) {
            rankings.add(new UserRankingDTO(
                    ((Number) row[0]).longValue(), // user_id
                    (String) row[1], // nickname
                    ((Number) row[2]).intValue(), // multi_win
                    rank++
            ));
        }
        return rankings;
    }

    // ✅ 누적 데미지 랭킹 조회 (네이티브 쿼리 적용)
    public List<DamageRankingDTO> getDamageRanking() {
        List<Object[]> results = userRepository.findAllOrderByDamageSum();
        List<DamageRankingDTO> rankingList = new ArrayList<>();
        int rank = 1;

        for (Object[] row : results) {
            rankingList.add(new DamageRankingDTO(
                    ((Number) row[0]).longValue(), // user_id
                    (String) row[1], // nickname
                    ((Number) row[2]).floatValue(), // damage_sum
                    rank++
            ));
        }
        return rankingList;
    }
}

