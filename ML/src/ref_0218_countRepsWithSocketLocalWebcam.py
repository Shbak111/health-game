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
import requests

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
# 2) 10가지 운동 * 5단계 별 목표각도(진리값) 정의 (예시)
#    ※ JUMPING_JACK만 5단계 재정의
# ------------------------------------------------------------
EXERCISE_ANGLE_REF = {
    "BURPEE": {
        1: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90},
        2: {"hip_angle": 100, "knee_angle": 110, "ankle_angle": 90},
        3: {"hip_angle": 160, "knee_angle": 180, "ankle_angle": 90},
        4: {"hip_angle": 100, "knee_angle": 110, "ankle_angle": 90},
        5: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90}
    },
    "JUMP_SQUAT": {
        1: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90},
        2: {"hip_angle": 120, "knee_angle": 130, "ankle_angle": 90},
        3: {"hip_angle": 90,  "knee_angle": 90,  "ankle_angle": 80},
        4: {"hip_angle": 120, "knee_angle": 130, "ankle_angle": 90},
        5: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90}
    },
    # -------------------------
    # 점핑잭 5단계 재정의
    # -------------------------
    "JUMPING_JACK": {
        # 1단계: 양팔 내려 차렷 (어깨 각도 ~10, 팔꿈치 각도 ~170 정도 가정)
        1: {"hip_angle": 10, "knee_angle": 10, "ankle_angle": 170},
        # 2단계: 양팔 T자
        2: {"hip_angle": 90, "knee_angle": 90, "ankle_angle": 170},
        # 3단계: 양팔 머리 위 (A자)
        3: {"hip_angle": 170, "knee_angle": 170, "ankle_angle": 170},
        # 4단계: 다시 T자
        4: {"hip_angle": 90, "knee_angle": 90, "ankle_angle": 170},
        # 5단계: 다시 차렷
        5: {"hip_angle": 10, "knee_angle": 10, "ankle_angle": 170}
    },
    "PUSH_UP": {
        1: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90},
        2: {"hip_angle": 150, "knee_angle": 180, "ankle_angle": 90},
        3: {"hip_angle": 140, "knee_angle": 180, "ankle_angle": 90},
        4: {"hip_angle": 150, "knee_angle": 180, "ankle_angle": 90},
        5: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90}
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
    "SQUAT": {
        1: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90},
        2: {"hip_angle": 130, "knee_angle": 140, "ankle_angle": 90},
        3: {"hip_angle": 90,  "knee_angle": 90,  "ankle_angle": 80},
        4: {"hip_angle": 130, "knee_angle": 140, "ankle_angle": 90},
        5: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90}
    },
    "KNEE_UP": {
        1: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90},
        2: {"hip_angle": 160, "knee_angle": 120, "ankle_angle": 90},
        3: {"hip_angle": 140, "knee_angle": 90,  "ankle_angle": 90},
        4: {"hip_angle": 160, "knee_angle": 120, "ankle_angle": 90},
        5: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90}
    },
    "MOUNTAIN_CLIMBER": {
        1: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90},
        2: {"hip_angle": 150, "knee_angle": 120, "ankle_angle": 90},
        3: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90},
        4: {"hip_angle": 150, "knee_angle": 120, "ankle_angle": 90},
        5: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90}
    }
}

