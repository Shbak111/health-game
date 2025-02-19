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
# 1) 전역 상수 설정
# -----------------------------------------
TARGET_WIDTH = 640       # 전송할 이미지 너비
TARGET_HEIGHT = 480      # 전송할 이미지 높이
JPEG_QUALITY = 70        # JPEG 압축 품질 (낮을수록 파일 크기 작음)

# -----------------------------------------
# 2) MediaPipe Pose 키포인트 인덱스 매핑
# -----------------------------------------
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

# -----------------------------------------
# 3) 운동별 5단계 목표각도(진리값) 정의
#    - back_angle: 상체와 하체 연결 각도
#    - JUMPING_JACK은 추가로 어깨 측면 각도(left/right_shoulder_lateral_angle)도 정의
# -----------------------------------------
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
    "JUMPING_JACK": {
        # 1) 차렷 (팔·다리 모음): 기본 자세
        1: {
            "hip_angle": 180,
            "knee_angle": 180,
            "ankle_angle": 90,
            "back_angle": 180,
            "left_shoulder_lateral_angle": 30,   # 팔 내림 상태
            "right_shoulder_lateral_angle": 30
        },
        # 2) 양팔을 좌우 90도 벌리기 (수평 T자), 다리 약간 벌림
        2: {
            "hip_angle": 170,
            "knee_angle": 170,
            "ankle_angle": 100,
            "back_angle": 180,
            "left_shoulder_lateral_angle": 90,   # 옆으로 들었을 때
            "right_shoulder_lateral_angle": 90
        },
        # 3) 팔을 머리 위로 올리기 (A자 형태), 다리 계속 벌림
        3: {
            "hip_angle": 160,
            "knee_angle": 160,
            "ankle_angle": 100,
            "back_angle": 180,
            "left_shoulder_lateral_angle": 150,  # 머리 위로 올렸을 때
            "right_shoulder_lateral_angle": 150
        },
        # 4) 다시 양팔을 좌우 90도 (T자), 다리 계속 벌림
        4: {
            "hip_angle": 170,
            "knee_angle": 170,
            "ankle_angle": 100,
            "back_angle": 180,
            "left_shoulder_lateral_angle": 90,
            "right_shoulder_lateral_angle": 90
        },
        # 5) 차렷 자세로 복귀 (팔·다리 모음)
        5: {
            "hip_angle": 180,
            "knee_angle": 180,
            "ankle_angle": 90,
            "back_angle": 180,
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
            "left_elbow_angle": 90, "right_elbow_angle": 90},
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
        3: {"hip_angle": 120, "knee_angle": 90, "ankle_angle": 80, "back_angle": 120},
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
        3: {"hip_angle": 90, "knee_angle": 90, "ankle_angle": 80, "back_angle": 120},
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

# -----------------------------------------
# 4) 단계 통과 임계 정확도(%)와 제한 시간
# -----------------------------------------
STAGE_PASS_THRESHOLD = 50   # 단계별 통과 최소 정확도(%)
TIME_LIMIT_SECONDS = 600    # 운동 제한 시간(초)

# -----------------------------------------
# 5) 운동 분석 클래스
# -----------------------------------------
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
        """설정된 TIME_LIMIT_SECONDS를 초과했는지 확인"""
        if self.start_time is None:
            return False
        return (time.time() - self.start_time) >= TIME_LIMIT_SECONDS

    def calculate_angle(self, landmarks, p1_name, p2_name, p3_name):
        """
        p1 - p2 - p3로 이루어진 관절 각도(도) 계산.
        p2를 기준(꼭짓점)으로 p1, p3를 잇는 두 벡터 간 각도.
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
        1) 프레임 분석해 각도 계산
        2) 각 운동 스테이지별 목표각도와 비교 → 정확도 도출
        3) 일정 정확도 이상이면 다음 스테이지로 넘어감
        4) 5단계 모두 완료 시 rep_count + 1
        """
        if self.start_time is None:
            self.start_timer()

        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        results = self.pose.process(rgb_frame)
        if not results.pose_landmarks:
            return None

        landmarks = results.pose_landmarks.landmark
        
        # ---- (기본) 힙, 무릎, 발목 각도 ----
        hip_angle = self.calculate_angle(landmarks, 'LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE')
        knee_angle = self.calculate_angle(landmarks, 'LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')
        ankle_angle = self.calculate_angle(landmarks, 'LEFT_KNEE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX')

        # ---- (추가) 팔(엘보) 각도: 왼팔/오른팔 ----
        left_elbow_angle = self.calculate_angle(landmarks, 'LEFT_SHOULDER', 'LEFT_ELBOW', 'LEFT_WRIST')
        right_elbow_angle = self.calculate_angle(landmarks, 'RIGHT_SHOULDER', 'RIGHT_ELBOW', 'RIGHT_WRIST')

        # ---- (추가) 상체와 하체를 잇는 "백 앵글" ----
        back_angle = self.calculate_angle(landmarks, 'LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_ANKLE')

        # ---- (추가) 어깨 측면 각도 (shoulder lateral angle) ----
        left_shoulder_lateral_angle = self.calculate_angle(landmarks, 'LEFT_HIP', 'LEFT_SHOULDER', 'LEFT_ELBOW')
        right_shoulder_lateral_angle = self.calculate_angle(landmarks, 'RIGHT_HIP', 'RIGHT_SHOULDER', 'RIGHT_ELBOW')

        # 측정된 각도들을 딕셔너리에 모은다.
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

        # 현재 스테이지 정확도 계산
        current_stage_accuracy = self.calculate_stage_accuracy(current_angles)

        # 스테이지 통과 시 처리
        if current_stage_accuracy >= STAGE_PASS_THRESHOLD:
            self.current_rep_stage_accuracies.append(current_stage_accuracy)
            self.current_stage += 1

            # 5단계 완료 시 → 1회 반복(rep) 증가
            if self.current_stage > 5:
                self.rep_count += 1
                rep_accuracy = sum(self.current_rep_stage_accuracies) / len(self.current_rep_stage_accuracies)
                self.global_accuracy_sum += rep_accuracy
                self.global_accuracy_count += 1
                # 다음 반복 준비
                self.current_stage = 1
                self.current_rep_stage_accuracies = []

        # 전송 용도로 이미지 축소 & base64 변환
        resized_frame = cv2.resize(frame, (TARGET_WIDTH, TARGET_HEIGHT))
        _, buffer = cv2.imencode('.jpg', resized_frame, [cv2.IMWRITE_JPEG_QUALITY, JPEG_QUALITY])
        base64_image = base64.b64encode(buffer).decode('utf-8')

        # 전체 정확도(평균) 계산
        overall_accuracy = None
        if self.global_accuracy_count > 0:
            overall_accuracy = int(self.global_accuracy_sum / self.global_accuracy_count)

        return {
            "timestamp": datetime.now().isoformat(),
            "exercise_type": self.exercise_type,
            "stage": self.current_stage,
            "rep_count": self.rep_count,
            "current_stage_accuracy": int(current_stage_accuracy),
            "overall_accuracy": overall_accuracy,
            "image": base64_image
        }

    def calculate_stage_accuracy(self, current_angles):
        """
        현재 exercise_type / 현재 stage의 목표각도와
        실제 current_angles를 비교하여 정확도(0~100) 산출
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
        accuracy = int(max(0, 100 - (mean_diff * 2)))
        return accuracy

# -----------------------------------------
# 6) FastAPI & WebSocket 서버
#    - 로컬 웹캠 영상 분석 결과를 WebSocket으로 전송
# -----------------------------------------
app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "https://i12e202.p.ssafy.io"],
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
    1) WebSocket 연결 시 로컬 웹캠 열기
    2) 매 프레임 분석 후 결과 JSON 전송
    3) 클라이언트로부터 'exerciseType' 변경 메시지 수신 대응
    """
    await websocket.accept()
    print("WebSocket connection established")

    analyzer = ExercisePhaseAnalyzer(exercise_type="SQUAT")
    
    cap = cv2.VideoCapture(0)
    if not cap.isOpened():
        await websocket.send_json({"final_message": "웹캠을 열 수 없습니다."})
        await websocket.close()
        return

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
                break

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
