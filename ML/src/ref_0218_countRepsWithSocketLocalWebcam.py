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

# -----------------------------------------
# 글로벌 상수 설정
# -----------------------------------------
TARGET_WIDTH = 320      # 목표 이미지 너비
TARGET_HEIGHT = 240     # 목표 이미지 높이
JPEG_QUALITY = 25       # JPEG 품질 (낮을수록 파일 크기 작음)

# ------------------------------------------------------------
# 1) MediaPipe Pose 랜드마크 키포인트 인덱스 매핑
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
# 2) 운동별 5단계 목표각도(진리값) 정의
#    - (팔 각도를 추가해야 하는 운동)에만
#      "left_elbow_angle", "right_elbow_angle"를 기재
# ------------------------------------------------------------
EXERCISE_ANGLE_REF = {
    "BURPEE": {
        1: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90},
        2: {"hip_angle": 110, "knee_angle": 120, "ankle_angle": 90},
        3: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90},
        4: {"hip_angle": 110, "knee_angle": 120, "ankle_angle": 90},
        5: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90}
    },
    # 예) 점핑잭: 팔 각도(엘보)도 중요하다면 추가
    "JUMPING_JACK": {
        1: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90,
            "left_elbow_angle": 180, "right_elbow_angle": 180},  # 팔 내려 차렷
        2: {"hip_angle": 170, "knee_angle": 170, "ankle_angle": 95,
            "left_elbow_angle": 90,  "right_elbow_angle": 90},   # 팔 좌우로 직각
        3: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90,
            "left_elbow_angle": 180, "right_elbow_angle": 180},  # 팔 머리 위 (완전 핀 상태)
        4: {"hip_angle": 170, "knee_angle": 170, "ankle_angle": 95,
            "left_elbow_angle": 90,  "right_elbow_angle": 90},
        5: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90,
            "left_elbow_angle": 180, "right_elbow_angle": 180}
    },
    # 푸쉬업: 팔굽힘 각도(엘보) 추가
    "PUSH_UP": {
        1: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90,
            "left_elbow_angle": 180, "right_elbow_angle": 180},  # 완전히 펴기
        2: {"hip_angle": 160, "knee_angle": 180, "ankle_angle": 90,
            "left_elbow_angle": 150, "right_elbow_angle": 150},
        3: {"hip_angle": 150, "knee_angle": 180, "ankle_angle": 90,
            "left_elbow_angle": 90,  "right_elbow_angle": 90},   # 팔꿈치 직각
        4: {"hip_angle": 160, "knee_angle": 180, "ankle_angle": 90,
            "left_elbow_angle": 150, "right_elbow_angle": 150},
        5: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90,
            "left_elbow_angle": 180, "right_elbow_angle": 180}   # 다시 펴기
    },
    # 의자 or 벤치에 앉아서 무릎 올리는 동작(예시)
    # 실제 상체 기울기에 따라 hip_angle 조정 필요
    "KNEE_UP": {
        1: {"hip_angle": 100, "knee_angle": 90,  "ankle_angle": 90},
        2: {"hip_angle": 100, "knee_angle": 70,  "ankle_angle": 90},
        3: {"hip_angle": 100, "knee_angle": 50,  "ankle_angle": 90},
        4: {"hip_angle": 100, "knee_angle": 70,  "ankle_angle": 90},
        5: {"hip_angle": 100, "knee_angle": 90,  "ankle_angle": 90}
    },
    "SQUAT": {
        1: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90},
        2: {"hip_angle": 135, "knee_angle": 135, "ankle_angle": 90},
        3: {"hip_angle": 90,  "knee_angle": 90,  "ankle_angle": 80},
        4: {"hip_angle": 135, "knee_angle": 135, "ankle_angle": 90},
        5: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90}
    },
    "DEADLIFT": {
        1: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90},
        2: {"hip_angle": 130, "knee_angle": 150, "ankle_angle": 90},
        3: {"hip_angle": 100, "knee_angle": 120, "ankle_angle": 90},
        4: {"hip_angle": 130, "knee_angle": 150, "ankle_angle": 90},
        5: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90}
    },
    "LUNGE": {
        1: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90},
        2: {"hip_angle": 140, "knee_angle": 140, "ankle_angle": 90},
        3: {"hip_angle": 120, "knee_angle": 90,  "ankle_angle": 80},
        4: {"hip_angle": 140, "knee_angle": 140, "ankle_angle": 90},
        5: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90}
    },
    "PLANK": {
        1: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90},
        2: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90},
        3: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90},
        4: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90},
        5: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90}
    },
    "KNEE_UP": {
        1: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90},
        2: {"hip_angle": 160, "knee_angle": 120, "ankle_angle": 90},
        3: {"hip_angle": 140, "knee_angle": 90,  "ankle_angle": 90},
        4: {"hip_angle": 160, "knee_angle": 120, "ankle_angle": 90},
        5: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90}
    },
    "MOUNTAIN_CLIMBER": {
        1: {"hip_angle": 175, "knee_angle": 180, "ankle_angle": 90},
        2: {"hip_angle": 130, "knee_angle": 100, "ankle_angle": 90},
        3: {"hip_angle": 175, "knee_angle": 180, "ankle_angle": 90},
        4: {"hip_angle": 130, "knee_angle": 100, "ankle_angle": 90},
        5: {"hip_angle": 175, "knee_angle": 180, "ankle_angle": 90}
    }
}

# ------------------------------------------------------------
# 3) 단계 통과 임계 정확도(%)와 제한 시간 설정
# ------------------------------------------------------------
STAGE_PASS_THRESHOLD = 50   # 단계별 통과를 위한 최소 정확도(%)
TIME_LIMIT_SECONDS = 600    # 운동 제한 시간(초)

