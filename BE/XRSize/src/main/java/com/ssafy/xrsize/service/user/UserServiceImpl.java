package com.ssafy.xrsize.service.user;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import lombok.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import com.ssafy.xrsize.dto.user.SignUpReqDto;
import com.ssafy.xrsize.entity.User;
import com.ssafy.xrsize.repository.UserRepository;
import com.ssafy.xrsize.dto.user.LoginReqDto;
import com.ssafy.xrsize.dto.user.JwtTokenDto;
import com.ssafy.xrsize.config.JwtTokenProvider;
import com.ssafy.xrsize.dto.user.LoginResDto;
import com.ssafy.xrsize.dto.user.SignUpResDto;

import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.Cookie;
import com.ssafy.xrsize.exception.XRSizeCustomException;
import com.ssafy.xrsize.exception.XRSizeErrorCode;
import com.ssafy.xrsize.util.SecurityUtil;
import com.ssafy.xrsize.dto.user.UserUpdateReqDto;
import com.ssafy.xrsize.dto.user.UserInfoResDto;
import com.ssafy.xrsize.dto.user.CheckIdResDto;

@RequiredArgsConstructor
@Transactional(readOnly = true)
@Service
public class UserServiceImpl implements UserService {

    private final UserRepository userRepository;
    private final BCryptPasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;

    @Transactional
    @Override
    public SignUpResDto signup(SignUpReqDto signUpReqDto) {
        if(userRepository.findByLoginId(signUpReqDto.getLoginId()).isPresent()) {
            throw new XRSizeCustomException(XRSizeErrorCode.DUPLICATE_USER);
        }

        if(!signUpReqDto.getPassword().equals(signUpReqDto.getCheckPassword())) {
            throw new XRSizeCustomException(XRSizeErrorCode.PASSWORD_NOT_MATCH);
        }

        signUpReqDto.setPassword(passwordEncoder.encode(signUpReqDto.getPassword()));
        User savedUser = userRepository.save(signUpReqDto.toEntity());
        return SignUpResDto.from(savedUser);
    }

    @Transactional
    @Override
    public LoginResDto login(LoginReqDto loginReqDto, HttpServletResponse response) {
        // 1. 로그인 ID로 사용자 찾기
        User user = userRepository.findByLoginId(loginReqDto.getLoginId())
            .orElseThrow(() -> new XRSizeCustomException(XRSizeErrorCode.USER_NOT_FOUND));

        // 2. 비밀번호 확인
        if (!passwordEncoder.matches(loginReqDto.getPassword(), user.getPassword())) {
            throw new XRSizeCustomException(XRSizeErrorCode.PASSWORD_NOT_MATCH);
        }

        try {
            // 3. 토큰 생성
            String accessToken = jwtTokenProvider.createAccessToken(user.getLoginId());
            String refreshToken = jwtTokenProvider.createRefreshToken(user.getLoginId());
            
            // 4. Refresh 토큰 저장
            user.setRefreshToken(refreshToken);
            userRepository.save(user);

            // 5. Refresh 토큰을 쿠키에 저장
            Cookie refreshTokenCookie = new Cookie("refreshToken", refreshToken);
            refreshTokenCookie.setHttpOnly(true);
            refreshTokenCookie.setSecure(true);
            refreshTokenCookie.setPath("/");
            refreshTokenCookie.setMaxAge((int) jwtTokenProvider.getRefreshTokenValidTime());
            response.addCookie(refreshTokenCookie);

            // 6. 응답 생성
            return LoginResDto.builder()
                    .id(user.getId().longValue())
                    .loginId(user.getLoginId())
                    .nickname(user.getNickname())
                    .accessToken(accessToken)
                    .build();
                
        } catch (Exception e) {
            throw new XRSizeCustomException(XRSizeErrorCode.INTERNAL_SERVER_ERROR);
        }
    }

