package com.ssafy.xrsize.service.user;

import com.ssafy.xrsize.dto.user.SignUpReqDto;
import com.ssafy.xrsize.dto.user.LoginReqDto;
import com.ssafy.xrsize.dto.user.LoginResDto;
import com.ssafy.xrsize.dto.user.JwtTokenDto;
import com.ssafy.xrsize.dto.user.SignUpResDto;
import com.ssafy.xrsize.dto.user.UserUpdateReqDto;
import com.ssafy.xrsize.dto.user.UserInfoResDto;
import com.ssafy.xrsize.dto.user.CheckIdResDto;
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
    UserInfoResDto getUserInfo(String loginId) throws Exception;
    CheckIdResDto checkLoginIdDuplicate(String loginId) throws Exception;
}
