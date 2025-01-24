package com.ssafy.xrsize.exception;

import org.springframework.http.ResponseEntity;
import com.ssafy.xrsize.dto.ErrorResponse;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import jakarta.validation.ValidationException;

@ControllerAdvice
public class GlobalExceptionHandler {

    /**
     * 글로벌 exception handler
     * 핸들하고자 하는 에러에 대한 핸들링 코드를 작성하면 됨
     */

    // 커스텀 예외 처리
    @ExceptionHandler(XRSizeCustomException.class)
    public ResponseEntity<ErrorResponse> handleXRSizeCustomException(XRSizeCustomException ex) {
        XRSizeErrorCode errorCode = ex.getErrorCode();
        ErrorResponse response = ErrorResponse.of(errorCode);
        return ResponseEntity.status(errorCode.getStatus()).body(response);
    }

    // 인증 관련 예외 처리
    @ExceptionHandler({BadCredentialsException.class, UsernameNotFoundException.class})
    public ResponseEntity<ErrorResponse> handleAuthenticationException(Exception ex) {
        XRSizeErrorCode errorCode = XRSizeErrorCode.INVALID_LOGIN_VALUE;
        ErrorResponse response = ErrorResponse.of(errorCode);
        return ResponseEntity.status(errorCode.getStatus()).body(response);
    }

    // JWT 토큰 관련 예외 처리
    @ExceptionHandler({ExpiredJwtException.class, JwtException.class})
    public ResponseEntity<ErrorResponse> handleJwtException(Exception ex) {
        XRSizeErrorCode errorCode = XRSizeErrorCode.INVALID_REFRESH_TOKEN;
        if (ex instanceof ExpiredJwtException) {
            errorCode = XRSizeErrorCode.REFRESH_TOKEN_NOT_FOUND;
        }
        ErrorResponse response = ErrorResponse.of(errorCode);
        return ResponseEntity.status(errorCode.getStatus()).body(response);
    }

    // 요청 데이터 검증 실패 예외 처리
    @ExceptionHandler({MethodArgumentNotValidException.class, ValidationException.class})
    public ResponseEntity<ErrorResponse> handleValidationException(Exception ex) {
        ErrorResponse response = ErrorResponse.builder()
                .status(400)
                .code("V001")
                .message("잘못된 요청 데이터입니다.")
                .build();
        return ResponseEntity.status(400).body(response);
    }

    // 기타 예외 처리
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponse> handleException(Exception ex) {
        ErrorResponse response = ErrorResponse.of(XRSizeErrorCode.INTERNAL_SERVER_ERROR);
        return ResponseEntity.status(500).body(response);
    }

}
