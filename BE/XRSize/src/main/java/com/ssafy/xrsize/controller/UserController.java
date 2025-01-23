package com.ssafy.xrsize.controller;

import org.springframework.web.bind.annotation.*;
import lombok.RequiredArgsConstructor;
import com.ssafy.xrsize.service.UserService;
import org.springframework.http.HttpStatus;
import jakarta.validation.Valid;

import com.ssafy.xrsize.dto.SignUpReqDto;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/user")
public class UserController {

    private final UserService userService;

    @PostMapping("")
    @ResponseStatus(HttpStatus.OK)
    public Long join(@Valid @RequestBody SignUpReqDto signUpReqDto) throws Exception {
        return userService.signup(signUpReqDto);
    }
}