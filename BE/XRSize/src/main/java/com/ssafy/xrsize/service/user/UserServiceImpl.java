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
import com.ssafy.xrsize.dto.user.UserUpdateReqDto;
import com.ssafy.xrsize.dto.user.UserInfoResDto;
import com.ssafy.xrsize.dto.user.CheckIdResDto;
import com.ssafy.xrsize.dto.user.CheckNicknameResDto;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import com.ssafy.xrsize.entity.Difficulty;
import com.ssafy.xrsize.repository.DifficultyRepository;

@RequiredArgsConstructor
@Transactional(readOnly = true)
@Service
public class UserServiceImpl implements UserService {
    // 있는 기능들
    // 1. 회원가입
    // 2. 로그인
    // 3. 토큰 재발급
    // 4. 토큰 생성
    // 5. 로그아웃
    // 6. 회원 탈퇴
    // 7. 회원 정보 수정    
    // 8. 회원 정보 조회
    // 9. 아이디 중복 체크
    // 10. 닉네임 중복 체크

    private final UserRepository userRepository;
    private final BCryptPasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final DifficultyRepository difficultyRepository;
    private static final Logger logger = LoggerFactory.getLogger(UserServiceImpl.class);

    // 회원가입
    @Transactional
    @Override
    public SignUpResDto signup(SignUpReqDto signUpReqDto) {
        System.out.println("회원가입 시도 : " + signUpReqDto.toString());
        try {
            // 아이디 중복 체크
            if(userRepository.findByLoginId(signUpReqDto.getLoginId()).isPresent()) {
                throw new XRSizeCustomException(XRSizeErrorCode.DUPLICATE_USER);
            }

            // 비밀번호 확인
            if(!signUpReqDto.getPassword().equals(signUpReqDto.getCheckPassword())) {
                throw new XRSizeCustomException(XRSizeErrorCode.PASSWORD_NOT_MATCH);
            }

            // 닉네임 중복 체크
            if(userRepository.findByNickname(signUpReqDto.getNickname()).isPresent()) {
                throw new XRSizeCustomException(XRSizeErrorCode.DUPLICATE_NICKNAME);
            }

            // 아이디 null 체크
            if(signUpReqDto.getLoginId() == null) {
                throw new XRSizeCustomException(XRSizeErrorCode.ID_NOT_FOUND);
            }

            // 닉네임 null 체크
            if(signUpReqDto.getNickname() == null) {
                throw new XRSizeCustomException(XRSizeErrorCode.NICKNAME_NOT_FOUND);
            }

            // 비밀번호 null 체크
            if(signUpReqDto.getPassword() == null) {
                throw new XRSizeCustomException(XRSizeErrorCode.PASSWORD_NOT_FOUND);
            } 

            // 캐릭터 이미지 조회
            if(signUpReqDto.getCharacterImg() == null) {
                throw new XRSizeCustomException(XRSizeErrorCode.CHARACTER_NOT_FOUND);
            }

            // 기본 난이도(EASY) 설정
            Difficulty easyDifficulty = difficultyRepository.findByName("EASY");
            if (easyDifficulty == null) {
                throw new XRSizeCustomException(XRSizeErrorCode.DIFFICULTY_NOT_FOUND);
            }

            // 비밀번호 암호화
            signUpReqDto.setPassword(passwordEncoder.encode(signUpReqDto.getPassword()));
            
            // User 엔티티 생성 시 기본 난이도 설정
            User user = signUpReqDto.toEntity();
            user.setMaxDiff(easyDifficulty);
            
            User savedUser = userRepository.save(user);
            System.out.println("회원가입 성공 : " + savedUser.getLoginId());
            return SignUpResDto.from(savedUser);
        } catch (Exception e) {
            System.out.println("회원가입 실패 : " + e.getMessage());
            throw e;
        }
    }

    // 로그인
    @Transactional
    @Override
    public LoginResDto login(LoginReqDto loginReqDto, HttpServletResponse response) {
        System.out.println("로그인 시도 : " + loginReqDto.toString());
        try {
            // 1. 로그인 ID로 사용자 찾기
            User user = userRepository.findByLoginId(loginReqDto.getLoginId())
                .orElseThrow(() -> new XRSizeCustomException(XRSizeErrorCode.USER_NOT_FOUND));

            // 2. 비밀번호 확인
            if (!passwordEncoder.matches(loginReqDto.getPassword(), user.getPassword())) {
                throw new XRSizeCustomException(XRSizeErrorCode.PASSWORD_NOT_MATCH);
            }

            // 3. 토큰 생성
            String accessToken = jwtTokenProvider.createAccessToken(user.getLoginId());
            String refreshToken = jwtTokenProvider.createRefreshToken(user.getLoginId());
            
            // 4. Refresh 토큰 저장
            user.setRefreshToken(refreshToken);
            userRepository.save(user);

            // 5. Refresh 토큰을 쿠키에 저장
            Cookie refreshTokenCookie = new Cookie("refreshToken", refreshToken);
            refreshTokenCookie.setHttpOnly(true);
            refreshTokenCookie.setSecure(false);
            refreshTokenCookie.setPath("/");
            refreshTokenCookie.setDomain("localhost");
            refreshTokenCookie.setMaxAge((int) jwtTokenProvider.getRefreshTokenValidTime());
            response.addCookie(refreshTokenCookie);

            System.out.println("로그인 성공 : " + user.getLoginId());
            return LoginResDto.builder()
                    .id(user.getId())
                    .loginId(user.getLoginId())
                    .nickname(user.getNickname())
                    .accessToken(accessToken)
                    .build();
        } catch (Exception e) {
            System.out.println("로그인 실패 : " + e.getMessage());
            throw e;
        }
    }

