package com.ssafy.xrsize.controller.user;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.bind.annotation.*;
import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import jakarta.validation.Valid;
import jakarta.servlet.http.HttpServletRequest;

import com.ssafy.xrsize.dto.user.SignUpReqDto;
import com.ssafy.xrsize.dto.user.LoginReqDto;
import com.ssafy.xrsize.dto.user.LoginResDto;
import com.ssafy.xrsize.dto.user.SignUpResDto;
import com.ssafy.xrsize.dto.user.UserUpdateReqDto;
import com.ssafy.xrsize.util.SecurityUtil;
import com.ssafy.xrsize.exception.XRSizeCustomException;
import com.ssafy.xrsize.exception.XRSizeErrorCode;
import com.ssafy.xrsize.service.user.UserService;
import com.ssafy.xrsize.dto.user.UserInfoResDto;
import com.ssafy.xrsize.dto.user.CheckIdResDto;
import com.ssafy.xrsize.dto.user.CheckNicknameResDto;

// 젠킨스 웹훅 관련 수정코드(본 코드에는 영향없어용)

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/user")
public class UserController {

    private final UserService userService;

    // 회원가입
    @PostMapping("")
    @ResponseStatus(HttpStatus.CREATED)
    public SignUpResDto join(@Valid @RequestBody SignUpReqDto signUpReqDto) throws Exception {
        return userService.signup(signUpReqDto);
    }

    // 로그인
    @PostMapping("/session")
    @ResponseStatus(HttpStatus.OK)
    public LoginResDto login(@Valid @RequestBody LoginReqDto loginReqDto, HttpServletResponse response) throws Exception {
        return userService.login(loginReqDto, response);
    }

    // 토큰 재발급
    @PostMapping("/refresh")
    @ResponseStatus(HttpStatus.OK)
    public String refreshAccessToken(HttpServletRequest request) throws Exception {
        return userService.refreshAccessToken(request);
    }

    // 로그아웃
    @DeleteMapping("/session")
    @ResponseStatus(HttpStatus.OK)
    public void logout(HttpServletRequest request, HttpServletResponse response) throws Exception {
        userService.logout(request, response);
    }
    
    // 회원 탈퇴
    @DeleteMapping("/{loginId}")
    @ResponseStatus(HttpStatus.OK)
    public void deleteUser(@PathVariable String loginId) throws Exception {
        String currentLoginId = SecurityUtil.getLoginUserId();
        if (!currentLoginId.equals(loginId)) {
            throw new XRSizeCustomException(XRSizeErrorCode.INVALID_ACCESS);
        }
        userService.deleteUser(loginId);
    }

    // 회원 정보 수정
    @PutMapping("/{loginId}")
    @ResponseStatus(HttpStatus.OK)
    public void updateUser(@PathVariable String loginId, @Valid @RequestBody UserUpdateReqDto userUpdateReqDto) throws Exception {
        // 현재 로그인한 유저 아이디 조회
        String currentLoginId = SecurityUtil.getLoginUserId();
        // 현재 로그인한 유저와 수정하려는 유저가 다를 경우 예외 발생
        if (!currentLoginId.equals(loginId)) {
            throw new XRSizeCustomException(XRSizeErrorCode.INVALID_ACCESS);
        }
        userService.updateUser(loginId, userUpdateReqDto);
    }

    // 회원 정보 조회
    @GetMapping("/{loginId}")
    @ResponseStatus(HttpStatus.OK)
    public UserInfoResDto getUserInfo(@PathVariable String loginId) throws Exception {
        String currentLoginId = SecurityUtil.getLoginUserId();
        if (!currentLoginId.equals(loginId)) {
            throw new XRSizeCustomException(XRSizeErrorCode.INVALID_ACCESS);
        }
        return userService.getUserInfo(loginId);
    }

    // 아이디 중복 체크
    @GetMapping("/signup/{loginId}")
    @ResponseStatus(HttpStatus.OK)
    public CheckIdResDto checkLoginIdDuplicate(@PathVariable String loginId) throws Exception {
        return userService.checkLoginIdDuplicate(loginId);
    }

    // 닉네임 중복 체크
    @GetMapping("/nickname/{nickname}")
    @ResponseStatus(HttpStatus.OK)
    public CheckNicknameResDto checkNicknameDuplicate(@PathVariable String nickname) throws Exception {
        return userService.checkNicknameDuplicate(nickname);
    }
}
