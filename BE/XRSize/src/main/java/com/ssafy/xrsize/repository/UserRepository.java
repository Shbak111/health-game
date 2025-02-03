package com.ssafy.xrsize.repository;

import com.ssafy.xrsize.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.*;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    // 로그인 아이디로 조회
    Optional<User> findByLoginId(String loginId);
    // 닉네임으로 조회
    Optional<User> findByNickname(String nickname);
}
