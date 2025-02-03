package com.ssafy.xrsize.dto.user;

import com.ssafy.xrsize.entity.User;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
@AllArgsConstructor
public class SignUpResDto {
    private Integer id;
    private String loginId;
    private String nickname;
    private Integer characterImg;
    
    public static SignUpResDto from(User user) {
        return SignUpResDto.builder()
                .id(user.getId())
                .loginId(user.getLoginId())
                .nickname(user.getNickname())
                .characterImg(user.getCharacterImg())
                .build();
    }
} 