package com.ssafy.xrsize.repository;

import com.ssafy.xrsize.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface  DamageRankRepository extends JpaRepository<User, Long> { // ✅ User 엔티티를 참조해야 함

    @Query(value = "SELECT id, nickname, damage_sum FROM users ORDER BY damage_sum DESC", nativeQuery = true)
    List<Object[]> findAllOrderByDamageSum();
}
