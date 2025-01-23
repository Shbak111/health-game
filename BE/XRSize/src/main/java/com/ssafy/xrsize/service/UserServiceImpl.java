package com.ssafy.xrsize.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import lombok.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import com.ssafy.xrsize.dto.SignUpReqDto;
import com.ssafy.xrsize.entity.User;
import com.ssafy.xrsize.repository.UserRepository;
import com.ssafy.xrsize.dto.LoginReqDto;
import com.ssafy.xrsize.dto.JwtTokenDto;
import com.ssafy.xrsize.config.JwtTokenProvider;
import com.ssafy.xrsize.dto.LoginResDto;

@RequiredArgsConstructor
@Transactional(readOnly = true)
@Service
public class UserServiceImpl implements UserService {

    private final UserRepository userRepository;
    private final BCryptPasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;

    @Transactional
    @Override
    public Long signup(SignUpReqDto signUpReqDto) throws Exception {
        if(userRepository.findByLoginId(signUpReqDto.getLoginId()).isPresent()) {
            throw new Exception("이미 존재하는 사용자입니다.");
        }

        if(!signUpReqDto.getPassword().equals(signUpReqDto.getCheckPassword())) {
            throw new Exception("비밀번호가 일치하지 않습니다.");
        }

        signUpReqDto.setPassword(passwordEncoder.encode(signUpReqDto.getPassword()));
        
        User user = userRepository.save(signUpReqDto.toEntity());
        return user.getId();
    }

    @Transactional
    @Override
    public LoginResDto login(LoginReqDto loginReqDto) throws Exception {
        User user = userRepository.findByLoginId(loginReqDto.getLoginId())
            .orElseThrow(() -> new Exception("존재하지 않는 사용자입니다."));

        if (!passwordEncoder.matches(loginReqDto.getPassword(), user.getPassword())) {
            throw new Exception("비밀번호가 일치하지 않습니다.");
        }

        // LoginResDto로 변환하여 반환
        return LoginResDto.builder()
                .id(user.getId())
                .loginId(user.getLoginId())
                .nickname(user.getNickname())
                .build();
    }

    @Override
    public JwtTokenDto createToken(LoginResDto loginResDto) {
        // JWT 토큰 생성 로직 구현
        return JwtTokenDto.builder()
                .accessToken(jwtTokenProvider.createToken(loginResDto.getLoginId()))
                .refreshToken(jwtTokenProvider.createRefreshToken(loginResDto.getLoginId()))
                .build();
    }
}
