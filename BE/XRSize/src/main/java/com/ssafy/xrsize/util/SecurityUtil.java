package com.ssafy.xrsize.util;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import com.ssafy.xrsize.exception.XRSizeCustomException;
import com.ssafy.xrsize.exception.XRSizeErrorCode;

public class SecurityUtil {
    public static String getLoginUserId() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || authentication.getPrincipal() == null) {
            throw new XRSizeCustomException(XRSizeErrorCode.INVALID_TOKEN);
        }
        
        // 디버깅을 위한 로그 추가
        System.out.println("Principal type: " + authentication.getPrincipal().getClass());
        System.out.println("Principal value: " + authentication.getPrincipal());
        
        // Principal이 UserDetails 타입인 경우
        if (authentication.getPrincipal() instanceof UserDetails) {
            return ((UserDetails) authentication.getPrincipal()).getUsername();
        }
        // Principal이 String 타입인 경우
        else if (authentication.getPrincipal() instanceof String) {
            return (String) authentication.getPrincipal();
        }
        // 다른 타입인 경우 toString()으로 시도
        return authentication.getPrincipal().toString();
    }
}
