package com.ssafy.xrsize.dto.user;

import lombok.*;
import java.io.Serializable;

@Builder
@Getter
@NoArgsConstructor
@AllArgsConstructor
public class LoginResDto implements Serializable {
    
    private Integer id;
    private String loginId;
    private String nickname;
    private String accessToken;

}

