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

@RestController
@RequiredArgsConstructor
@RequestMapping("/user")
public class UserController {

    private final UserService userService;

    @PostMapping("")
    @ResponseStatus(HttpStatus.CREATED)
    public SignUpResDto join(@Valid @RequestBody SignUpReqDto signUpReqDto) throws Exception {
        return userService.signup(signUpReqDto);
    }

    @PostMapping("/session")
    @ResponseStatus(HttpStatus.OK)
    public LoginResDto login(@Valid @RequestBody LoginReqDto loginReqDto, HttpServletResponse response) throws Exception {
        return userService.login(loginReqDto, response);
    }

    @PostMapping("/refresh")
    @ResponseStatus(HttpStatus.OK)
    public String refreshAccessToken(HttpServletRequest request) throws Exception {
        return userService.refreshAccessToken(request);
    }

    @DeleteMapping("/session")
    @ResponseStatus(HttpStatus.OK)
    public void logout(HttpServletRequest request, HttpServletResponse response) throws Exception {
        userService.logout(request, response);
    }

    @DeleteMapping("/{loginId}")
    @ResponseStatus(HttpStatus.OK)
    public void deleteUser(@PathVariable String loginId) throws Exception {
        String currentLoginId = SecurityUtil.getLoginUserId();
        if (!currentLoginId.equals(loginId)) {
            throw new XRSizeCustomException(XRSizeErrorCode.INVALID_ACCESS);
        }
        userService.deleteUser(loginId);
    }

    @PutMapping("/{loginId}")
    @ResponseStatus(HttpStatus.OK)
    public void updateUser(@PathVariable String loginId, @Valid @RequestBody UserUpdateReqDto userUpdateReqDto) throws Exception {
        String currentLoginId = SecurityUtil.getLoginUserId();
        if (!currentLoginId.equals(loginId)) {
            throw new XRSizeCustomException(XRSizeErrorCode.INVALID_ACCESS);
        }
        userService.updateUser(loginId, userUpdateReqDto);
    }

    @GetMapping("/{loginId}")
    @ResponseStatus(HttpStatus.OK)
    public UserInfoResDto getUserInfo(@PathVariable String loginId) throws Exception {
        String currentLoginId = SecurityUtil.getLoginUserId();
        if (!currentLoginId.equals(loginId)) {
            throw new XRSizeCustomException(XRSizeErrorCode.INVALID_ACCESS);
        }
        return userService.getUserInfo(loginId);
    }

    @GetMapping("/signup/{loginId}")
    @ResponseStatus(HttpStatus.OK)
    public CheckIdResDto checkLoginIdDuplicate(@PathVariable String loginId) throws Exception {
        return userService.checkLoginIdDuplicate(loginId);
    }

    @GetMapping("/nickname/{nickname}")
    @ResponseStatus(HttpStatus.OK)
    public CheckNicknameResDto checkNicknameDuplicate(@PathVariable String nickname) throws Exception {
        return userService.checkNicknameDuplicate(nickname);
    }
}