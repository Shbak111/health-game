package com.ssafy.xrsize.dto.user;

import jakarta.validation.constraints.NotBlank;
import lombok.*;


@Data
@Getter
@NoArgsConstructor
@AllArgsConstructor
public class LoginReqDto {
    @NotBlank(message = "아이디는 필수 입력 항목입니다.")
    private String loginId;
    @NotBlank(message = "비밀번호는 필수 입력 항목입니다.")
    private String password;

    @Override
    public String toString() {
        return "LoginId: " + loginId + " (비밀번호는 보안상 생략)";
    }
}

