package com.ssafy.xrsize.service.user;

import com.ssafy.xrsize.repository.UserRepository;
import com.ssafy.xrsize.entity.User;
import com.ssafy.xrsize.exception.XRSizeCustomException;
import com.ssafy.xrsize.exception.XRSizeErrorCode;

import lombok.RequiredArgsConstructor;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

// 유저 정보 조회 (로그인 시 사용)
@Service
@RequiredArgsConstructor
public class CustomUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    // username은 loginId임 
    @Override
    public UserDetails loadUserByUsername(String loginId) throws UsernameNotFoundException {
        User user = userRepository.findByLoginId(loginId)
                .orElseThrow(() -> new XRSizeCustomException(XRSizeErrorCode.USER_NOT_FOUND));

        return new UserDetailsImpl(user);
    }
}
