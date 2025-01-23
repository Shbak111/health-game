package com.ssafy.xrsize.service;

import com.ssafy.xrsize.dto.SignUpReqDto;
import com.ssafy.xrsize.dto.LoginReqDto;
import com.ssafy.xrsize.dto.LoginResDto;
import com.ssafy.xrsize.dto.JwtTokenDto;

public interface UserService {
    public Long signup(SignUpReqDto signUpReqDto) throws Exception;
    LoginResDto login(LoginReqDto loginReqDto) throws Exception;
    JwtTokenDto createToken(LoginResDto loginResDto);
}
