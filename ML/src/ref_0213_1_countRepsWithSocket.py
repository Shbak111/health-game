import os
import cv2
import mediapipe as mp
import numpy as np
import json
import base64
import time
from datetime import datetime
from fastapi import FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware
import uvicorn
import asyncio
import requests  # 2번 코드에 있던 import (사용 안 해도 그대로 둠)

# ------------------------------------------------------------
# 1) 글로벌 상수 설정 (1번 코드의 해상도, JPEG 품질 기준)
# ------------------------------------------------------------
TARGET_WIDTH = 640
TARGET_HEIGHT = 480
JPEG_QUALITY = 40

# ------------------------------------------------------------
# 2) MediaPipe Pose 랜드마크 키포인트 인덱스 매핑
# ------------------------------------------------------------
KEYPOINT_DICT = {
    'NOSE': 0,
    'LEFT_SHOULDER': 11, 'RIGHT_SHOULDER': 12,
    'LEFT_ELBOW': 13, 'RIGHT_ELBOW': 14,
    'LEFT_WRIST': 15, 'RIGHT_WRIST': 16,
    'LEFT_HIP': 23, 'RIGHT_HIP': 24,
    'LEFT_KNEE': 25, 'RIGHT_KNEE': 26,
    'LEFT_ANKLE': 27, 'RIGHT_ANKLE': 28,
    'LEFT_FOOT_INDEX': 31, 'RIGHT_FOOT_INDEX': 32
}

# ------------------------------------------------------------
# 3) 운동별 5단계 목표각도 정의 (1번 코드의 EXERCISE_ANGLE_REF)
#    - 왼/오른 팔, 등 각도 등 추가된 항목 포함
# ------------------------------------------------------------
EXERCISE_ANGLE_REF = {
    "BURPEE": {
        1: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90,  "back_angle": 180},
        2: {"hip_angle": 110, "knee_angle": 120, "ankle_angle": 90,  "back_angle": 140},
        3: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90,  "back_angle": 170},
        4: {"hip_angle": 110, "knee_angle": 120, "ankle_angle": 90,  "back_angle": 140},
        5: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90,  "back_angle": 180}
    },
    "JUMP_SQUAT": {
        1: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90,  "back_angle": 180},
        2: {"hip_angle": 120, "knee_angle": 130, "ankle_angle": 90,  "back_angle": 150},
        3: {"hip_angle": 90,  "knee_angle": 90,  "ankle_angle": 80,  "back_angle": 120},
        4: {"hip_angle": 120, "knee_angle": 130, "ankle_angle": 90,  "back_angle": 150},
        5: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90,  "back_angle": 180}
    },
    # --- 점핑잭(JUMPING_JACK)은 팔 각도로만 체크하는 예시 ---
    "JUMPING_JACK": {
        1: {
            "left_shoulder_lateral_angle": 30,
            "right_shoulder_lateral_angle": 30
        },
        2: {
            "left_shoulder_lateral_angle": 90,
            "right_shoulder_lateral_angle": 90
        },
        3: {
            "left_shoulder_lateral_angle": 150,
            "right_shoulder_lateral_angle": 150
        },
        4: {
            "left_shoulder_lateral_angle": 90,
            "right_shoulder_lateral_angle": 90
        },
        5: {
            "left_shoulder_lateral_angle": 30,
            "right_shoulder_lateral_angle": 30
        }
    },
    "PUSH_UP": {
        1: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90, "back_angle": 180,
            "left_elbow_angle": 180, "right_elbow_angle": 180},
        2: {"hip_angle": 160, "knee_angle": 180, "ankle_angle": 90, "back_angle": 160,
            "left_elbow_angle": 150, "right_elbow_angle": 150},
        3: {"hip_angle": 150, "knee_angle": 180, "ankle_angle": 90, "back_angle": 140,
            "left_elbow_angle": 90,  "right_elbow_angle": 90},
        4: {"hip_angle": 160, "knee_angle": 180, "ankle_angle": 90, "back_angle": 160,
            "left_elbow_angle": 150, "right_elbow_angle": 150},
        5: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90, "back_angle": 180,
            "left_elbow_angle": 180, "right_elbow_angle": 180}
    },
    "DEADLIFT": {
        1: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90, "back_angle": 180},
        2: {"hip_angle": 130, "knee_angle": 150, "ankle_angle": 90, "back_angle": 130},
        3: {"hip_angle": 100, "knee_angle": 120, "ankle_angle": 90, "back_angle": 100},
        4: {"hip_angle": 130, "knee_angle": 150, "ankle_angle": 90, "back_angle": 130},
        5: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90, "back_angle": 180}
    },
    "LUNGE": {
        1: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90, "back_angle": 180},
        2: {"hip_angle": 140, "knee_angle": 140, "ankle_angle": 90, "back_angle": 140},
        3: {"hip_angle": 120, "knee_angle": 90,  "ankle_angle": 80, "back_angle": 120},
        4: {"hip_angle": 140, "knee_angle": 140, "ankle_angle": 90, "back_angle": 140},
        5: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90, "back_angle": 180}
    },
    "PLANK": {
        1: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90, "back_angle": 180},
        2: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90, "back_angle": 180},
        3: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90, "back_angle": 180},
        4: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90, "back_angle": 180},
        5: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90, "back_angle": 180}
    },
    "SQUAT": {
        1: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90, "back_angle": 180},
        2: {"hip_angle": 130, "knee_angle": 140, "ankle_angle": 90, "back_angle": 160},
        3: {"hip_angle": 90,  "knee_angle": 90,  "ankle_angle": 80, "back_angle": 120},
        4: {"hip_angle": 130, "knee_angle": 140, "ankle_angle": 90, "back_angle": 160},
        5: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90, "back_angle": 180}
    },
    "KNEE_UP": {
        1: {"hip_angle": 110, "knee_angle": 170, "ankle_angle": 90, "back_angle": 130},
        2: {"hip_angle": 110, "knee_angle": 140, "ankle_angle": 90, "back_angle": 130},
        3: {"hip_angle": 110, "knee_angle": 90,  "ankle_angle": 90, "back_angle": 130},
        4: {"hip_angle": 110, "knee_angle": 140, "ankle_angle": 90, "back_angle": 130},
        5: {"hip_angle": 110, "knee_angle": 170, "ankle_angle": 90, "back_angle": 130}
    },
    "MOUNTAIN_CLIMBER": {
        1: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90, "back_angle": 180},
        2: {"hip_angle": 150, "knee_angle": 120, "ankle_angle": 90, "back_angle": 140},
        3: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90, "back_angle": 180},
        4: {"hip_angle": 150, "knee_angle": 120, "ankle_angle": 90, "back_angle": 140},
        5: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90, "back_angle": 180}
    }
}

