package com.ssafy.xrsize.repository;

import com.ssafy.xrsize.entity.Guild;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface GuildRepository extends JpaRepository<Guild, Long> {
    // 길드 pk로 조회
    Optional<Guild> findById(Long id);

    // 길드 이름으로 검색 (unique 컬럼이므로 Optional 반환)
    Optional<Guild> findByName(String name);
    
    // 길드 이름 존재 여부 확인
    boolean existsByName(String name);

    List<Guild> findByCurrentMembersLessThan(Integer memberCount);
}