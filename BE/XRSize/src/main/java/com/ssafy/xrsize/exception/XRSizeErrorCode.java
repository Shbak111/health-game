package com.ssafy.xrsize.exception;

import lombok.AllArgsConstructor;
import lombok.Getter;

/**
 * 커스텀 에러코드를 위한 enum
 */

@Getter
@AllArgsConstructor
public enum XRSizeErrorCode {

    // 원하는 커스텀 에러코드를 추가하면 됌.
    INVALID_LOGIN_VALUE(400, "C001", "잘못된 로그인 정보입니다.");

    private final int status;
    private final String code;
    private final String message;
}
