package com.ssafy.xrsize.controller;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.bind.annotation.*;
import lombok.RequiredArgsConstructor;
import com.ssafy.xrsize.service.UserService;
import org.springframework.http.HttpStatus;
import jakarta.validation.Valid;
import jakarta.servlet.http.HttpServletRequest;

import com.ssafy.xrsize.dto.SignUpReqDto;
import com.ssafy.xrsize.dto.LoginReqDto;
import com.ssafy.xrsize.dto.LoginResDto;
import com.ssafy.xrsize.dto.SignUpResDto;
import com.ssafy.xrsize.dto.UserUpdateReqDto;
import com.ssafy.xrsize.util.SecurityUtil;
import com.ssafy.xrsize.exception.XRSizeCustomException;
import com.ssafy.xrsize.exception.XRSizeErrorCode;
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/user")
public class UserController {

    private final UserService userService;

    @PostMapping("/")
    @ResponseStatus(HttpStatus.CREATED)
    public SignUpResDto join(@Valid @RequestBody SignUpReqDto signUpReqDto) throws Exception {
        return userService.signup(signUpReqDto);
    }

    @PostMapping("/login/")
    @ResponseStatus(HttpStatus.OK)
    public LoginResDto login(@Valid @RequestBody LoginReqDto loginReqDto, HttpServletResponse response) throws Exception {
        return userService.login(loginReqDto, response);
    }

    @PostMapping("/refresh/")
    @ResponseStatus(HttpStatus.OK)
    public String refreshAccessToken(HttpServletRequest request) throws Exception {
        return userService.refreshAccessToken(request);
    }

    @PostMapping("/logout/")
    @ResponseStatus(HttpStatus.OK)
    public void logout(HttpServletRequest request, HttpServletResponse response) throws Exception {
        userService.logout(request, response);
    }

    @DeleteMapping("/{loginId}/")
    @ResponseStatus(HttpStatus.OK)
    public void deleteUser(@PathVariable String loginId) throws Exception {
        String currentLoginId = SecurityUtil.getLoginUserId();
        if (!currentLoginId.equals(loginId)) {
            throw new XRSizeCustomException(XRSizeErrorCode.INVALID_ACCESS);
        }
        userService.deleteUser(loginId);
    }

    @PutMapping("/{loginId}/")
    @ResponseStatus(HttpStatus.OK)
    public void updateUser(@PathVariable String loginId, @Valid @RequestBody UserUpdateReqDto userUpdateReqDto) throws Exception {
        String currentLoginId = SecurityUtil.getLoginUserId();
        if (!currentLoginId.equals(loginId)) {
            throw new XRSizeCustomException(XRSizeErrorCode.INVALID_ACCESS);
        }
        userService.updateUser(loginId, userUpdateReqDto);
    }
}