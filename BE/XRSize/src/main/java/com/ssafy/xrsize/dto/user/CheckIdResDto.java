package com.ssafy.xrsize.dto.user;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class CheckIdResDto {
    private String message;

    public static CheckIdResDto of() {
        return CheckIdResDto.builder()
                .message("사용 가능한 아이디입니다.")
                .build();
    }
} 