package com.ssafy.xrsize.service.user;

import com.ssafy.xrsize.repository.UserRepository;
import com.ssafy.xrsize.config.UserDetailsImpl;
import com.ssafy.xrsize.entity.User;
import com.ssafy.xrsize.exception.XRSizeCustomException;
import com.ssafy.xrsize.exception.XRSizeErrorCode;

import lombok.RequiredArgsConstructor;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;

@RequiredArgsConstructor
public class CustomUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    @Override
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        User user = userRepository.findByLoginId(username)
                .orElseThrow(() -> new XRSizeCustomException(XRSizeErrorCode.USER_NOT_FOUND));

        return new UserDetailsImpl(user);
    }
}
