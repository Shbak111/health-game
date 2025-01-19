package com.ssafy.xrsize.exception;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;

@ControllerAdvice
public class GlobalExceptionHandler {

    /**
     * 글로벌 exception handler
     * 핸들하고자 하는 에러에 대한 핸들링 코드를 작성하면 됨
     */

    @ExceptionHandler(XRSizeCustomException.class)
    public ResponseEntity<?> handleXRSizeCustomException(XRSizeCustomException ex) {
        XRSizeErrorCode errorCode = ex.getErrorCode();

        return ResponseEntity.status(errorCode.getStatus()).body(errorCode.getStatus() + " " + errorCode.getMessage());
    }

}
