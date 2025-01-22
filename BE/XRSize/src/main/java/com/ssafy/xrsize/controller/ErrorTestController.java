package com.ssafy.xrsize.controller;

import com.ssafy.xrsize.exception.XRSizeCustomException;
import com.ssafy.xrsize.exception.XRSizeErrorCode;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ErrorTestController {

    @GetMapping("/error-test")
    public ResponseEntity<?> errorTest() {
        throw new XRSizeCustomException(XRSizeErrorCode.INVALID_LOGIN_VALUE);
    }
}