    @Transactional
    @Override
    public String refreshAccessToken(HttpServletRequest request) {
        String refreshToken = null;
        if (request.getCookies() != null) {
            for (Cookie cookie : request.getCookies()) {
                if (cookie.getName().equals("refreshToken")) {
                    refreshToken = cookie.getValue();
                    break;
                }
            }
        }

        if (refreshToken == null) {
            throw new XRSizeCustomException(XRSizeErrorCode.REFRESH_TOKEN_NOT_FOUND);
        }

        // DB에서 Refresh Token 유효성 확인
        String loginId = jwtTokenProvider.getLoginIdFromRefreshToken(refreshToken);
        User user = userRepository.findByLoginId(loginId)
            .orElseThrow(() -> new XRSizeCustomException(XRSizeErrorCode.USER_NOT_FOUND));
        
        if (!user.getRefreshToken().equals(refreshToken)) {
            throw new XRSizeCustomException(XRSizeErrorCode.INVALID_REFRESH_TOKEN);
        }
        
        return jwtTokenProvider.createAccessToken(loginId);
    }

    @Override
    public JwtTokenDto createToken(LoginResDto loginResDto) {
        // JWT 토큰 생성 로직 구현
        return JwtTokenDto.builder()
                .accessToken(jwtTokenProvider.createAccessToken(loginResDto.getLoginId()))
                .refreshToken(jwtTokenProvider.createRefreshToken(loginResDto.getLoginId()))
                .build();
    }

    @Transactional
    @Override
    public void logout(HttpServletRequest request, HttpServletResponse response) throws Exception {
        // 리프레시 토큰 쿠키 삭제
        Cookie cookie = new Cookie("refreshToken", null);
        cookie.setMaxAge(0);
        cookie.setPath("/");
        response.addCookie(cookie);

        // DB에서 리프레시 토큰 제거
        String loginId = SecurityUtil.getLoginUserId();
        User user = userRepository.findByLoginId(loginId)
            .orElseThrow(() -> new XRSizeCustomException(XRSizeErrorCode.USER_NOT_FOUND));
        user.updateRefreshToken(null);
        userRepository.save(user);
    }

    @Transactional
    @Override
    public void deleteUser(String loginId) throws Exception {
        User user = userRepository.findByLoginId(loginId)
            .orElseThrow(() -> new XRSizeCustomException(XRSizeErrorCode.USER_NOT_FOUND));
        userRepository.delete(user);
    }

    @Transactional
    @Override
    public void updateUser(String loginId, UserUpdateReqDto userUpdateReqDto) throws Exception {
        User user = userRepository.findByLoginId(loginId)
            .orElseThrow(() -> new XRSizeCustomException(XRSizeErrorCode.USER_NOT_FOUND));

        // 닉네임 변경 시 중복 체크
        if (userUpdateReqDto.getNickname() != null && !user.getNickname().equals(userUpdateReqDto.getNickname())) {
            if (userRepository.findByNickname(userUpdateReqDto.getNickname()).isPresent()) {
                throw new XRSizeCustomException(XRSizeErrorCode.DUPLICATE_NICKNAME);
            }
            user.setNickname(userUpdateReqDto.getNickname());
        }

        // 비밀번호 변경
        if (userUpdateReqDto.getPassword() != null) {
            if (!userUpdateReqDto.getPassword().equals(userUpdateReqDto.getCheckPassword())) {
                throw new XRSizeCustomException(XRSizeErrorCode.PASSWORD_NOT_MATCH);
            }
            user.setPassword(passwordEncoder.encode(userUpdateReqDto.getPassword()));
        }

        // 캐릭터 이미지 변경
        if (userUpdateReqDto.getCharacterImg() != null) {
            user.setCharacterImg(userUpdateReqDto.getCharacterImg());
        }

        userRepository.save(user);
    }

    @Override
    public UserInfoResDto getUserInfo(String loginId) throws Exception {
        User user = userRepository.findByLoginId(loginId)
            .orElseThrow(() -> new XRSizeCustomException(XRSizeErrorCode.USER_NOT_FOUND));
        return UserInfoResDto.from(user);
    }

    @Override
    public CheckIdResDto checkLoginIdDuplicate(String loginId) throws Exception {
        if (userRepository.findByLoginId(loginId).isPresent()) {
            throw new XRSizeCustomException(XRSizeErrorCode.DUPLICATE_USER);
        }
        return CheckIdResDto.of();
    }
}
