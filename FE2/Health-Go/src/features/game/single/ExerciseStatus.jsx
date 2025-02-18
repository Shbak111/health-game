import { useState, useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import PropTypes from "prop-types";

const ExerciseStatus = ({ accuracy, isGameStarted, timeLeft, timeSpend }) => {
  const lastExecutedTime = useRef(null); // ✅ 최근 실행된 timeLeft 저장 (중복 실행 방지)
  const exerciseTimeRef = useRef(null); // ✅ 최초 timeLeft 값을 저장하여 exerciseTime 역할
  const volume = useSelector((state) => state.volume.volume) / 100; // Redux에서 볼륨 가져오기


  useEffect(() => {
    if (!isGameStarted) {
      console.log("🛑 게임이 종료되었거나 일시정지됨 - TTS 실행 안 함");
      window.speechSynthesis.cancel();
      return;
    }

    // ✅ 턴 종료 시 exerciseTime 초기화 (다음 턴에서 다시 설정)
    if (timeLeft === 0) {
      console.log("⏸ 턴 종료 시점이므로 TTS 실행 안 함");
      exerciseTimeRef.current = null; // ✅ 다음 턴에서 새로운 최대 시간 감지 가능하도록 초기화
      return;
    }

    // ✅ 새로운 운동(턴)이 시작되면 exerciseTime 설정
    if (exerciseTimeRef.current === null) {
      exerciseTimeRef.current = timeLeft;
      console.log(
        `🚀 새로운 턴 시작! exerciseTime 설정됨: ${exerciseTimeRef.current}s`
      );
    }

    // ✅ 첫 턴 감지 → TTS 실행 안 함
    if (timeSpend === 0 || timeLeft === exerciseTimeRef.current) {
      console.log("⏸ 첫 턴이므로 TTS 실행 안 함");
      return;
    }

    if (timeLeft % 5 === 0 && lastExecutedTime.current !== timeLeft) {
      // ✅ 5초마다 실행 & 같은 timeLeft에서 중복 실행 방지
      lastExecutedTime.current = timeLeft; // ✅ 실행된 시간 기록

      const speakText = (text) => {
        if ("speechSynthesis" in window) {
          console.log(`⏳ 기존 음성 정리 후 실행 대기 중...`);

          // ✅ 기존 TTS를 중지한 후 300ms 기다렸다가 실행
          window.speechSynthesis.cancel();

          setTimeout(() => {
            console.log(`🔊 실행 중: ${text}`);

            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = "ko-KR";
            utterance.rate = 1.8; // ✅ 속도를 너무 빠르게 하면 잘릴 수 있음
            utterance.pitch = 1.3;
            utterance.volume = volume;

            utterance.onstart = () => {
              console.log(`🗣️ TTS 시작 (${timeLeft}s 남음)`);
            };

            utterance.onend = () => {
              console.log("✅ TTS 완료!");
            };

            window.speechSynthesis.speak(utterance);
          }, 300); // ✅ 300ms 딜레이 추가 (브라우저가 TTS 실행을 무시하는 현상 방지)
        }
      };

      const message =
        accuracy < 20
          ? "정확도가 낮습니다. 자세를 수정하세요!"
          : "좋은 자세입니다!";

      speakText(message);
    }
  }, [timeLeft, isGameStarted, accuracy, timeSpend, volume]); // ✅ 5초마다 실행 & 정확도 변경 시 반영

  return (
    <div className="single-exercise-status-div">
      <p className={accuracy < 20 ? "low-accuracy" : "good-accuracy"}>
        {accuracy < 20
          ? "정확도가 낮습니다. 자세를 수정하세요!"
          : "좋은 자세입니다! 현재 정확도를 유지해보세요!"}
      </p>
    </div>
  );
};

ExerciseStatus.propTypes = {
  accuracy: PropTypes.number.isRequired,
  isGameStarted: PropTypes.bool.isRequired,
  timeLeft: PropTypes.number.isRequired,
  timeSpend: PropTypes.number.isRequired,
};

export default ExerciseStatus;
