package com.ssafy.xrsize.dto.user;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Builder;

@Getter
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class JwtTokenDto {
	
	private String accessToken;
	private String refreshToken;
        
}