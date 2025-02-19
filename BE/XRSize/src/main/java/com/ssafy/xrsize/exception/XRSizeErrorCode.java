package com.ssafy.xrsize.exception;

import lombok.AllArgsConstructor;
import lombok.Getter;

/**
 * 커스텀 에러코드를 위한 enum
 */

@Getter
@AllArgsConstructor
public enum XRSizeErrorCode {

    // Auth 관련 에러 (400-499)
    INVALID_LOGIN_VALUE(400, "C001", "잘못된 로그인 정보입니다."),
    USER_NOT_FOUND(404, "C002", "존재하지 않는 아이디입니다."),
    PASSWORD_NOT_MATCH(400, "C003", "비밀번호가 일치하지 않습니다."),
    DUPLICATE_USER(409, "C004", "이미 존재하는 사용자입니다."),
    CHARACTER_NOT_FOUND(404, "C005", "캐릭터 이미지가 존재하지 않습니다."),
    ID_NOT_FOUND(404, "C006", "아이디가 존재하지 않습니다."),
    NICKNAME_NOT_FOUND(404, "C007", "닉네임이 존재하지 않습니다."),
    PASSWORD_NOT_FOUND(404, "C008", "비밀번호가 존재하지 않습니다."),
    INVALID_NICKNAME_LENGTH(400, "N002", "닉네임은 2자 이상 10자 이하로 입력해주세요."),
    INVALID_PASSWORD_FORMAT(400, "P001", "비밀번호는 8자 이상 16자 이하로 영문 대소문자, 숫자, 특수문자를 포함해야 합니다."),
    NO_CHANGES_MADE(400, "P002", "변경된 내용이 없습니다."),
    // Token 관련 에러 (400-499)
    REFRESH_TOKEN_NOT_FOUND(401, "T001", "리프레시 토큰이 없습니다."),
    INVALID_REFRESH_TOKEN(401, "T002", "유효하지 않은 리프레시 토큰입니다."),
    TOKEN_EXPIRED(401, "T003", "만료된 토큰입니다."),
    INVALID_TOKEN(401, "T004", "유효하지 않은 토큰입니다."),

    // 검증 관련 에러 (400-499)
    INVALID_INPUT_VALUE(400, "V001", "잘못된 입력값입니다."),
    DIFFICULTY_NOT_FOUND(404, "V002", "난이도를 찾을 수 없습니다."),

    // 서버 에러 (500-599)
    INTERNAL_SERVER_ERROR(500, "S001", "서버 내부 오류가 발생했습니다."),

    // 닉네임 관련 에러 (400-499)
    DUPLICATE_NICKNAME(409, "N001", "이미 사용 중인 닉네임입니다."),

    // 권한 관련 에러 (400-499)
    INVALID_ACCESS(403, "A001", "접근 권한이 없습니다."),

    // 몬스터 관련 에러
    INVALID_MONSTER_ERROR(400, "M001", "존재하지 않는 몬스터 코드입니다."),

    // 게임 관련 에러
    RETURN_RESULT_ERROR(500, "G001", "결과 반환 중 문제 발생"),
    INVALID_ROOM_ID(400, "G002", "존재하지 않는 room id 입니다!"),
    NOT_FULL(400, "G004", "게임 시작 중에 에러 발생 (참가자가 부족합니다.)"),
    INVALID_PLAYER(404, "G003", "접속중인 플레이어가 아닙니다."),
    FULL_ROOM(400, "G005", "이미 가득찬 방 입니다!");
    // 원하는 커스텀 에러코드를 추가하면 됌.

    private final int status;
    private final String code;
    private final String message;
}
