package com.ssafy.xrsize.dto.user;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class UserUpdateReqDto {
    private String password;
    private String checkPassword;
    private String nickname;
    private Integer characterImg;
} 