package com.ssafy.xrsize.config;

import org.springframework.stereotype.Component;
import org.springframework.beans.factory.annotation.Value;
import lombok.RequiredArgsConstructor;
import java.util.*;
import jakarta.annotation.PostConstruct;
import java.time.LocalDateTime;
import java.time.ZoneId;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.Claims;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.core.Authentication;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import com.ssafy.xrsize.repository.UserRepository;
import com.ssafy.xrsize.service.user.UserDetailsImpl;
import com.ssafy.xrsize.entity.User;
import org.springframework.security.core.userdetails.UserDetails;
import com.ssafy.xrsize.exception.XRSizeCustomException;
import com.ssafy.xrsize.exception.XRSizeErrorCode;
import com.ssafy.xrsize.service.user.UserDetailsImpl;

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

    // TimeZone 설정 추가
    private final ZoneId seoulZoneId = ZoneId.of("Asia/Seoul");

    // 객체 초기화, secretKey를 Base64로 인코딩
    @PostConstruct
    protected void init() {
        logger.info("[init] JwtTokenProvider initialization");
        logger.info("Access Token Validity: {} seconds", accessTokenValidTime);
        logger.info("Refresh Token Validity: {} seconds", refreshTokenValidTime);
        secretKey = Base64.getEncoder().encodeToString(secretKey.getBytes());
    }

    // JWT 토큰 생성
    public String createAccessToken(String loginId) {
        // 현재 시간을 서울 시간대로 가져옴
        LocalDateTime now = LocalDateTime.now(seoulZoneId);
        LocalDateTime validity = now.plusSeconds(accessTokenValidTime);
        
        // LocalDateTime을 Date로 변환
        Date nowDate = Date.from(now.atZone(seoulZoneId).toInstant());
        Date validityDate = Date.from(validity.atZone(seoulZoneId).toInstant());
        
        logger.info("=== Token Creation Details ===");
        logger.info("Creating token for user: {}", loginId);
        logger.info("Current time: {}", nowDate);
        logger.info("Validity time: {}", validityDate);
        logger.info("Token valid for: {} seconds", accessTokenValidTime);
        
        // 토큰 생성
        // 토큰에 넣은 정보 : 토큰 타입, 토큰 제목, 로그인 아이디, 발급 시간, 만료 시간, 서명
        return Jwts.builder()
                .header().add("typ", "JWT")
                .and()
                .subject(loginId)
                .issuedAt(nowDate)
                .expiration(validityDate)
                .signWith(Keys.hmacShaKeyFor(secretKey.getBytes()))
                .compact();
    }

    public String createRefreshToken(String loginId) {
        Date now = new Date();
        long validityInMilliseconds = refreshTokenValidTime * 1000L; // 초를 밀리초로 변환
        
        logger.debug("Creating refresh token for user: {}", loginId);
        logger.debug("Token validity: {} ms", validityInMilliseconds);
        
        return Jwts.builder()
                .header().add("typ", "JWT")
                .and()
                .subject(loginId)
                .issuedAt(now)
                .expiration(new Date(now.getTime() + validityInMilliseconds))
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
    public boolean validateToken(String token) {
        try {
            if (token != null && token.startsWith("Bearer ")) {
                token = token.substring(7);
            }
            
            // 현재 시간을 서울 시간대로 가져옴
            LocalDateTime now = LocalDateTime.now(seoulZoneId);
            Date nowDate = Date.from(now.atZone(seoulZoneId).toInstant());
            
            var claims = Jwts.parser()
                    .verifyWith(Keys.hmacShaKeyFor(secretKey.getBytes()))
                    .build()
                    .parseSignedClaims(token);
                    
            Date expiration = claims.getPayload().getExpiration();
            Date issuedAt = claims.getPayload().getIssuedAt();
            
            // 디버깅을 위한 상세 로그
            logger.info("=== Token Validation Details ===");
            logger.info("Token issued at: {}", issuedAt);
            logger.info("Token expires at: {}", expiration);
            logger.info("Current time: {}", nowDate);
            logger.info("Time until expiration: {} seconds", 
                (expiration.getTime() - nowDate.getTime()) / 1000);
            
            // 만료 시간이 현재 시간보다 이후인지 확인
            boolean isValid = expiration.after(nowDate);
            logger.info("Is token valid: {}", isValid);
            
            return isValid;
            
        } catch (ExpiredJwtException e) {
            logger.error("Token expired: {}", e.getMessage());
            throw new XRSizeCustomException(XRSizeErrorCode.TOKEN_EXPIRED);
        } catch (Exception e) {
            logger.error("Token validation failed: {}", e.getMessage());
            throw new XRSizeCustomException(XRSizeErrorCode.INVALID_TOKEN);
        }
    }

    public long getRefreshTokenValidTime() {
        return refreshTokenValidTime;
    }

    // 토큰 만료 확인
    public boolean isTokenExpired(String token) {
        try {
            if (token != null && token.startsWith("Bearer ")) {
                token = token.substring(7);
            }
            
            Date now = new Date();
            
            var claims = Jwts.parser()
                    .verifyWith(Keys.hmacShaKeyFor(secretKey.getBytes()))
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();
            
            Date expiration = claims.getExpiration();
            
            // 디버깅을 위한 상세 로그 추가
            logger.debug("Token expiration check - Current time: {}", now);
            logger.debug("Token expiration check - Token expiration: {}", expiration);
            logger.debug("Token expiration check - Time difference (ms): {}", expiration.getTime() - now.getTime());
            logger.debug("Token expiration check - Token subject: {}", claims.getSubject());
            
            boolean isExpired = expiration.before(now);
            logger.debug("Is token expired? {}", isExpired);
            
            return isExpired;
        } catch (Exception e) {
            logger.error("Token expiration check failed: {}", e.getMessage());
            logger.error("Token: {}", token);
            logger.error("Stack trace:", e);
            return true;  // 예외 발생 시 만료된 것으로 처리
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

    /**
     * 토큰에서 사용자 이름(loginId) 추출
     */
    public String getUsername(String token) {
        try {
            Claims claims = Jwts.parser()
                    .verifyWith(Keys.hmacShaKeyFor(secretKey.getBytes()))
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();
            
            return claims.getSubject();
        } catch (Exception e) {
            logger.error("Failed to get username from token", e);
            throw new XRSizeCustomException(XRSizeErrorCode.INVALID_TOKEN);
        }
    }
}