    // 토큰 재발급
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

    // 토큰 생성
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
        System.out.println("로그아웃 시도 : " + request.getHeader("Authorization"));
        try {
            // 토큰 유효성 검사
            String token = request.getHeader("Authorization");
            if (token == null || !token.startsWith("Bearer ")) {
                throw new XRSizeCustomException(XRSizeErrorCode.INVALID_TOKEN);
            }
            token = token.substring(7);  // "Bearer " 제거

            if (!jwtTokenProvider.validateToken(token)) {
                throw new XRSizeCustomException(XRSizeErrorCode.INVALID_TOKEN);
            }

            // 현재 인증된 사용자 정보 가져오기
            String loginId = jwtTokenProvider.getUsername(token);
            User user = userRepository.findByLoginId(loginId)
                .orElseThrow(() -> new XRSizeCustomException(XRSizeErrorCode.USER_NOT_FOUND));

            // 리프레시 토큰 쿠키 삭제
            Cookie cookie = new Cookie("refreshToken", null);
            cookie.setHttpOnly(true);
            cookie.setSecure(false);
            cookie.setPath("/");
            cookie.setMaxAge(0);
            response.addCookie(cookie);

            // DB에서 리프레시 토큰 제거
            user.setRefreshToken(null);
            userRepository.save(user);

            System.out.println("로그아웃 성공 : " + loginId);
        } catch (XRSizeCustomException e) {
            throw e;
        } catch (Exception e) {
            logger.error("Logout failed: ", e);
            throw new XRSizeCustomException(XRSizeErrorCode.INTERNAL_SERVER_ERROR);
        }
    }

    // 회원 탈퇴
    @Transactional
    @Override
    public void deleteUser(String loginId) throws Exception {
        System.out.println("회원 탈퇴 시도 : " + loginId);
        try {
            User user = userRepository.findByLoginId(loginId)
                .orElseThrow(() -> new XRSizeCustomException(XRSizeErrorCode.USER_NOT_FOUND));
            userRepository.delete(user);
            System.out.println("회원 탈퇴 성공 : " + loginId);
        } catch (Exception e) {
            System.out.println("회원 탈퇴 실패 : " + e.getMessage());
            throw e;
        }
    }

    // 회원 정보 수정
    @Transactional
    @Override
    public void updateUser(String loginId, UserUpdateReqDto userUpdateReqDto) throws Exception {
        System.out.println("회원 정보 수정 시도 : " + loginId + ", " + userUpdateReqDto.toString());
        try {
            User user = userRepository.findByLoginId(loginId)
                .orElseThrow(() -> new XRSizeCustomException(XRSizeErrorCode.USER_NOT_FOUND));

            boolean isChanged = false; // 변경 여부를 추적하는 플래그

            // 닉네임 변경 요청이 있을 경우
            if (userUpdateReqDto.getNickname() != null && !userUpdateReqDto.getNickname().isEmpty()) {
                // 닉네임 길이 검증 (2~10자)
                if (userUpdateReqDto.getNickname().length() < 2 || userUpdateReqDto.getNickname().length() > 10) {
                    throw new XRSizeCustomException(XRSizeErrorCode.INVALID_NICKNAME_LENGTH);
                }
                if (!user.getNickname().equals(userUpdateReqDto.getNickname())) {
                    if (userRepository.findByNickname(userUpdateReqDto.getNickname()).isPresent()) {
                        throw new XRSizeCustomException(XRSizeErrorCode.DUPLICATE_NICKNAME);
                    }
                    user.setNickname(userUpdateReqDto.getNickname());
                    isChanged = true;
                }
            }

            // 비밀번호 변경 요청이 있을 경우
            if (userUpdateReqDto.getPassword() != null && !userUpdateReqDto.getPassword().isEmpty()) {
                // 비밀번호 형식 검증 (영문, 숫자, 특수문자 포함 8~16자)
                if (!userUpdateReqDto.getPassword().matches("^(?=.*[A-Za-z])(?=.*\\d)(?=.*[@$!%*#?&])[A-Za-z\\d@$!%*#?&]{8,16}$")) {
                    throw new XRSizeCustomException(XRSizeErrorCode.INVALID_PASSWORD_FORMAT);
                }
                if (!userUpdateReqDto.getPassword().equals(userUpdateReqDto.getCheckPassword())) {
                    throw new XRSizeCustomException(XRSizeErrorCode.PASSWORD_NOT_MATCH);
                }
                String encodedPassword = passwordEncoder.encode(userUpdateReqDto.getPassword());
                if (!user.getPassword().equals(encodedPassword)) {
                    user.setPassword(encodedPassword);
                    isChanged = true;
                }
            }

            // 캐릭터 이미지 변경 요청이 있을 경우
            if (userUpdateReqDto.getCharacterImg() != null) {
                if (!user.getCharacterImg().equals(userUpdateReqDto.getCharacterImg())) {
                    user.setCharacterImg(userUpdateReqDto.getCharacterImg());
                    isChanged = true;
                }
            }

            // 아무 변경사항이 없는 경우
            if (!isChanged) {
                throw new XRSizeCustomException(XRSizeErrorCode.NO_CHANGES_MADE);
            }

            userRepository.save(user);
            System.out.println("회원 정보 수정 성공 : " + loginId);
        } catch (Exception e) {
            System.out.println("회원 정보 수정 실패 : " + e.getMessage());
            throw e;
        }
    }

    // 회원 정보 조회

    // 티어 결정 메서드 추가
    private String determineTier(int multiPoint) {
        if (multiPoint >= 1000) return "/tier/tierDiamond.png";
        if (multiPoint >= 600) return "/tier/tierGold.png";
        if (multiPoint >= 300) return "/tier/tierSilver.png";
        if (multiPoint >= 0) return "/tier/tierBronze.png";
        return "/tier/tierBronze.png";
    }

    @Override
    public UserInfoResDto getUserInfo(String loginId) throws Exception {
        System.out.println("회원 정보 조회 시도 : " + loginId);
        try {
            User user = userRepository.findByLoginIdWithDifficulty(loginId)
                .orElseThrow(() -> new XRSizeCustomException(XRSizeErrorCode.USER_NOT_FOUND));
            
            UserInfoResDto userInfo = UserInfoResDto.from(user);
            userInfo.setTier(determineTier(user.getMultiPoint())); // 티어 정보 설정
            
            System.out.println("회원 정보 조회 성공 : " + loginId);
            return userInfo;
        } catch (Exception e) {
            System.out.println("회원 정보 조회 실패 : " + e.getMessage());
            throw e;
        }
    }

    @Override
    public UserInfoResDto getUserInfoByNickname(String nickname) throws Exception {
        try {
            User user = userRepository.findByNickname(nickname)
                .orElseThrow(() -> new XRSizeCustomException(XRSizeErrorCode.USER_NOT_FOUND));
            
            UserInfoResDto userInfo = UserInfoResDto.from(user);
            userInfo.setTier(determineTier(user.getMultiPoint())); // 티어 정보 설정

            System.out.println("닉네임 조회 성공 : " + nickname);
            return userInfo;
        } catch (Exception e) {
            System.out.println("닉네임 조회 실패 : " + e.getMessage());
            throw e;
        }
    }

    // 아이디 중복 체크
    @Override
    public CheckIdResDto checkLoginIdDuplicate(String loginId) throws Exception {
        System.out.println("아이디 중복 체크 시도 : " + loginId);
        try {
            if (userRepository.findByLoginId(loginId).isPresent()) {
                throw new XRSizeCustomException(XRSizeErrorCode.DUPLICATE_USER);
            }
            System.out.println("아이디 중복 체크 성공 : 사용 가능한 아이디");
            return CheckIdResDto.of();
        } catch (Exception e) {
            System.out.println("아이디 중복 체크 실패 : " + e.getMessage());
            throw e;
        }
    }

    // 닉네임 중복 체크
    @Override
    public CheckNicknameResDto checkNicknameDuplicate(String nickname) throws Exception {
        System.out.println("닉네임 중복 체크 시도 : " + nickname);
        try {
            if (userRepository.findByNickname(nickname).isPresent()) {
                throw new XRSizeCustomException(XRSizeErrorCode.DUPLICATE_NICKNAME);
            }
            System.out.println("닉네임 중복 체크 성공 : 사용 가능한 닉네임");
            return CheckNicknameResDto.of();
        } catch (Exception e) {
            System.out.println("닉네임 중복 체크 실패 : " + e.getMessage());
            throw e;
        }
    }

    // 최대 난이도 업데이트
    @Transactional
    public void updateMaxDifficulty(int userId, int currentGameDiffId) {
        User user = userRepository.findById((long) userId)
                .orElseThrow(() -> new RuntimeException("User not found"));

        Difficulty currentMaxDiff = user.getMaxDiff();

        // maxDiff가 현재 게임 난이도보다 높은 경우 업데이트 X
        if (currentMaxDiff.getId() > currentGameDiffId) {
            return;
        }

        // maxDiff가 현재 난이도와 같으면 다음 난이도 가져오기
        Difficulty nextDiff = difficultyRepository.findById(currentGameDiffId + 1)
                .orElse(null);

        if (nextDiff != null) {
            userRepository.updateMaxDiffIfEligible(userId, currentGameDiffId, nextDiff);
        }
    }

    @Transactional
    public void updateWin(int userId, float acc) {
        userRepository.updateWin(userId, acc);
    }

    @Transactional
    public void updateLose(int userId, float acc) {
        userRepository.updateLose(userId, acc);
    }

    
}
