package com.ssafy.xrsize.dto;

import lombok.Builder;
import lombok.Getter;
import com.ssafy.xrsize.exception.XRSizeErrorCode;

@Getter
@Builder
public class ErrorResponse {
    private final int status;
    private final String code;
    private final String message;
    
    public static ErrorResponse of(XRSizeErrorCode errorCode) {
        return ErrorResponse.builder()
                .status(errorCode.getStatus())
                .code(errorCode.getCode())
                .message(errorCode.getMessage())
                .build();
    }
}
