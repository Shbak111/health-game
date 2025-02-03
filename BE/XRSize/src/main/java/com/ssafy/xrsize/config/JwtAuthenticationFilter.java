package com.ssafy.xrsize.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;
import java.io.IOException;


public class JwtAuthenticationFilter extends OncePerRequestFilter {
    
    private final JwtTokenProvider jwtTokenProvider;
    private static final Logger logger = LoggerFactory.getLogger(JwtAuthenticationFilter.class);

    public JwtAuthenticationFilter(JwtTokenProvider jwtTokenProvider) {
        this.jwtTokenProvider = jwtTokenProvider;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain) 
            throws IOException, ServletException {
        try {
            String token = jwtTokenProvider.resolveToken(request);
            logger.debug("Resolved token: {}", token);
            
            if (token != null) {
                // 토큰 검증
                if (!jwtTokenProvider.validateToken(token)) {
                    logger.error("Invalid JWT token: {}", token);
                    response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                    response.getWriter().write("Invalid token");
                    return;
                }
                
                // 토큰 만료 확인
                if (jwtTokenProvider.isTokenExpired(token)) {
                    logger.error("Expired JWT token: {}", token);
                    response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                    response.getWriter().write("Token has expired");
                    return;
                }
                
                Authentication authentication = jwtTokenProvider.getAuthentication(token);
                SecurityContextHolder.getContext().setAuthentication(authentication);
            } else {
                logger.debug("No token found in request");
            }
            chain.doFilter(request, response);
            
        } catch (Exception e) {
            logger.error("JWT Authentication failed: {}", e.getMessage());
            logger.error("Stack trace:", e);
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            response.getWriter().write("Authentication failed: " + e.getMessage());
        }
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getServletPath();
        
        // 인증이 필요없는 경로만 필터에서 제외
        return path.equals("/user") ||  // POST /user (회원가입)
               path.equals("/user/session") && request.getMethod().equals("POST") ||  // POST /user/session (로그인)
               path.equals("/user/signup/{loginId}") ||  // GET /user/signup/{loginId} (ID 중복 체크)
               path.startsWith("/user/signup/");  // ID 중복 체크
    }
}