# ------------------------------------------------------------
# 4) 단계 통과 임계 정확도(%)와 제한 시간 (1번 코드 기준)
# ------------------------------------------------------------
STAGE_PASS_THRESHOLD = 50
TIME_LIMIT_SECONDS = 600  # 600초(10분)

# ------------------------------------------------------------
# 5) 운동 분석 클래스 (1번 코드의 로직을 기반으로, 2번 코드 구조와 혼합)
# ------------------------------------------------------------
class ExercisePhaseAnalyzer:
    def __init__(self, exercise_type="SQUAT"):
        self.mp_pose = mp.solutions.pose
        self.pose = self.mp_pose.Pose(
            static_image_mode=False,
            model_complexity=0,
            smooth_landmarks=True,
            min_detection_confidence=0.5,
            min_tracking_confidence=0.5
        )
        cv2.setNumThreads(4)
        self.exercise_type = exercise_type.upper()
        self.is_resetting = False  # 2번 코드에서 사용
        self.reset_counters()

    def reset_counters(self):
        """모든 카운터와 정확도 관련 변수를 초기화"""
        self.is_resetting = True
        self.current_stage = 1
        self.rep_count = 0
        self.global_accuracy_sum = 0.0
        self.global_accuracy_count = 0
        self.current_rep_stage_accuracies = []
        self.start_time = None
        self.is_resetting = False
        # 2번 코드처럼 reset 시 반환할 메시지 구성
        return {
            "type": "reset_complete",
            "exercise_type": self.exercise_type,
            "stage": self.current_stage,
            "rep_count": self.rep_count,
            "overall_accuracy": 0
        }

    def start_timer(self):
        self.start_time = time.time()

    def is_time_over(self):
        if self.start_time is None:
            return False
        return (time.time() - self.start_time) >= TIME_LIMIT_SECONDS

    def calculate_angle(self, landmarks, p1_name, p2_name, p3_name):
        """
        p1 - p2 - p3로 이루어진 관절 각도(도) 계산
        p2를 꼭짓점으로 하는 벡터 v1(p1→p2), v2(p3→p2) 사이 각도
        """
        p1_idx = KEYPOINT_DICT[p1_name]
        p2_idx = KEYPOINT_DICT[p2_name]
        p3_idx = KEYPOINT_DICT[p3_name]

        p1 = np.array([landmarks[p1_idx].x, landmarks[p1_idx].y])
        p2 = np.array([landmarks[p2_idx].x, landmarks[p2_idx].y])
        p3 = np.array([landmarks[p3_idx].x, landmarks[p3_idx].y])

        v1 = p1 - p2
        v2 = p3 - p2
        dot = np.dot(v1, v2)
        norm = (np.linalg.norm(v1) * np.linalg.norm(v2)) + 1e-7
        cosine_angle = dot / norm
        angle = np.arccos(np.clip(cosine_angle, -1.0, 1.0))
        return np.degrees(angle)

    def analyze_frame(self, frame):
        """
        - 프레임에서 포즈 추출 후 다양한 관절각 계산
        - 현재 스테이지 정확도 계산 → 일정 임계치 이상이면 다음 스테이지로 진행
        - 5단계 완료되면 rep_count += 1, 전체 정확도(global) 계산
        - 결과 딕셔너리 반환
        """
        if self.is_resetting:
            return None  # 리셋 중이면 분석 X

        if self.start_time is None:
            self.start_timer()

        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        results = self.pose.process(rgb_frame)
        if not results.pose_landmarks:
            return None

        landmarks = results.pose_landmarks.landmark

        # (1번 코드 참고) 필요한 관절각들 계산
        hip_angle = self.calculate_angle(landmarks, 'LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE')
        knee_angle = self.calculate_angle(landmarks, 'LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')
        ankle_angle = self.calculate_angle(landmarks, 'LEFT_KNEE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX')
        left_elbow_angle = self.calculate_angle(landmarks, 'LEFT_SHOULDER', 'LEFT_ELBOW', 'LEFT_WRIST')
        right_elbow_angle = self.calculate_angle(landmarks, 'RIGHT_SHOULDER', 'RIGHT_ELBOW', 'RIGHT_WRIST')
        back_angle = self.calculate_angle(landmarks, 'LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_ANKLE')
        left_shoulder_lateral_angle = self.calculate_angle(landmarks, 'LEFT_HIP', 'LEFT_SHOULDER', 'LEFT_ELBOW')
        right_shoulder_lateral_angle = self.calculate_angle(landmarks, 'RIGHT_HIP', 'RIGHT_SHOULDER', 'RIGHT_ELBOW')

        # 현재 프레임의 측정 각도 모음
        current_angles = {
            "hip_angle": hip_angle,
            "knee_angle": knee_angle,
            "ankle_angle": ankle_angle,
            "left_elbow_angle": left_elbow_angle,
            "right_elbow_angle": right_elbow_angle,
            "back_angle": back_angle,
            "left_shoulder_lateral_angle": left_shoulder_lateral_angle,
            "right_shoulder_lateral_angle": right_shoulder_lateral_angle
        }

        # 현재 스테이지 정확도 산출
        current_stage_accuracy = self.calculate_stage_accuracy(current_angles)

        # 스테이지 통과 기준 달성 시 진행
        if current_stage_accuracy >= STAGE_PASS_THRESHOLD:
            self.current_rep_stage_accuracies.append(current_stage_accuracy)
            self.current_stage += 1

            # 모든 5단계 완료 → rep 1회 증가
            if self.current_stage > 5:
                self.rep_count += 1
                # 해당 repetition의 평균 정확도
                rep_accuracy = sum(self.current_rep_stage_accuracies) / len(self.current_rep_stage_accuracies)
                self.global_accuracy_sum += rep_accuracy
                self.global_accuracy_count += 1

                # 다음 rep 준비
                self.current_stage = 1
                self.current_rep_stage_accuracies = []

        # 프레임을 리사이즈 후 base64 인코딩하여 전송용으로 준비
        resized_frame = cv2.resize(frame, (TARGET_WIDTH, TARGET_HEIGHT))
        _, buffer = cv2.imencode('.jpg', resized_frame, [cv2.IMWRITE_JPEG_QUALITY, JPEG_QUALITY])
        base64_image = base64.b64encode(buffer).decode('utf-8')

        # 전체 정확도(평균)
        overall_accuracy = None
        if self.global_accuracy_count > 0:
            overall_accuracy = int(self.global_accuracy_sum / self.global_accuracy_count)

        return {
            "timestamp": datetime.now().isoformat(),
            "stage": self.current_stage,
            "rep_count": self.rep_count,
            "current_stage_accuracy": int(current_stage_accuracy),
            "overall_accuracy": overall_accuracy,
            "image": base64_image
        }

    def calculate_stage_accuracy(self, current_angles):
        """
        1번 코드 로직: 
        - 현재 exercise_type / 현재 stage의 목표각도들(target)과
          실제(current_angles)을 비교해 평균 오차 → 최종 정확도(0~100)
        - 공통 키(각도명)만큼만 비교
        """
        if self.exercise_type not in EXERCISE_ANGLE_REF:
            return 0
        if self.current_stage not in EXERCISE_ANGLE_REF[self.exercise_type]:
            return 0

        target_angles = EXERCISE_ANGLE_REF[self.exercise_type][self.current_stage]
        common_keys = set(current_angles.keys()) & set(target_angles.keys())
        if not common_keys:
            return 0

        diff_sum = 0
        for key in common_keys:
            diff_sum += abs(current_angles[key] - target_angles[key])
        mean_diff = diff_sum / len(common_keys)

        # 단순히 mean_diff * 2를 한 뒤 100에서 뺀 값 (과/부 조정 필요하면 수정)
        accuracy = int(max(0, 100 - (mean_diff * 2)))
        return accuracy

