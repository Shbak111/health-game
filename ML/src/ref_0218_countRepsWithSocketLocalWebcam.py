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
# ------------------------------------------------------------
EXERCISE_ANGLE_REF = {
    # ------------------------------------------------------------
    # 1) 버피 (이전보다 단계 2,4 각도 완화해서 최소한의 스쿼트 동작도 인식되도록)
    # ------------------------------------------------------------
    "BURPEE": {
        1: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90},    # 서 있는 자세
        2: {"hip_angle": 100, "knee_angle": 110, "ankle_angle": 90},    # 스쿼트로 살짝 내려간 상태
        3: {"hip_angle": 150, "knee_angle": 170, "ankle_angle": 90},    # 푸시업 플랭크
        4: {"hip_angle": 100, "knee_angle": 110, "ankle_angle": 90},    # 다시 스쿼트 근처로 올라옴
        5: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90}     # 점프 후 서기
    },
    # ------------------------------------------------------------
    # 2) 점핑 잭 (단계별 각도 차이를 더 크게 두어 ‘너무 많이 카운팅’되는 문제 보완)
    # ------------------------------------------------------------
    "JUMPING_JACK": {
        1: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90},    
        2: {"hip_angle": 160, "knee_angle": 170, "ankle_angle": 95},    
        3: {"hip_angle": 140, "knee_angle": 160, "ankle_angle": 105},   # 가장 벌린 상태
        4: {"hip_angle": 160, "knee_angle": 170, "ankle_angle": 95},    
        5: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90}
    },
    # ------------------------------------------------------------
    # 3) 푸시업 (힙-무릎 각도 범위를 좀 더 크게 조정해서 너무 쉽게 카운팅되지 않도록)
    # ------------------------------------------------------------
    "PUSH_UP": {
        1: {"hip_angle": 175, "knee_angle": 180, "ankle_angle": 90},    
        2: {"hip_angle": 150, "knee_angle": 180, "ankle_angle": 90},    
        3: {"hip_angle": 130, "knee_angle": 180, "ankle_angle": 90},    
        4: {"hip_angle": 150, "knee_angle": 180, "ankle_angle": 90},    
        5: {"hip_angle": 175, "knee_angle": 180, "ankle_angle": 90}
    },
    # ------------------------------------------------------------
    # 4) '시티드 니업' 신규 추가 예시 (앉아서 무릎 올리는 동작이라 가상의 예시 각도입니다)
    #    실제 동작(의자에 앉아있나, 바닥에 앉아있나 등)에 따라 세부 조정 필요
    # ------------------------------------------------------------
    "SEATED_KNEE_UP": {
        1: {"hip_angle": 90,  "knee_angle": 90, "ankle_angle": 90},    # 기본 앉은 상태
        2: {"hip_angle": 90,  "knee_angle": 70, "ankle_angle": 90},    # 무릎 절반쯤 올림
        3: {"hip_angle": 90,  "knee_angle": 50, "ankle_angle": 90},    # 무릎 가장 많이 올린 상태
        4: {"hip_angle": 90,  "knee_angle": 70, "ankle_angle": 90},    
        5: {"hip_angle": 90,  "knee_angle": 90, "ankle_angle": 90}
    },
    # ------------------------------------------------------------
    # 5) 마운틴 클라이머 (무릎 당기는 각도를 더 빡세게 해서 불필요한 카운팅 줄임)
    # ------------------------------------------------------------
    "MOUNTAIN_CLIMBER": {
        1: {"hip_angle": 175, "knee_angle": 180, "ankle_angle": 90},    
        2: {"hip_angle": 130, "knee_angle": 100, "ankle_angle": 90},    # 무릎 당긴 상태
        3: {"hip_angle": 175, "knee_angle": 180, "ankle_angle": 90},    
        4: {"hip_angle": 130, "knee_angle": 100, "ankle_angle": 90},    # 반대쪽 무릎
        5: {"hip_angle": 175, "knee_angle": 180, "ankle_angle": 90}
    },
    # ------------------------------------------------------------
    # 6) 스쿼트 (기존 코드로 '롤백')
    # ------------------------------------------------------------
    "SQUAT": {
        1: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90},
        2: {"hip_angle": 130, "knee_angle": 140, "ankle_angle": 90},
        3: {"hip_angle": 90,  "knee_angle": 90,  "ankle_angle": 80},
        4: {"hip_angle": 130, "knee_angle": 140, "ankle_angle": 90},
        5: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90}
    },

    # ------------------------------------------------------------
    # 이외 운동들은 기존 예시(또는 잘 동작하던) 값을 그대로 유지
    # ------------------------------------------------------------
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
    }
}

