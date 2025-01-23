package com.ssafy.xrsize.exception;

import lombok.Getter;

@Getter
public class XRSizeCustomException extends RuntimeException{

    /**
     * enum은 new로 객체생성 필요 x
     * XRSizeErrorCode enum에 정의된 errorcode에 대한 message, code, status 사용
     */
    private final XRSizeErrorCode errorCode;

    public XRSizeCustomException(XRSizeErrorCode errorCode) {
        super(errorCode.getMessage());
        this.errorCode = errorCode;
    }

}
