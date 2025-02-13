# GIF 를 통한 운동 개수 카운트 체크 할 코드드
# gif 경로 : gif_path 부분 수정
# 명령어 : cd/ml/src 후 uvicorn ref_0213_countRepsWithSocket:app --host 0.0.0.0 --port 8000 --reload
# 동시에 프론트 : cd fe/exercise-analysis 이동 후 npm i, npm run dev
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
import imageio  # GIF 파일 처리를 위한 라이브러리

# ------------------------------------------------------------
# GIF 파일을 VideoCapture와 유사하게 다루기 위한 클래스 정의
# ------------------------------------------------------------
class GifCapture:
    def __init__(self, gif_path):
        # imageio를 사용하여 모든 프레임을 리스트로 불러옵니다.
        self.frames = imageio.mimread(gif_path)
        if not self.frames:
            raise ValueError("GIF 파일에서 프레임을 찾을 수 없습니다.")
        self.index = 0

    def read(self):
        # 프레임을 순환(loop)하며 반환합니다.
        frame = self.frames[self.index]
        self.index = (self.index + 1) % len(self.frames)
        # imageio는 기본적으로 RGB 순서이므로, OpenCV에서 사용하는 BGR로 변환합니다.
        frame = cv2.cvtColor(frame, cv2.COLOR_RGB2BGR)
        return True, frame

    def release(self):
        # 별도의 해제가 필요한 리소스가 없으므로 pass 처리합니다.
        pass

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
    "JUMPING_JACK": {
        1: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90},
        2: {"hip_angle": 170, "knee_angle": 170, "ankle_angle": 100},
        3: {"hip_angle": 160, "knee_angle": 160, "ankle_angle": 110},
        4: {"hip_angle": 170, "knee_angle": 170, "ankle_angle": 100},
        5: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90}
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
    # 플랭크: 5단계를 동일하게 처리 (정확도만 송출)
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
    },
}

# ------------------------------------------------------------
# 3) 단계 통과 임계 정확도(%)와 1분 타이머 설정 (필요 시 수정 가능)
# ------------------------------------------------------------
STAGE_PASS_THRESHOLD = 60   # 단계별 통과를 위한 최소 정확도(%)
TIME_LIMIT_SECONDS = 60     # 운동 시간을 60초로 제한

# ------------------------------------------------------------
# 4) 운동 분석 클래스
# ------------------------------------------------------------
class ExercisePhaseAnalyzer:
    def __init__(self, exercise_type="SQUAT"):
        self.mp_pose = mp.solutions.pose
        self.pose = self.mp_pose.Pose(
            static_image_mode=False,
            model_complexity=2,
            smooth_landmarks=True,
            min_detection_confidence=0.5,
            min_tracking_confidence=0.5
        )
        cv2.setNumThreads(4)

        # 현재 운동 종류 (대문자로 통일)
        self.exercise_type = exercise_type.upper()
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
    
    def analyze_frame(self, frame):
        if self.start_time is None:
            self.start_timer()
        
        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        results = self.pose.process(rgb_frame)
        if not results.pose_landmarks:
            return None
        
        landmarks = results.pose_landmarks.landmark
        
        # (예시) 왼쪽 기준으로 각도 계산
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
        
        mp_drawing = mp.solutions.drawing_utils
        annotated_frame = frame.copy()
        mp_drawing.draw_landmarks(
            annotated_frame,
            results.pose_landmarks,
            mp.solutions.pose.POSE_CONNECTIONS
        )
        _, buffer = cv2.imencode('.jpg', annotated_frame)
        base64_image = base64.b64encode(buffer).decode('utf-8')
        
        overall_accuracy = None
        if self.global_accuracy_count > 0:
            overall_accuracy = self.global_accuracy_sum / self.global_accuracy_count
        
        return {
            "timestamp": datetime.now().isoformat(),
            "stage": self.current_stage,
            "rep_count": self.rep_count,
            "current_stage_accuracy": current_stage_accuracy,
            "overall_accuracy": overall_accuracy,
            "image": base64_image
        }
    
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
        accuracy = max(0, 100 - (mean_diff * 2))
        return accuracy

# ------------------------------------------------------------
# 5) FastAPI & WebSocket 서버 (수신 루프 추가)
# ------------------------------------------------------------
app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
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
    
    # 초기 운동 종류는 "SQUAT" (프론트에서 변경 가능)
    analyzer = ExercisePhaseAnalyzer(exercise_type="SQUAT")
    
    # GIF 파일 경로 (로컬 경로)
    gif_path = r"C:\Users\SSAFY\Desktop\e202\ML\data\gifs\refactored\squat_10.gif"
    # 웹캠 대신 GifCapture 객체를 생성하여 사용합니다.
    cap = GifCapture(gif_path)

    async def send_loop():
        try:
            while True:
                if analyzer.is_time_over():
                    final_result = {
                        "final_message": "Time is up!",
                        "rep_count": analyzer.rep_count
                    }
                    if analyzer.global_accuracy_count > 0:
                        final_result["overall_accuracy"] = (
                            analyzer.global_accuracy_sum / analyzer.global_accuracy_count
                        )
                    await websocket.send_json(final_result)
                    break

                ret, frame = cap.read()
                if not ret:
                    print("Error: Could not read frame from GIF.")
                    break
                
                result = analyzer.analyze_frame(frame)
                if result is not None:
                    await websocket.send_json(result)
                
                # 약 15fps 정도로 전송 (0.066초 대기)
                await asyncio.sleep(0.066)
        except Exception as e:
            print(f"Send loop error: {str(e)}")
        finally:
            cap.release()
            await websocket.close()
            print("WebSocket connection closed (send loop)")
    
    async def receive_loop():
        while True:
            try:
                data = await websocket.receive_json()
                if 'exerciseType' in data:
                    new_type = data['exerciseType']
                    analyzer.exercise_type = new_type.upper()
                    print(f"Exercise type changed to: {analyzer.exercise_type}")
            except Exception as e:
                print(f"Receive loop error: {str(e)}")
                break

    send_task = asyncio.create_task(send_loop())
    receive_task = asyncio.create_task(receive_loop())
    await asyncio.gather(send_task, receive_task)

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
