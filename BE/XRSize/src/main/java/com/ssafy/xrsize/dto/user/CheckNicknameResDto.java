package com.ssafy.xrsize.dto.user;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class CheckNicknameResDto {
    private String message;

    public static CheckNicknameResDto of() {
        return CheckNicknameResDto.builder()
                .message("사용 가능한 닉네임입니다.")
                .build();
    }
} 