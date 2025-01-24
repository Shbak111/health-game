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
}