# ------------------------------------------------------------
# 3) 단계 통과 임계 정확도(%)와 제한 시간 설정 (필요 시 수정 가능)
# ------------------------------------------------------------
STAGE_PASS_THRESHOLD = 50   # 단계별 통과를 위한 최소 정확도(%)
TIME_LIMIT_SECONDS = 300    # 운동 제한 시간(초)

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
        """p2 기준으로 p1과 p3를 잇는 각도를 계산"""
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
        """단일 프레임에 대한 자세 분석"""
        if self.start_time is None:
            self.start_timer()

        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        results = self.pose.process(rgb_frame)
        if not results.pose_landmarks:
            return None

        landmarks = results.pose_landmarks.landmark

        # -------------------------------------------------------
        # (변경 부분) 점핑잭인 경우 팔 각도 위주로 측정
        # -------------------------------------------------------
        if self.exercise_type == "JUMPING_JACK":
            # hip_angle → 왼 어깨 각도(왼 힙-왼 숄더-왼 엘보)
            left_shoulder_angle = self.calculate_angle(landmarks, 'LEFT_HIP', 'LEFT_SHOULDER', 'LEFT_ELBOW')
            # knee_angle → 오른 어깨 각도(오른 힙-오른 숄더-오른 엘보)
            right_shoulder_angle = self.calculate_angle(landmarks, 'RIGHT_HIP', 'RIGHT_SHOULDER', 'RIGHT_ELBOW')
            # ankle_angle → 왼 팔꿈치 각도(왼 숄더-왼 엘보-왼 손목)
            left_elbow_angle = self.calculate_angle(landmarks, 'LEFT_SHOULDER', 'LEFT_ELBOW', 'LEFT_WRIST')

            current_angles = {
                "hip_angle": left_shoulder_angle,
                "knee_angle": right_shoulder_angle,
                "ankle_angle": left_elbow_angle
            }
        else:
            # -------------------------------------------------------
            # 기존: 스쿼트 등 하체 운동에 맞춰서 다리 각도 측정
            # -------------------------------------------------------
            hip_angle = self.calculate_angle(landmarks, 'LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE')
            knee_angle = self.calculate_angle(landmarks, 'LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')
            ankle_angle = self.calculate_angle(landmarks, 'LEFT_KNEE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX')
            current_angles = {
                "hip_angle": hip_angle,
                "knee_angle": knee_angle,
                "ankle_angle": ankle_angle
            }

        # 정확도 계산
        current_stage_accuracy = self.calculate_stage_accuracy(current_angles)

        # 단계 통과 여부 확인
        if current_stage_accuracy >= STAGE_PASS_THRESHOLD:
            self.current_rep_stage_accuracies.append(current_stage_accuracy)
            self.current_stage += 1

            # 5단계를 넘어갔다면 = 1회의 반복 완료
            if self.current_stage > 5:
                self.rep_count += 1
                rep_accuracy = sum(self.current_rep_stage_accuracies) / len(self.current_rep_stage_accuracies)
                self.global_accuracy_sum += rep_accuracy
                self.global_accuracy_count += 1
                self.current_stage = 1
                self.current_rep_stage_accuracies = []

        # 웹캠 원본 프레임을 지정된 크기로 리사이즈 후 JPEG 인코딩 (스켈레톤 표시 생략)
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
        """현재 단계의 타겟 각도와 실제 각도 차이를 이용해 정확도 계산"""
        if self.exercise_type not in EXERCISE_ANGLE_REF:
            return 0
        if self.current_stage not in EXERCISE_ANGLE_REF[self.exercise_type]:
            return 0

        target_angles = EXERCISE_ANGLE_REF[self.exercise_type][self.current_stage]
        diff_hip = abs(current_angles["hip_angle"] - target_angles["hip_angle"])
        diff_knee = abs(current_angles["knee_angle"] - target_angles["knee_angle"])
        diff_ankle = abs(current_angles["ankle_angle"] - target_angles["ankle_angle"])
        mean_diff = (diff_hip + diff_knee + diff_ankle) / 3.0

        # 차이가 클수록 정확도가 떨어지도록 간단히 처리
        accuracy = int(max(0, 100 - (mean_diff * 2)))
        return accuracy

# ------------------------------------------------------------
# 5) FastAPI & WebSocket 서버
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
    
    analyzer = ExercisePhaseAnalyzer(exercise_type="SQUAT")
    frame_skip_counter = 0   # 프레임 스킵 카운터
    FRAME_SKIP_RATE = 3      # 3프레임 중 1프레임 처리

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
                analyzer.reset_counters()
                print(f"Exercise type changed to: {analyzer.exercise_type}")
                continue

            # 프레임 처리
            if 'frame' in data:
                frame_skip_counter += 1
                if frame_skip_counter % FRAME_SKIP_RATE != 0:
                    continue
                    
                try:
                    # 프레임 디코딩
                    frame_data = base64.b64decode(data['frame'])
                    np_arr = np.frombuffer(frame_data, np.uint8)
                    frame = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
                    if frame is None:
                        continue
                        
                    result = analyzer.analyze_frame(frame)
                    if result is None:
                        continue
                        
                    await websocket.send_json(result)
                    
                except Exception as e:
                    print(f"Frame processing error: {str(e)}")
                    continue

                if analyzer.is_time_over():
                    final_result = {
                        "final_message": "Time is up!",
                        "rep_count": analyzer.rep_count,
                        "overall_accuracy": int(analyzer.global_accuracy_sum / analyzer.global_accuracy_count) if analyzer.global_accuracy_count > 0 else 0
                    }
                    await websocket.send_json(final_result)
                    analyzer.reset_counters()
                    break

            await asyncio.sleep(0.01)
            
    except Exception as e:
        print(f"WebSocket error: {str(e)}")
    finally:
        await websocket.close()
        print("WebSocket connection closed")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
