package com.ssafy.xrsize.config;

import org.springframework.stereotype.Component;
import org.springframework.beans.factory.annotation.Value;
import lombok.RequiredArgsConstructor;
import java.util.*;
import jakarta.annotation.PostConstruct;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.core.Authentication;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import com.ssafy.xrsize.repository.UserRepository;
import com.ssafy.xrsize.entity.User;
import org.springframework.security.core.userdetails.UserDetails;
import com.ssafy.xrsize.exception.XRSizeCustomException;
import com.ssafy.xrsize.exception.XRSizeErrorCode;

@RequiredArgsConstructor
@Component
public class JwtTokenProvider {

    @Value("${jwt.secret}")
    private String secretKey;

    @Value("${jwt.access-token-validity-in-seconds}")
    private long accessTokenValidTime;

    @Value("${jwt.refresh-token-validity-in-seconds}")
    private long refreshTokenValidTime;

    private final UserRepository userRepository;

    private final Logger logger = LoggerFactory.getLogger(JwtTokenProvider.class);

    // 객체 초기화, secretKey를 Base64로 인코딩
    @PostConstruct
    protected void init() {
        logger.info("[init] JwtTokenProvider :Start init secretKey");
        System.out.println(secretKey);
        secretKey = Base64.getEncoder().encodeToString(secretKey.getBytes());
    }

    // JWT 토큰 생성
    public String createAccessToken(String loginId) {
        Date now = new Date();
        
        return Jwts.builder()
                .header().add("typ", "JWT")
                .and()
                .subject(loginId)
                .issuedAt(now)
                .expiration(new Date(now.getTime() + accessTokenValidTime * 1000))
                .signWith(Keys.hmacShaKeyFor(secretKey.getBytes()))
                .compact();
    }

    public String createRefreshToken(String loginId) {
        Date now = new Date();
        
        return Jwts.builder()
                .header().add("typ", "JWT")
                .and()
                .subject(loginId)
                .issuedAt(now)
                .expiration(new Date(now.getTime() + refreshTokenValidTime * 1000))
                .signWith(Keys.hmacShaKeyFor(secretKey.getBytes()))
                .compact();
    }

    public String getLoginIdFromRefreshToken(String refreshToken) {
        return Jwts.parser()
                .verifyWith(Keys.hmacShaKeyFor(secretKey.getBytes()))
                .build()
                .parseSignedClaims(refreshToken)
                .getPayload()
                .getSubject();
    }

    // JWT 토큰에서 인증 정보 조회
    public Authentication getAuthentication(String token) {
        String loginId = getUserPk(token);
        User userEntity = userRepository.findByLoginId(loginId)
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."));

        UserDetails userDetails = new UserDetailsImpl(userEntity);

        return new UsernamePasswordAuthenticationToken(userDetails, "", userDetails.getAuthorities());
    }

    // 토큰에서 회원 정보 추출
    public String getUserPk(String token) {
        try {
            if (token != null && token.startsWith("Bearer ")) {
                token = token.substring(7);
            }
            
            return Jwts.parser()
                    .verifyWith(Keys.hmacShaKeyFor(secretKey.getBytes()))
                    .build()
                    .parseSignedClaims(token)
                    .getPayload()
                    .getSubject();
        } catch (Exception e) {
            logger.error("Failed to get user information from token: {}", e.getMessage());
            throw new XRSizeCustomException(XRSizeErrorCode.INVALID_TOKEN);
        }
    }

    // Request의 Header에서 token 값을 가져옴
    public String resolveToken(HttpServletRequest request) {
        String bearerToken = request.getHeader("Authorization");
        if (bearerToken != null && bearerToken.startsWith("Bearer ")) {
            return bearerToken.substring(7);
        }
        return null;
    }

    // 토큰의 유효성 + 만료일자 확인
    public boolean validateToken(String jwtToken) {
        try {
            // 토큰 파싱 시도
            Jwts.parser()
                .verifyWith(Keys.hmacShaKeyFor(secretKey.getBytes()))
                .build()
                .parseSignedClaims(jwtToken);
            return true;
        } catch (Exception e) {
            // 구체적인 예외 로깅
            logger.error("Token validation failed: {}", e.getMessage());
            return false;
        }
    }

    public long getRefreshTokenValidTime() {
        return refreshTokenValidTime;
    }

    // 토큰 만료 확인
    public boolean isTokenExpired(String token) {
        try {
            var claims = Jwts.parser()
                    .verifyWith(Keys.hmacShaKeyFor(secretKey.getBytes()))
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();
            
            // 현재 시간과 만료 시간 비교
            Date now = new Date();
            Date expiration = claims.getExpiration();
            
            logger.debug("Token expiration: {}, Current time: {}", expiration, now);
            
            return expiration.before(now);
        } catch (Exception e) {
            logger.error("Token expiration check failed: {}", e.getMessage());
            return true;
        }
    }

    // Access Token 재발급
    public String reissueAccessToken(String refreshToken) {
        // Refresh Token 검증
        if (!validateToken(refreshToken) || isTokenExpired(refreshToken)) {
            throw new IllegalArgumentException("Invalid or expired refresh token");
        }
        
        // Refresh Token에서 loginId 추출
        String loginId = getLoginIdFromRefreshToken(refreshToken);
        
        // DB에 저장된 Refresh Token과 비교 로직이 필요합니다
        User user = userRepository.findByLoginId(loginId)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
                
        if (!refreshToken.equals(user.getRefreshToken())) {
            throw new IllegalArgumentException("Refresh token does not match");
        }
        
        // Refresh Token이 만료되었다면 DB에서도 제거
        if (isTokenExpired(refreshToken)) {
            user.updateRefreshToken(null);
            userRepository.save(user);
            throw new IllegalArgumentException("Refresh token has expired");
        }
        
        // 새로운 Access Token 발급
        return createAccessToken(loginId);
    }
}