# ------------------------------------------------------------
# 4) 운동 분석 클래스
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
        self.reset_counters()

    def reset_counters(self):
        """모든 카운터와 정확도 관련 변수를 초기화"""
        self.current_stage = 1
        self.rep_count = 0
        self.global_accuracy_sum = 0.0
        self.global_accuracy_count = 0
        self.current_rep_stage_accuracies = []
        self.start_time = None

    def start_timer(self):
        self.start_time = time.time()

    def is_time_over(self):
        if self.start_time is None:
            return False
        return (time.time() - self.start_time) >= TIME_LIMIT_SECONDS

    def calculate_angle(self, landmarks, p1_name, p2_name, p3_name):
        """(p1 - p2 - p3) 각도 계산"""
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
        if self.start_time is None:
            self.start_timer()

        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        results = self.pose.process(rgb_frame)
        if not results.pose_landmarks:
            return None

        landmarks = results.pose_landmarks.landmark
        
        # ---------------------------------------------
        # [ 기존 각도: 힙/무릎/발목 ]
        # ---------------------------------------------
        hip_angle = self.calculate_angle(landmarks, 'LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE')
        knee_angle = self.calculate_angle(landmarks, 'LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')
        ankle_angle = self.calculate_angle(landmarks, 'LEFT_KNEE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX')

        # ---------------------------------------------
        # [ 새로 추가된 각도: 팔(엘보) 각도 - 왼팔/오른팔 ]
        # ---------------------------------------------
        left_elbow_angle = self.calculate_angle(landmarks, 'LEFT_SHOULDER', 'LEFT_ELBOW', 'LEFT_WRIST')
        right_elbow_angle = self.calculate_angle(landmarks, 'RIGHT_SHOULDER', 'RIGHT_ELBOW', 'RIGHT_WRIST')

        current_angles = {
            "hip_angle": hip_angle,
            "knee_angle": knee_angle,
            "ankle_angle": ankle_angle,
            "left_elbow_angle": left_elbow_angle,
            "right_elbow_angle": right_elbow_angle
        }

        current_stage_accuracy = self.calculate_stage_accuracy(current_angles)
        if current_stage_accuracy >= STAGE_PASS_THRESHOLD:
            self.current_rep_stage_accuracies.append(current_stage_accuracy)
            self.current_stage += 1

            if self.current_stage > 5:
                self.rep_count += 1
                rep_accuracy = sum(self.current_rep_stage_accuracies) / len(self.current_rep_stage_accuracies)
                self.global_accuracy_sum += rep_accuracy
                self.global_accuracy_count += 1
                self.current_stage = 1
                self.current_rep_stage_accuracies = []

        # 웹캠 원본 프레임을 지정된 크기로 리사이즈 후 JPEG 인코딩 (스켈레톤 그리진 않음)
        resized_frame = cv2.resize(frame, (TARGET_WIDTH, TARGET_HEIGHT))
        _, buffer = cv2.imencode('.jpg', resized_frame, [cv2.IMWRITE_JPEG_QUALITY, JPEG_QUALITY])
        base64_image = base64.b64encode(buffer).decode('utf-8')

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
        """현재 운동 타입, 현재 스테이지에 대한 정확도 계산"""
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
        accuracy = int(max(0, 100 - (mean_diff * 2)))
        return accuracy

# ------------------------------------------------------------
# 5) FastAPI & WebSocket 서버 (웹캠 읽어서 분석 결과 전송)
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
    await websocket.accept()
    print("WebSocket connection established")

    # 기본 운동 타입(SQUAT)으로 Analyzer 생성
    analyzer = ExercisePhaseAnalyzer(exercise_type="SQUAT")
    
    # 로컬 웹캠 캡처 (0번 장치)
    cap = cv2.VideoCapture(0)
    if not cap.isOpened():
        await websocket.send_json({"final_message": "웹캠을 열 수 없습니다."})
        await websocket.close()
        return

    # 비동기 작업: 클라이언트로부터 메시지(운동 타입 변경 등) 수신 처리
    async def receive_messages():
        while True:
            try:
                msg = await asyncio.wait_for(websocket.receive_json(), timeout=0.1)
                if 'exerciseType' in msg:
                    new_type = msg['exerciseType']
                    analyzer.exercise_type = new_type.upper()
                    analyzer.reset_counters()
                    print(f"Exercise type changed to: {analyzer.exercise_type}")
            except asyncio.TimeoutError:
                await asyncio.sleep(0.01)
            except Exception as e:
                print("메시지 수신 에러:", str(e))
                break

    receive_task = asyncio.create_task(receive_messages())

    try:
        while True:
            # 웹캠 프레임 읽기 (blocking 작업은 run_in_executor로 실행)
            loop = asyncio.get_running_loop()
            ret, frame = await loop.run_in_executor(None, cap.read)
            if not ret or frame is None:
                continue

            result = analyzer.analyze_frame(frame)
            if result is not None:
                await websocket.send_json(result)

            if analyzer.is_time_over():
                final_result = {
                    "final_message": "Time is up!",
                    "rep_count": analyzer.rep_count,
                    "overall_accuracy": int(analyzer.global_accuracy_sum / analyzer.global_accuracy_count)
                                        if analyzer.global_accuracy_count > 0 else 0
                }
                await websocket.send_json(final_result)
                analyzer.reset_counters()
                # Optionally, break the loop or continue for a new session.
                break

            # 약 30fps 정도의 전송을 위해 짧은 대기
            await asyncio.sleep(0.033)
    except Exception as e:
        print(f"WebSocket 에러: {str(e)}")
    finally:
        receive_task.cancel()
        cap.release()
        await websocket.close()
        print("WebSocket connection closed")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
