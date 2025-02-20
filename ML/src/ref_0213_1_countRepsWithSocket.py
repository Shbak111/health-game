# 웹캠 통한 운동 개수 카운트 체크 할 코드
# 명령어 : cd/ml/src 후 uvicorn ref_0213_1_countRepsWithSocket:app --host 0.0.0.0 --port 8000 --reload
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
import requests
import os
import base64
from fastapi import WebSocketDisconnect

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
#    - 실제로는 논문/자료 기반으로 수정 권장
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
    }
}

# ------------------------------------------------------------
# 3) 단계 통과 임계 정확도(%)와 제한 시간 설정 (필요 시 수정 가능)
# ------------------------------------------------------------
STAGE_PASS_THRESHOLD = 50   # 단계별 통과를 위한 최소 정확도(%)
TIME_LIMIT_SECONDS = 300     # 운동 제한 시간(초)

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
        self.reset_counters()  # 초기화 메서드 호출

    def reset_counters(self):
        """모든 카운터와 정확도 관련 변수를 초기화하는 메서드"""
        self.current_stage = 1
        self.rep_count = 0
        self.global_accuracy_sum = 0.0
        self.global_accuracy_count = 0
        self.current_rep_stage_accuracies = []
        self.start_time = None

    def start_timer(self):
        self.start_time = time.time()  # 타이머 시작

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
    frame_skip_counter = 0  # 프레임 스킵을 위한 카운터
    FRAME_SKIP_RATE = 2     # 처리할 프레임 간격 (높을수록 더 많은 프레임을 건너뜀)
    
    # 이미지 압축 설정
    JPEG_QUALITY = 30       # JPEG 품질 (낮을수록 더 작은 파일 크기)
    TARGET_WIDTH = 480      # 목표 이미지 너비
    TARGET_HEIGHT = 360     # 목표 이미지 높이
    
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
                if frame_skip_counter % FRAME_SKIP_RATE != 0:  # 일부 프레임 스킵
                    continue
                    
                try:
                    # 프레임 디코딩 최적화
                    frame_data = base64.b64decode(data['frame'])
                    np_arr = np.frombuffer(frame_data, np.uint8)
                    frame = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
                    
                    if frame is None:
                        continue
                        
                    # 프레임 크기 조정
                    frame = cv2.resize(frame, (TARGET_WIDTH, TARGET_HEIGHT))
                    
                    result = analyzer.analyze_frame(frame)
                    if result is None:
                        continue
                        
                    # 이미지 인코딩 최적화
                    _, buffer = cv2.imencode(
                        '.jpg', 
                        result['image'] if isinstance(result['image'], np.ndarray) else frame,
                        [cv2.IMWRITE_JPEG_QUALITY, JPEG_QUALITY]
                    )
                    result['image'] = base64.b64encode(buffer).decode('utf-8')
                    
                    # 불필요한 정밀도 제거
                    if 'current_stage_accuracy' in result:
                        result['current_stage_accuracy'] = int(result['current_stage_accuracy'])
                    if 'overall_accuracy' in result and result['overall_accuracy'] is not None:
                        result['overall_accuracy'] = int(result['overall_accuracy'])
                    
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
            
    except WebSocketDisconnect:
        print("WebSocket disconnected")
    except Exception as e:
        print(f"WebSocket error: {str(e)}")
    finally:
        # 연결이 이미 닫혔는지 확인
        if not websocket.client_state.disconnected:
            await websocket.close()
        print("WebSocket connection closed")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)