# ------------------------------------------------------------
# 6) FastAPI & WebSocket 서버 (2번 코드의 구조 유지)
# ------------------------------------------------------------
app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000","https://i12e202.p.ssafy.io"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
def health_check():
    return {"status": "OK"}

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    """
    2번 코드의 WebSocket 구조:
    - 클라이언트로부터 'frame'(base64) 수신
    - 운동 타입 변경 시 'exerciseType'
    - 프레임 스킵, 제한시간 초과 처리 등
    """
    await websocket.accept()
    print("WebSocket connection established")
    
    analyzer = ExercisePhaseAnalyzer(exercise_type="SQUAT")
    frame_skip_counter = 0
    FRAME_SKIP_RATE = 3  # n프레임마다 1프레임만 처리 (원하는 대로 조정 가능)

    try:
        while True:
            try:
                data = await asyncio.wait_for(websocket.receive_json(), timeout=1.0)
            except asyncio.TimeoutError:
                continue
            
            # 운동 종류 변경 처리
            if 'exerciseType' in data:
                new_type = data['exerciseType']
                analyzer.exercise_type = new_type.upper()
                reset_result = analyzer.reset_counters()
                await websocket.send_json(reset_result)
                continue

            # 프레임 수신 및 처리
            if 'frame' in data:
                frame_skip_counter += 1
                if frame_skip_counter % FRAME_SKIP_RATE != 0:
                    # 스킵
                    continue
                
                try:
                    # base64 → OpenCV 이미지 복원
                    frame_data = base64.b64decode(data['frame'])
                    np_arr = np.frombuffer(frame_data, np.uint8)
                    frame = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
                    if frame is None:
                        continue

                    result = analyzer.analyze_frame(frame)
                    if result is not None:
                        await websocket.send_json(result)

                    # 제한 시간 체크
                    if analyzer.is_time_over():
                        final_result = {
                            "final_message": "Time is up!",
                            "rep_count": analyzer.rep_count,
                            "overall_accuracy": int(analyzer.global_accuracy_sum / analyzer.global_accuracy_count)
                            if analyzer.global_accuracy_count > 0 else 0
                        }
                        await websocket.send_json(final_result)
                        analyzer.reset_counters()
                        break

                except Exception as e:
                    print(f"Frame processing error: {str(e)}")
                    continue

            await asyncio.sleep(0.01)

    except Exception as e:
        print(f"WebSocket error: {str(e)}")
    finally:
        await websocket.close()
        print("WebSocket connection closed")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
