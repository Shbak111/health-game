package com.ssafy.xrsize.repository;

import com.ssafy.xrsize.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;

//누적 승리 랭킹
@Repository
public interface MultiWinRankingRepository extends JpaRepository<User,Long> {

    //네이티브 쿼리를 활용하여 멀티플레이 승수 랭킹을 조회한다.
    @Query(value= "SELECT * FROM user ORDER BY multi_win DESC LIMIT 50", nativeQuery = true)
    List<User> findTop50ByMultiWin();

}
