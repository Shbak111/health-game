package com.ssafy.xrsize.service;

import com.ssafy.xrsize.dto.SignUpReqDto;
import com.ssafy.xrsize.dto.LoginReqDto;
import com.ssafy.xrsize.dto.LoginResDto;
import com.ssafy.xrsize.dto.JwtTokenDto;
import com.ssafy.xrsize.dto.SignUpResDto;
import com.ssafy.xrsize.dto.UserUpdateReqDto;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

public interface UserService {
    public SignUpResDto signup(SignUpReqDto signUpReqDto) throws Exception;
    LoginResDto login(LoginReqDto loginReqDto, HttpServletResponse response) throws Exception;
    JwtTokenDto createToken(LoginResDto loginResDto);
    String refreshAccessToken(HttpServletRequest request) throws Exception;
    void logout(HttpServletRequest request, HttpServletResponse response) throws Exception;
    void deleteUser(String loginId) throws Exception;
    void updateUser(String loginId, UserUpdateReqDto userUpdateReqDto) throws Exception;
}