# ------------------------------------------------------------
# 3) 단계 통과 임계 정확도(%)와 제한 시간 설정
# ------------------------------------------------------------
STAGE_PASS_THRESHOLD = 50   # 단계별 통과를 위한 최소 정확도(%)
TIME_LIMIT_SECONDS = 3000     # 운동 제한 시간(초)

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
        """카운터 및 정확도 관련 변수 초기화"""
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
    
    def calculate_stage_accuracy(self, current_angles):
        if self.exercise_type not in EXERCISE_ANGLE_REF:
            return 0
        if self.current_stage not in EXERCISE_ANGLE_REF[self.exercise_type]:
            return 0

        target_angles = EXERCISE_ANGLE_REF[self.exercise_type][self.current_stage]
        diff_hip = abs(current_angles["hip_angle"] - target_angles["hip_angle"])
        diff_knee = abs(current_angles["knee_angle"] - target_angles["knee_angle"])
        diff_ankle = abs(current_angles["ankle_angle"] - target_angles["ankle_angle"])
        mean_diff = (diff_hip + diff_knee + diff_ankle) / 3.0
        accuracy = int(max(0, 100 - (mean_diff * 2)))
        return accuracy

    def analyze_frame(self, frame):
        if self.start_time is None:
            self.start_timer()

        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        results = self.pose.process(rgb_frame)
        if not results.pose_landmarks:
            return None

        landmarks = results.pose_landmarks.landmark
        hip_angle = self.calculate_angle(landmarks, 'LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE')
        knee_angle = self.calculate_angle(landmarks, 'LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')
        ankle_angle = self.calculate_angle(landmarks, 'LEFT_KNEE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX')
        current_angles = {
            "hip_angle": hip_angle,
            "knee_angle": knee_angle,
            "ankle_angle": ankle_angle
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

        # 그림 그리기
        mp_drawing = mp.solutions.drawing_utils
        annotated_frame = frame.copy()
        mp_drawing.draw_landmarks(
            annotated_frame,
            results.pose_landmarks,
            mp.solutions.pose.POSE_CONNECTIONS
        )
        resized_frame = cv2.resize(annotated_frame, (640, 480))
        _, buffer = cv2.imencode('.jpg', resized_frame, [cv2.IMWRITE_JPEG_QUALITY, 50])
        base64_image = base64.b64encode(buffer).decode('utf-8')

        overall_accuracy = None
        if self.global_accuracy_count > 0:
            overall_accuracy = int(self.global_accuracy_sum / self.global_accuracy_count)

        return {
            "timestamp": datetime.now().isoformat(),
            "stage": self.current_stage,
            "rep_count": self.rep_count,
            "current_stage_accuracy": current_stage_accuracy,
            "overall_accuracy": overall_accuracy,
            "image": base64_image
        }

# ------------------------------------------------------------
# FastAPI 앱 및 CORS 설정
# ------------------------------------------------------------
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

# ------------------------------------------------------------
# WebSocket 엔드포인트 (로컬 웹캠 캡쳐 후 서버가 직접 프레임 전송)
# ------------------------------------------------------------
@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    print("WebSocket 연결됨")
    
    analyzer = ExercisePhaseAnalyzer(exercise_type="SQUAT")
    
    # 웹캠 열기
    cap = cv2.VideoCapture(0)
    if not cap.isOpened():
        await websocket.send_json({"error": "웹캠을 열 수 없습니다."})
        await websocket.close()
        return

    try:
        while True:
            # 클라이언트로부터 운동 종류 변경 메시지 처리 (non-blocking)
            try:
                msg = await asyncio.wait_for(websocket.receive_json(), timeout=0.01)
                if 'exerciseType' in msg:
                    new_type = msg['exerciseType']
                    analyzer.exercise_type = new_type.upper()
                    analyzer.reset_counters()
                    print(f"운동 종류 변경: {analyzer.exercise_type}")
                    await websocket.send_json({
                        "message": f"Exercise type changed to {analyzer.exercise_type}. Counters and accuracy reset.",
                        "rep_count": analyzer.rep_count,
                        "overall_accuracy": 0
                    })
            except asyncio.TimeoutError:
                pass  # 클라이언트로부터 메시지 없으면 계속 진행

            ret, frame = cap.read()
            if not ret:
                await websocket.send_json({"error": "프레임 캡쳐 실패"})
                continue

            result = analyzer.analyze_frame(frame)
            if result is not None:
                await websocket.send_json(result)

            if analyzer.is_time_over():
                final_result = {
                    "final_message": "Time is up!",
                    "rep_count": analyzer.rep_count
                }
                if analyzer.global_accuracy_count > 0:
                    final_result["overall_accuracy"] = analyzer.global_accuracy_sum / analyzer.global_accuracy_count
                await websocket.send_json(final_result)
                analyzer.reset_counters()
                break

            await asyncio.sleep(0.01)

    except Exception as e:
        print(f"WebSocket error: {str(e)}")
    finally:
        cap.release()
        await websocket.close()
        print("WebSocket 연결 종료")

# ------------------------------------------------------------
# uvicorn으로 실행
# ------------------------------------------------------------
if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
