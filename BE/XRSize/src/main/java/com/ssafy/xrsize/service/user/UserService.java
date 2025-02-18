package com.ssafy.xrsize.service.user;

import com.ssafy.xrsize.dto.user.SignUpReqDto;
import com.ssafy.xrsize.dto.user.LoginReqDto;
import com.ssafy.xrsize.dto.user.LoginResDto;
import com.ssafy.xrsize.dto.user.JwtTokenDto;
import com.ssafy.xrsize.dto.user.SignUpResDto;
import com.ssafy.xrsize.dto.user.UserUpdateReqDto;
import com.ssafy.xrsize.dto.user.UserInfoResDto;
import com.ssafy.xrsize.dto.user.CheckIdResDto;
import com.ssafy.xrsize.dto.user.CheckNicknameResDto;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

public interface UserService {
    // 회원가입
    public SignUpResDto signup(SignUpReqDto signUpReqDto) throws Exception;
    // 로그인
    LoginResDto login(LoginReqDto loginReqDto, HttpServletResponse response) throws Exception;
    // 토큰 생성
    JwtTokenDto createToken(LoginResDto loginResDto);
    // 토큰 재발급
    String refreshAccessToken(HttpServletRequest request) throws Exception;
    // 로그아웃
    void logout(HttpServletRequest request, HttpServletResponse response) throws Exception;
    // 회원 탈퇴
    void deleteUser(String loginId) throws Exception;
    // 회원 정보 수정
    void updateUser(String loginId, UserUpdateReqDto userUpdateReqDto) throws Exception;
    // 회원 정보 조회
    UserInfoResDto getUserInfo(String loginId) throws Exception;
    // 닉네임 조회
    UserInfoResDto getUserInfoByNickname(String nickname) throws Exception;
    // 아이디 중복 체크
    CheckIdResDto checkLoginIdDuplicate(String loginId) throws Exception;
    // 닉네임 중복 체크
    CheckNicknameResDto checkNicknameDuplicate(String nickname) throws Exception;
    // max_diff 업데이트
    void updateMaxDifficulty(int userId, int currentGameDiffId);
    // 멀티 승리 반영
    public void updateWin(int userId, float acc);
    // 멀티 패배 반영
    public void updateLose(int userId, float acc);
}
