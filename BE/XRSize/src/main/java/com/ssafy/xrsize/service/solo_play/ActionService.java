package com.ssafy.xrsize.service.solo_play;

import com.ssafy.xrsize.entity.game.ActionEntity;
import com.ssafy.xrsize.exception.XRSizeCustomException;
import com.ssafy.xrsize.exception.XRSizeErrorCode;
import com.ssafy.xrsize.repository.ActionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class ActionService {
    private final ActionRepository actionRepository;

    public ActionEntity selectAction(int actionId) {
        return actionRepository
                .findById(actionId)
                .orElseThrow(() -> new XRSizeCustomException(XRSizeErrorCode.INTERNAL_SERVER_ERROR));
    }
}
